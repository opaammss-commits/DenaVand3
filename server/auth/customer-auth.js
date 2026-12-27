import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { pool } from '../db/pool.js';

const scryptAsync = promisify(scrypt);
const COOKIE_NAME = process.env.NODE_ENV === 'production' ? '__Host-denavand_customer' : 'denavand_customer';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const DUMMY_SALT = Buffer.alloc(16, 0x5a);
const attempts = new Map();

function badRequest(code = 'INVALID_REQUEST') {
  return Object.assign(new Error(code), { status: 400, publicCode: code });
}
function normalizeDigits(value) {
  return String(value).replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}
function normalizePhone(value) {
  let phone = normalizeDigits(value).replace(/[\s()-]/g, '');
  if (phone.startsWith('+98')) phone = '0' + phone.slice(3);
  else if (phone.startsWith('0098')) phone = '0' + phone.slice(4);
  if (!/^09\d{9}$/.test(phone)) throw badRequest('INVALID_PHONE');
  return phone;
}
function normalizeEmail(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') throw badRequest();
  const email = value.trim().toLowerCase();
  if (email.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('INVALID_EMAIL');
  return email;
}
function normalizeName(value) {
  if (typeof value !== 'string') throw badRequest();
  const name = value.trim();
  if (!name || name.length > 160) throw badRequest('INVALID_NAME');
  return name;
}
function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 256) {
    throw badRequest('PASSWORD_POLICY_FAILED');
  }
  return value;
}
function hashToken(value) {
  return createHash('sha256').update(value).digest('hex');
}
function safeEqual(left, right) {
  const a = Buffer.isBuffer(left) ? left : Buffer.from(String(left));
  const b = Buffer.isBuffer(right) ? right : Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}
