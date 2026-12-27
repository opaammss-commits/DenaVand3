import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db/pool.js';
import healthRouter from './routes/health.js';
import catalogRouter from './routes/catalog.js';
import adminRouter from './routes/admin.js';
import { createAdminAuthRouter } from './auth/admin-auth.js';

const app = express();
const port = Number.parseInt(process.env.PORT || '3000', 10);
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '..');

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use('/api/health', healthRouter);
app.use('/api/v1', catalogRouter);
app.use('/api/admin', createAdminAuthRouter());
app.use('/api/admin', adminRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API_ROUTE_NOT_FOUND' });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(projectRoot, 'dist'), {
    index: 'index.html',
    maxAge: '1h'
  }));
}

app.use((error, _req, res, _next) => {
  // Keep internal database and stack details out of public responses.
  console.error('[api-error]', error);
  if (res.headersSent) return;
  res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
});

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`DENAVAND API listening on port ${port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received; closing server`);
  server.close(async () => {
    try {
      await pool.end();
      process.exit(0);
    } catch (error) {
      console.error('Error while closing database pool:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
