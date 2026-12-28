import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db/pool.js';
import healthRouter from './routes/health.js';
import catalogRouter from './routes/catalog.js';
import storefrontRouter from './routes/storefront.js';
import adminRouter from './routes/admin.js';
import adminCrudRouter from './routes/admin-crud.js';
import { createAdminAuthRouter } from './auth/admin-auth.js';
import { createCustomerAuthRouter } from './auth/customer-auth.js';
import customerOrdersRouter from './routes/customer-orders.js';
import mediaRouter from './routes/media.js';
import securityEventsRouter from './routes/security-events.js';
import { apiSecurityMiddleware, rejectUnsafeJsonKeys } from './middleware/api-security.js';
import { createTransportSecurityMiddleware, parsePublicOrigin } from './middleware/transport-security.js';
import { securityAuditMiddleware } from './middleware/security-audit.js';
import { closeRateLimitPool } from './middleware/rate-limit.js';

const app = express();
const port = Number.parseInt(process.env.PORT || '3000', 10);
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, '..');
const proxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS || '0', 10);
if (Number.isInteger(proxyHops) && proxyHops > 0 && proxyHops <= 5) app.set('trust proxy', proxyHops);
const publicOrigin = parsePublicOrigin(process.env.PUBLIC_ORIGIN);

app.disable('x-powered-by');
app.use(createTransportSecurityMiddleware({ production: process.env.NODE_ENV === 'production', publicOrigin }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  next();
});
app.use(securityAuditMiddleware);
app.use('/api', apiSecurityMiddleware);
app.use(express.json({ limit: '6mb', strict: true }));
app.use('/api', rejectUnsafeJsonKeys);
app.use('/api/health', healthRouter);
app.use('/api/v1', storefrontRouter);
app.use('/api/v1', catalogRouter);
app.use('/api/admin', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api/admin', createAdminAuthRouter());
app.use('/api/admin', securityEventsRouter);
app.use('/api/customer', createCustomerAuthRouter());
app.use('/api/customer', customerOrdersRouter);
app.use('/api', mediaRouter);
app.use('/api/admin', adminRouter);
app.use('/api/admin', adminCrudRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API_ROUTE_NOT_FOUND' });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(projectRoot, 'dist'), {
    index: 'index.html',
    maxAge: '1h'
  }));
}

app.use((error, req, res, _next) => {
  // Never send or persist raw error objects, SQL details, or request payloads to logs.
  console.error(JSON.stringify({ event: 'api_error', requestId: req.securityRequestId || null, errorType: error?.name || 'Error', errorCode: typeof error?.code === 'string' && /^[A-Z0-9_]{2,64}$/.test(error.code) ? error.code : null, code: error?.publicCode || null }));
  if (res.headersSent) return;
  const parserStatus = error.type === 'entity.too.large' ? 413
    : (error.type === 'entity.parse.failed' || error.type === 'entity.verify.failed' ? 400 : null);
  const status = parserStatus || (Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500);
  const parserCode = error.type === 'entity.too.large' ? 'REQUEST_BODY_TOO_LARGE'
    : (parserStatus === 400 ? 'INVALID_JSON' : null);
  const publicCode = parserCode || (typeof error.publicCode === 'string' && /^[A-Z0-9_]{3,64}$/.test(error.publicCode)
    ? error.publicCode
    : (status === 400 ? 'INVALID_REQUEST' : 'INTERNAL_SERVER_ERROR'));
  res.status(status).json({ error: publicCode });
});

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`DENAVAND API listening on port ${port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received; closing server`);
  server.close(async () => {
    try {
      await Promise.all([pool.end(), closeRateLimitPool()]);
      process.exit(0);
    } catch (error) {
      console.error('Error while closing database pool:', error);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
