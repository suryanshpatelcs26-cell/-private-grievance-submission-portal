import express from 'express';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { initializeDatabase } from './server/db.ts';
import authRoutes from './server/routes/authRoutes.ts';
import complaintRoutes from './server/routes/complaintRoutes.ts';
import adminAndNotificationRoutes from './server/routes/adminAndNotificationRoutes.ts';
import aiRoutes from './server/routes/aiRoutes.ts';

dotenv.config();

initializeDatabase();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', complaintRoutes);
  app.use('/api', adminAndNotificationRoutes);
  app.use('/api/ai', aiRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/download-source.zip', (_req, res) => {
      const zipPath = path.resolve(process.cwd(), 'private-grievance-management-system-source.zip');
      res.download(zipPath, 'private-grievance-management-system-source.zip', (err) => {
        if (err && !res.headersSent) {
          res.status(404).json({ error: 'Source archive not found.' });
        }
      });
    });
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Private Grievance Management System server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
