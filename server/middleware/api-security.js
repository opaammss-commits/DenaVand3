const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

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
  return req.get('sec-fetch-site') !== 'cross-site';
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
    if (hasBody && contentType !== 'application/json') {
      return res.status(415).json({ error: 'JSON_CONTENT_TYPE_REQUIRED' });
    }
    if (contentType && contentType !== 'application/json') {
      return res.status(415).json({ error: 'JSON_CONTENT_TYPE_REQUIRED' });
    }
  }

  return next();
}