async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${Buffer.from(derived).toString('hex')}`;
}
async function verifyPassword(password, encoded) {
  if (typeof encoded !== 'string') return false;
  const [scheme, saltHex, hashHex] = encoded.split('$');
  if (scheme !== 'scrypt' || !/^[a-f0-9]{32}$/i.test(saltHex || '') ||
      !/^[a-f0-9]{128}$/i.test(hashHex || '')) return false;
  try {
    const actual = Buffer.from(await scryptAsync(password, Buffer.from(saltHex, 'hex'), 64));
    return safeEqual(actual, Buffer.from(hashHex, 'hex'));
  } catch {
    return false;
  }
}
function readCookie(req) {
  const pair = (req.headers.cookie || '').split(';').map(part => part.trim())
    .find(part => part.startsWith(COOKIE_NAME + '='));
  return pair ? pair.slice(COOKIE_NAME.length + 1) : '';
}
function setSessionCookie(res, token, maxAge = SESSION_TTL_SECONDS) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.set('Set-Cookie', `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`);
}
function assertSameOrigin(req, res) {
  const origin = req.get('origin');
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const expectedProtocol = req.protocol + ':';
    if (parsed.host !== req.get('host') || parsed.protocol !== expectedProtocol) {
      res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
      return false;
    }
    return true;
  } catch {
    res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
    return false;
  }
}
function checkAttemptLimit(key, res) {
  const now = Date.now();
  for (const [storedKey, record] of attempts) {
    if (record.resetAt <= now) attempts.delete(storedKey);
  }
  const record = attempts.get(key) || { count: 0, resetAt: now + LOGIN_WINDOW_MS };
  if (record.count >= LOGIN_MAX_ATTEMPTS) {
    res.set('Retry-After', String(Math.max(1, Math.ceil((record.resetAt - now) / 1000))));
    res.status(429).json({ error: 'AUTH_RATE_LIMITED' });
    return false;
  }
  record.count += 1;
  attempts.set(key, record);
  return true;
}
async function createSession(customerId, res) {
  const token = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await pool.execute(
    'INSERT INTO customer_sessions (customer_id, token_hash, csrf_token, expires_at) VALUES (?, ?, ?, ?)',
    [customerId, hashToken(token), csrfToken, expiresAt]
  );
  setSessionCookie(res, token);
  return csrfToken;
}

export async function requireCustomer(req, res, next) {
  try {
    const token = readCookie(req);
    if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
      return res.status(401).json({ error: 'CUSTOMER_AUTH_REQUIRED' });
    }
    const [rows] = await pool.execute(
      `SELECT s.id AS session_id, s.csrf_token, c.id, c.name, c.email, c.phone,
        c.phone_verified_at, c.email_verified_at
       FROM customer_sessions s
       JOIN customers c ON c.id=s.customer_id
       WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>UTC_TIMESTAMP()
         AND c.is_active=1 LIMIT 1`,
      [hashToken(token)]
    );
    if (!rows.length) return res.status(401).json({ error: 'CUSTOMER_AUTH_REQUIRED' });
    const row = rows[0];
    req.customerSession = {
      sessionId: row.session_id,
      customerId: String(row.id),
      csrfToken: row.csrf_token,
      customer: {
        id: String(row.id), name: row.name, email: row.email || '',
        phone: row.phone || '', phoneVerified: Boolean(row.phone_verified_at),
        emailVerified: Boolean(row.email_verified_at)
      }
    };
    await pool.execute('UPDATE customer_sessions SET last_seen_at=UTC_TIMESTAMP() WHERE id=?', [row.session_id]);
    next();
  } catch (error) {
    next(error);
  }
}
export function requireCustomerCsrf(req, res, next) {
  if (!req.customerSession || !safeEqual(req.get('x-csrf-token') || '', req.customerSession.csrfToken)) {
    return res.status(403).json({ error: 'CSRF_VALIDATION_FAILED' });
  }
  next();
}

export function createCustomerAuthRouter() {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    if (!assertSameOrigin(req, res)) return;
    try {
      const name = normalizeName(req.body?.name);
      const phone = normalizePhone(req.body?.phone);
      const email = normalizeEmail(req.body?.email);
      const password = validatePassword(req.body?.password);
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkAttemptLimit(`register:${ip}:${phone}`, res)) return;
      const passwordHash = await hashPassword(password);
      const [result] = await pool.execute(
        'INSERT INTO customers (name, email, phone, password_hash, is_active) VALUES (?, ?, ?, ?, 1)',
        [name, email, phone, passwordHash]
      );
      const csrfToken = await createSession(result.insertId, res);
      res.set('Cache-Control', 'no-store').status(201).json({
        authenticated: true, csrfToken,
        customer: { id: String(result.insertId), name, email: email || '', phone, phoneVerified: false }
      });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'CUSTOMER_ALREADY_EXISTS' });
      next(error);
    }
  });

  router.post('/login', async (req, res, next) => {
    if (!assertSameOrigin(req, res)) return;
    try {
      const phone = normalizePhone(req.body?.phone);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `login:${ip}:${phone}`;
      if (!checkAttemptLimit(key, res)) return;
      const [rows] = await pool.execute(
        'SELECT id, name, email, phone, password_hash, phone_verified_at, email_verified_at FROM customers WHERE phone=? AND is_active=1 LIMIT 1',
        [phone]
      );
      const customer = rows[0];
      let valid = false;
      if (customer && password.length <= 256 && typeof customer.password_hash === 'string' && customer.password_hash.startsWith('scrypt
      const csrfToken = await createSession(customer.id, res);
      attempts.delete(key);
      res.set('Cache-Control', 'no-store').json({
        authenticated: true, csrfToken,
        customer: {
          id: String(customer.id), name: customer.name, email: customer.email || '',
          phone: customer.phone, phoneVerified: Boolean(customer.phone_verified_at),
          emailVerified: Boolean(customer.email_verified_at)
        }
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/session', requireCustomer, (req, res) => {
    res.set('Cache-Control', 'no-store').json({
      authenticated: true, csrfToken: req.customerSession.csrfToken,
      customer: req.customerSession.customer
    });
  });

  router.post('/logout', requireCustomer, requireCustomerCsrf, async (req, res, next) => {
    try {
      await pool.execute(
        'UPDATE customer_sessions SET revoked_at=UTC_TIMESTAMP() WHERE id=? AND revoked_at IS NULL',
        [req.customerSession.sessionId]
      );
      setSessionCookie(res, '', 0);
      res.set('Cache-Control', 'no-store').status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
)) {
        valid = await verifyPassword(password, customer.password_hash);
      } else {
        await scryptAsync(password.slice(0, 256), DUMMY_SALT, 64);
      }
      if (!valid) return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
      const csrfToken = await createSession(customer.id, res);
      attempts.delete(key);
      res.set('Cache-Control', 'no-store').json({
        authenticated: true, csrfToken,
        customer: {
          id: String(customer.id), name: customer.name, email: customer.email || '',
          phone: customer.phone, phoneVerified: Boolean(customer.phone_verified_at),
          emailVerified: Boolean(customer.email_verified_at)
        }
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/session', requireCustomer, (req, res) => {
    res.set('Cache-Control', 'no-store').json({
      authenticated: true, csrfToken: req.customerSession.csrfToken,
      customer: req.customerSession.customer
    });
  });

  router.post('/logout', requireCustomer, requireCustomerCsrf, async (req, res, next) => {
    try {
      await pool.execute(
        'UPDATE customer_sessions SET revoked_at=UTC_TIMESTAMP() WHERE id=? AND revoked_at IS NULL',
        [req.customerSession.sessionId]
      );
      setSessionCookie(res, '', 0);
      res.set('Cache-Control', 'no-store').status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
