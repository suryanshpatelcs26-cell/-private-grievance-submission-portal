import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { extractTokenFromRequest, verifySignedToken } from '../auth.ts';

const router = express.Router();

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20;
const rateBucket = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(key);
  if (!entry || entry.resetAt < now) {
    rateBucket.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

const SYSTEM_INSTRUCTION = `You are the official Assistant for the Private Grievance Management System (PGMS).
Your role is strictly limited to helping students and campus users navigate the platform:
1. Explain how the grievance process works: Submit securely -> Automatic Reference ID (GRV-YYYY-NNNN) & Acknowledgement -> Admin Assignment to Department Staff -> Under Review -> In Progress -> Resolved -> Closed.
2. Help students draft clear, objective, factual, and respectful complaint descriptions without fabricating facts.
3. Recommend the most suitable official category from: Academic Issues, Faculty Complaints, Hostel Issues, Mess and Food Quality, Infrastructure, Fee-related Issues, Harassment and Misconduct, Administrative Issues, Other.
4. Explain confidentiality modes (Standard Confidential, Anonymous to Staff, Restricted Ethics Review) and complaint statuses.
5. Security boundaries: You do NOT have access to private complaint records, other students' complaints, or database actions. You cannot assign staff, change complaint statuses, or bypass permissions. Remind users not to paste passwords or sensitive credentials in chat.
Keep answers concise, clear, structured, and helpful.`;

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

router.post('/chat', async (req, res) => {
  try {
    const token = extractTokenFromRequest(req);
    const payload = token ? verifySignedToken(token) : null;
    const rateKey = payload?.sub || req.ip || 'anonymous';

    if (!checkRateLimit(rateKey)) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait a minute before sending more messages.',
      });
    }

    const { messages } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 16) {
      return res.status(400).json({ error: 'Invalid conversation payload.' });
    }

    const sanitizedMessages: ChatTurn[] = messages
      .filter(
        (m): m is ChatTurn =>
          m &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 2000),
      }));

    if (sanitizedMessages.length === 0) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if ((!geminiKey || geminiKey === 'MY_GEMINI_API_KEY') && !openaiKey) {
      return res.status(503).json({
        error:
          'AI Assistant API key is not configured on the server. Add GEMINI_API_KEY or OPENAI_API_KEY in Settings > Secrets to enable live AI responses.',
      });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    if (geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents = sanitizedMessages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
      });

      for await (const chunk of stream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ delta: chunk.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      return res.end();
    }

    // OpenAI fallback if user explicitly configures OPENAI_API_KEY
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        stream: true,
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          ...sanitizedMessages,
        ],
      }),
    });

    if (!openaiRes.ok || !openaiRes.body) {
      res.write(`data: ${JSON.stringify({ error: 'Upstream AI service returned an error.' })}\n\n`);
      return res.end();
    }

    const reader = openaiRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payloadStr = trimmed.slice(5).trim();
        if (payloadStr === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payloadStr) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            res.write(`data: ${JSON.stringify({ delta })}\n\n`);
          }
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    return res.end();
  } catch (err) {
    console.error('AI chat failed:', err);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'AI service encountered an error. Please try again.' });
    }
    res.write(`data: ${JSON.stringify({ error: 'AI stream interrupted.' })}\n\n`);
    return res.end();
  }
});

export default router;
