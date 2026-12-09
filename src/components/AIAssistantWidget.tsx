import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2, X, AlertCircle } from 'lucide-react';
import { getApiAuthToken } from '../services/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

const SUGGESTED_PROMPTS = [
  'How does the grievance tracking process work?',
  'Help me write a clear hostel maintenance complaint.',
  'Which category fits an exam grading dispute?',
];

export function AIAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello. I can explain how our Private Grievance Management System works, help you structure a clear complaint description, or recommend the right category.',
    },
  ]);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || streaming) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    const assistantId = `a-${Date.now()}`;
    setMessages([...nextHistory, { id: assistantId, role: 'assistant', content: '' }]);
    if (!textOverride) setInput('');
    setStreaming(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const token = getApiAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => !m.isError)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) {
        let errorMsg = `AI service returned status ${res.status}.`;
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson.error) errorMsg = errJson.error;
        } catch {
          // ignore
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: errorMsg, isError: true } : m))
        );
        setStreaming(false);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response unavailable.');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          try {
            const parsed = JSON.parse(line.slice(5).trim()) as {
              delta?: string;
              error?: string;
              done?: boolean;
            };
            if (parsed.error) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: parsed.error || 'AI error', isError: true }
                    : m
                )
              );
            } else if (parsed.delta) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + parsed.delta } : m
                )
              );
            }
          } catch {
            // ignore malformed frame
          }
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: 'Unable to reach the AI assistant service. Please check your connection.',
                isError: true,
              }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const clearConversation = () => {
    if (streaming) return;
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content:
          'Conversation cleared. Ask me about grievance categories, tracking milestones, or drafting a complaint.',
      },
    ]);
  };

  return (
    <div className="no-print fixed right-5 bottom-5 z-40">
      {open && (
        <div
          role="dialog"
          aria-label="Grievance Platform AI Assistant"
          className="mb-3 flex h-[480px] w-[min(92vw,390px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#102A56] px-4 py-3 text-white dark:border-slate-800 dark:bg-[#0D1E3D]">
            <div className="flex items-center gap-2.5">
              <div className="relative h-8 w-8 overflow-hidden rounded-full border border-[#D6AD55]/60">
                <img
                  src="/assets/aistudio/Screenshot_2026-12-09_114243_d621413b.png"
                  alt=""
                  className="animate-vortex-spin h-full w-full object-cover"
                />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold leading-tight">
                  Grievance Guide AI
                </h3>
                <p className="text-[11px] text-blue-200">
                  Drafting &amp; Process Assistance
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearConversation}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI assistant"
                className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F5F7FC] p-4 dark:bg-[#091122]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#2563EB] text-white'
                      : msg.isError
                        ? 'border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                        : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                  }`}
                >
                  {msg.isError && (
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Configuration or Service Notice
                    </div>
                  )}
                  {msg.content || (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {messages.length <= 2 && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 transition-colors hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about filing, categories, or statuses..."
              maxLength={1500}
              disabled={streaming}
              className="flex-1 rounded-lg border border-slate-200 bg-[#F5F7FC] px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#102A56] text-white transition-colors hover:bg-[#1a3e7d] disabled:opacity-45 dark:bg-[#2563EB]"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Minimize AI Assistant' : 'Open AI Assistant'}
        className="group flex h-14 items-center gap-2.5 rounded-full border border-[#D6AD55]/60 bg-[#102A56] px-4 text-white shadow-xl transition-transform duration-200 hover:scale-[1.03] dark:bg-[#16346B]"
      >
        <div className="relative h-8 w-8 overflow-hidden rounded-full border border-blue-400/50">
          <img
            src="/assets/aistudio/Screenshot_2026-12-09_114243_d621413b.png"
            alt=""
            className="animate-vortex-spin h-full w-full object-cover"
          />
        </div>
        <span className="font-display text-sm font-semibold whitespace-nowrap">
          {open ? 'Close Guide' : 'AI Assistant'}
        </span>
        {!open && <MessageSquare className="h-4 w-4 text-[#D6AD55]" />}
      </button>
    </div>
  );
}
