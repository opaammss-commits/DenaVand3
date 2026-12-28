export function parsePublicOrigin(value) {
  if (!value) return null;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('PUBLIC_ORIGIN must be a valid HTTPS origin');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password ||
      parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('PUBLIC_ORIGIN must contain only an HTTPS scheme and origin');
  }
  return parsed.origin;
}

export function createTransportSecurityMiddleware({ production, publicOrigin }) {
  return function transportSecurityMiddleware(req, res, next) {
    if (production && publicOrigin) {
      const expectedHost = new URL(publicOrigin).host;
      // Always use the configured origin; never build a redirect from an untrusted Host header.
      if (req.get('host') !== expectedHost || !req.secure) {
        return res.redirect(308, new URL(req.originalUrl || '/', publicOrigin).toString());
      }
    }

    if (production && req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    }
    return next();
  };
}
