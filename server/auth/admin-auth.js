import { rateLimit } from 'express-rate-limit';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { clearRateLimit, createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const COOKIE_NAME = process.env.NODE_ENV === 'production' ? '__Host-denavand_admin' : 'denavand_admin';
const SESSION_TTL_SECONDS = 30 * 60;
const adminSessionRateLimit = rateLimit(createRateLimitOptions({
  name: 'admin-session-read',
  rule: { id: 'ip', max: 120, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'ADMIN_READ_RATE_LIMITED'
}));
const adminLogoutRateLimit = rateLimit(createRateLimitOptions({
  name: 'admin-session-logout',
  rule: { id: 'ip', max: 30, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'ADMIN_AUTH_RATE_LIMITED'
}));
const adminLoginRateLimit = rateLimit(createRateLimitOptions({
  name: 'admin-login',
  rule: { id: 'ip', max: 8, windowMs: 15 * 60 * 1000, key: getClientIp },
  errorCode: 'LOGIN_RATE_LIMITED'
}));

export const ADMIN_ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze(['*']),
  customer_support: Object.freeze(['customers:read', 'customers:write', 'orders:read']),
  order_manager: Object.freeze(['customers:read', 'orders:read', 'orders:write'])
});

export function getAdminRole() {
  const role = (process.env.ADMIN_ROLE || 'owner').trim().toLowerCase();
  return Object.hasOwn(ADMIN_ROLE_PERMISSIONS, role) ? role : null;
}
export function getAdminPermissions(role) {
  const permissions = ADMIN_ROLE_PERMISSIONS[role];
  return permissions ? [...permissions] : [];
}
export function hasAdminPermission(role, permission) {
  const permissions = ADMIN_ROLE_PERMISSIONS[role];
  return Boolean(permissions && (permissions.includes('*') || permissions.includes(permission)));
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}
function verifyPassword(password) {
  if (typeof password !== 'string' || password.length < 14 || password.length > 256) return false;
  const encoded = process.env.ADMIN_PASSWORD_HASH || '';
  const [salt, expectedHex] = encoded.split(':');
  if (!salt || !/^[a-f0-9]{128}$/i.test(expectedHex || '')) return false;
  try {
    const actual = scryptSync(String(password), salt, 64);
    return safeEqual(actual.toString('hex'), expectedHex.toLowerCase());
  } catch {
    return false;
  }
}
function hashToken(value) {
  return createHash('sha256').update(value).digest('hex');
}
function readCookie(req) {
  const pair = (req.headers.cookie || '').split(';').map(part => part.trim())
    .find(part => part.startsWith(COOKIE_NAME + '='));
  return pair ? pair.slice(COOKIE_NAME.length + 1) : '';
}
function cookieOptions(maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
async function issueSession(role) {
  const token = randomBytes(32).toString('base64url');
  const csrf = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await pool.execute(
    'INSERT INTO admin_sessions (token_hash, role, csrf_token, expires_at) VALUES (?, ?, ?, ?)',
    [hashToken(token), role, csrf, expiresAt]
  );
  return { token, csrf };
}

export async function getAdminSession(req) {
  const token = readCookie(req);
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const [rows] = await pool.execute(
    'SELECT id, role, csrf_token, expires_at FROM admin_sessions ' +
    'WHERE token_hash=? AND revoked_at IS NULL AND expires_at>UTC_TIMESTAMP() LIMIT 1',
    [hashToken(token)]
  );
  if (!rows.length) return null;
  const row = rows[0];
  if (!Object.hasOwn(ADMIN_ROLE_PERMISSIONS, row.role)) return null;
  await pool.execute('UPDATE admin_sessions SET last_seen_at=UTC_TIMESTAMP() WHERE id=?', [row.id]);
  return {
    sub: 'admin',
    role: row.role,
    csrf: row.csrf_token,
    exp: Math.floor(new Date(row.expires_at).getTime() / 1000)
  };
}

export async function requireAdmin(req, res, next) {
  try {
    const session = await getAdminSession(req);
    if (!session) return res.status(401).json({ error: 'ADMIN_AUTH_REQUIRED' });
    req.adminSession = session;
    return next();
  } catch (error) {
    return next(error);
  }
}
export function requireAdminPermission(permission) {
  return async (req, res, next) => {
    try {
      if (!req.adminSession) {
        const session = await getAdminSession(req);
        if (!session) return res.status(401).json({ error: 'ADMIN_AUTH_REQUIRED' });
        req.adminSession = session;
      }
      if (!hasAdminPermission(req.adminSession.role, permission)) {
        return res.status(403).json({ error: 'ADMIN_PERMISSION_DENIED' });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
export function requireAdminCsrf(req, res, next) {
  if (!req.adminSession || !safeEqual(req.get('x-csrf-token') || '', req.adminSession.csrf || '')) {
    return res.status(403).json({ error: 'CSRF_VALIDATION_FAILED' });
  }
  return next();
}

export function createAdminAuthRouter() {
  const router = Router();

  router.get('/session', adminSessionRateLimit, requireAdmin, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({
      authenticated: true,
      role: req.adminSession.role,
      permissions: getAdminPermissions(req.adminSession.role),
      csrfToken: req.adminSession.csrfToken || req.adminSession.csrf
    });
  });

  router.post('/login', adminLoginRateLimit, async (req, res, next) => {
    const origin = req.get('origin');
    if (origin) {
      try {
        const parsedOrigin = new URL(origin);
        if (parsedOrigin.origin !== `${req.protocol}://${req.get('host')}`) {
          return res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
        }
      } catch {
        return res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
      }
    }
    const role = getAdminRole();
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD_HASH ||
        (process.env.ADMIN_SESSION_SECRET || '').length < 48 || !role) {
      return res.status(503).json({ error: 'ADMIN_AUTH_NOT_CONFIGURED' });
    }

    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const usernameOk = username.length > 0 && username.length <= 100 && safeEqual(username, process.env.ADMIN_USERNAME || '');
    // Always perform the bounded password verification independently of the username check.
    const passwordOk = verifyPassword(password);
    if (!(usernameOk && passwordOk)) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });

    try {
      const ip = getClientIp(req);
      await clearRateLimit('admin-login', 'ip', ip).catch(() => {});
      const session = await issueSession(role);
      res.set('Set-Cookie', `${COOKIE_NAME}=${session.token}; ${cookieOptions(SESSION_TTL_SECONDS)}`);
      res.set('Cache-Control', 'no-store');
      return res.json({
        authenticated: true,
        role,
        permissions: getAdminPermissions(role),
        csrfToken: session.csrf
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/logout', adminLogoutRateLimit, requireAdmin, requireAdminCsrf, async (req, res, next) => {
    try {
      const token = readCookie(req);
      await pool.execute(
        'UPDATE admin_sessions SET revoked_at=UTC_TIMESTAMP() WHERE token_hash=? AND revoked_at IS NULL',
        [hashToken(token)]
      );
      res.set('Set-Cookie', `${COOKIE_NAME}=; ${cookieOptions(0)}`);
      res.set('Cache-Control', 'no-store');
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
