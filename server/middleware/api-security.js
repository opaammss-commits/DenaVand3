const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const MAX_JSON_DEPTH = 32;

function isSameOriginRequest(req) {
  const origin = req.get('origin');
  if (origin) {
    try {
      const parsed = new URL(origin);
      return parsed.origin === `${req.protocol}://${req.get('host')}`;
    } catch {
      return false;
    }
  }
  return req.get('sec-fetch-site') === 'same-origin';
}

export function apiSecurityMiddleware(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Cache-Control', 'no-store');

  if (UNSAFE_METHODS.has(req.method)) {
    if (!isSameOriginRequest(req)) {
      return res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
    }

    const hasBody = Number(req.get('content-length') || 0) > 0 || Boolean(req.get('transfer-encoding'));
    const contentType = (req.get('content-type') || '').split(';', 1)[0].trim().toLowerCase();
    const isBinaryMediaUpload = req.method === 'POST' && req.path === '/media' && contentType === 'application/octet-stream';
    if (hasBody && contentType !== 'application/json' && !isBinaryMediaUpload) {
      return res.status(415).json({ error: 'JSON_CONTENT_TYPE_REQUIRED' });
    }
    if (contentType && contentType !== 'application/json' && !isBinaryMediaUpload) {
      return res.status(415).json({ error: 'JSON_CONTENT_TYPE_REQUIRED' });
    }
  }

  return next();
}

export function rejectUnsafeJsonKeys(req, res, next) {
  if (!req.body || typeof req.body !== 'object') return next();
  const stack = [{ value: req.body, depth: 0 }];
  while (stack.length) {
    const { value, depth } = stack.pop();
    if (depth > MAX_JSON_DEPTH) return res.status(400).json({ error: 'JSON_NESTING_LIMIT_EXCEEDED' });
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item === 'object') stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    for (const [key, child] of Object.entries(value)) {
      if (BLOCKED_KEYS.has(key)) return res.status(400).json({ error: 'UNSAFE_JSON_KEY' });
      if (child && typeof child === 'object') stack.push({ value: child, depth: depth + 1 });
    }
  }
  return next();
}
