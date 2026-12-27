import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';

const COOKIE_NAME = process.env.NODE_ENV === 'production' ? '__Host-denavand_admin' : 'denavand_admin';
const SESSION_TTL_SECONDS = 30 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const attempts = new Map();

// Permissions are enforced by the API, never by frontend visibility.
// The legacy admin identity defaults to owner until a narrower role is configured.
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

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET || '';
  if (value.length < 48) throw new Error('ADMIN_SESSION_SECRET must contain at least 48 characters.');
  return value;
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

function verifyPassword(password) {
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

function sign(value) {
  return createHmac('sha256', secret()).update(value).digest('base64url');
}

function issueSession(role) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: 'admin',
    role,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    csrf: randomBytes(32).toString('base64url')
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return { token: encoded + '.' + sign(encoded), payload };
}

function readCookie(req) {
  const raw = req.headers.cookie || '';
  const pair = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(COOKIE_NAME + '='));
  return pair ? decodeURIComponent(pair.slice(COOKIE_NAME.length + 1)) : '';
}

export function getAdminSession(req) {
  try {
    const [encoded, signature] = readCookie(req).split('.');
    if (!encoded || !signature || !safeEqual(sign(encoded), signature)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (payload.sub !== 'admin' || !Object.hasOwn(ADMIN_ROLE_PERMISSIONS, payload.role) ||
        !Number.isInteger(payload.iat) || !Number.isInteger(payload.exp) ||
        payload.iat > now + 60 || payload.exp <= now || payload.exp <= payload.iat ||
        payload.exp - payload.iat > SESSION_TTL_SECONDS) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireAdmin(req, res, next) {
  const session = getAdminSession(req);
  if (!session) return res.status(401).json({ error: 'ADMIN_AUTH_REQUIRED' });
  req.adminSession = session;
  next();
}

export function requireAdminPermission(permission) {
  return (req, res, next) => {
    if (!req.adminSession) {
      const session = getAdminSession(req);
      if (!session) return res.status(401).json({ error: 'ADMIN_AUTH_REQUIRED' });
      req.adminSession = session;
    }
    if (!hasAdminPermission(req.adminSession.role, permission)) {
      return res.status(403).json({ error: 'ADMIN_PERMISSION_DENIED' });
    }
    return next();
  };
}

function assertSameOrigin(req, res) {
  const origin = req.get('origin');
  if (!origin) {
    if (req.get('sec-fetch-site') === 'cross-site') {
      res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
      return false;
    }
    return true;
  }
  try {
    const parsed = new URL(origin);
    if (parsed.origin !== `${req.protocol}://${req.get('host')}`) {
      res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
      return false;
    }
    return true;
  } catch {
    res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
    return false;
  }
}

export function requireAdminCsrf(req, res, next) {
  if (!assertSameOrigin(req, res)) return;
  if (!req.adminSession || !safeEqual(req.get('x-csrf-token') || '', req.adminSession.csrf || '')) {
    return res.status(403).json({ error: 'CSRF_VALIDATION_FAILED' });
  }
  next();
}

export function createAdminAuthRouter() {
  const router = Router();

  router.get('/session', requireAdmin, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({
      authenticated: true,
      role: req.adminSession.role,
      permissions: getAdminPermissions(req.adminSession.role),
      csrfToken: req.adminSession.csrf
    });
  });

  router.post('/login', (req, res) => {
    if (!assertSameOrigin(req, res)) return;
    const role = getAdminRole();
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD_HASH ||
        (process.env.ADMIN_SESSION_SECRET || '').length < 48 || !role) {
      return res.status(503).json({ error: 'ADMIN_AUTH_NOT_CONFIGURED' });
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    for (const [key, value] of attempts) if (value.resetAt <= now) attempts.delete(key);
    const current = attempts.get(ip);
    if (current && current.resetAt <= now) attempts.delete(ip);
    const record = attempts.get(ip) || { count: 0, resetAt: now + LOGIN_WINDOW_MS };
    if (record.count >= LOGIN_MAX_ATTEMPTS) {
      res.set('Retry-After', String(Math.ceil((record.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'LOGIN_RATE_LIMITED' });
    }
    record.count += 1;
    attempts.set(ip, record);

    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const usernameOk = username.length > 0 && username.length <= 100 && safeEqual(username, process.env.ADMIN_USERNAME || '');
    const passwordOk = password.length >= 14 && password.length <= 256 && verifyPassword(password);
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD_HASH || !usernameOk || !passwordOk) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    }

    attempts.delete(ip);
    const { token, payload } = issueSession(role);
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.set('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secure}`);
    res.set('Cache-Control', 'no-store');
    return res.json({
      authenticated: true,
      role: payload.role,
      permissions: getAdminPermissions(payload.role),
      csrfToken: payload.csrf
    });
  });

  router.post('/logout', requireAdmin, requireAdminCsrf, (_req, res) => {
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.set('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`);
    res.set('Cache-Control', 'no-store');
    res.status(204).end();
  });

  return router;
}
