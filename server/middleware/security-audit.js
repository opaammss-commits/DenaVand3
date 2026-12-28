import { createHmac, randomUUID } from 'node:crypto';
import { pool } from '../db/pool.js';

function classify(req, status) {
  const method = req.method;
  const route = req.path;
  if (method === 'POST' && route === '/api/admin/login') {
    return { type: status === 200 ? 'admin.login' : (status === 429 ? 'security.rate_limited' : 'admin.login'), routeKey: 'admin.login', actorType: 'admin' };
  }
  if (method === 'POST' && route === '/api/admin/logout') {
    return { type: 'admin.logout', routeKey: 'admin.logout', actorType: 'admin' };
  }
  if (method === 'POST' && route === '/api/customer/login') {
    return { type: status === 429 ? 'security.rate_limited' : 'customer.login', routeKey: 'customer.login', actorType: 'customer' };
  }
  if (method === 'POST' && route === '/api/customer/register') {
    return { type: status === 429 ? 'security.rate_limited' : 'customer.register', routeKey: 'customer.register', actorType: 'customer' };
  }
  if (method === 'POST' && route === '/api/customer/logout') {
    return { type: 'customer.logout', routeKey: 'customer.logout', actorType: 'customer' };
  }
  if (method === 'POST' && route === '/api/customer/orders') {
    return { type: status >= 200 && status < 300 ? 'customer.order.create' : 'customer.order.create_failed', routeKey: 'customer.orders.create', actorType: 'customer' };
  }
  if (method === 'POST' && route === '/api/media') {
    return { type: 'media.upload', routeKey: 'media.upload', actorType: 'admin' };
  }
  if (method === 'POST' && route === '/api/v1/custom-requests') {
    return { type: 'custom_request.create', routeKey: 'storefront.custom_request.create', actorType: 'customer' };
  }
  if (route.startsWith('/api/admin') && (status === 401 || status === 403)) {
    return { type: 'admin.access_denied', routeKey: 'admin.protected', actorType: 'admin' };
  }
  if (route.startsWith('/api/admin') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
      !['/api/admin/login', '/api/admin/logout'].includes(route)) {
    const routeKey = route.startsWith('/api/admin/products') ? 'admin.products'
      : route.startsWith('/api/admin/categories') ? 'admin.categories'
      : route.startsWith('/api/admin/orders') ? 'admin.orders'
      : route.startsWith('/api/admin/customers') ? 'admin.customers'
      : route.startsWith('/api/admin/state') ? 'admin.state'
      : 'admin.write';
    return { type: 'admin.data.change', routeKey, actorType: 'admin' };
  }
  if (status === 429 && (route.startsWith('/api/admin') || route.startsWith('/api/customer'))) {
    return { type: 'security.rate_limited', routeKey: 'api.auth_or_admin', actorType: 'system' };
  }
  return null;
}

function hashIp(req) {
  const secret = process.env.ADMIN_SESSION_SECRET || '';
  if (secret.length < 48) return null;
  const ip = req.ip || req.socket?.remoteAddress || '';
  return ip ? createHmac('sha256', secret).update(ip).digest('hex') : null;
}

export function securityAuditMiddleware(req, res, next) {
  req.securityRequestId = randomUUID();
  res.setHeader('X-Request-Id', req.securityRequestId);
  const startedAt = Date.now();

  res.once('finish', () => {
    const event = classify(req, res.statusCode);
    if (!event) return;
    const outcome = res.statusCode >= 200 && res.statusCode < 400 ? 'success' : 'failure';
    const actorId = event.actorType === 'admin'
      ? (req.adminSession ? 'configured-admin' : null)
      : (event.actorType === 'customer' ? req.customerSession?.customerId || null : null);
    const actorRole = event.actorType === 'admin'
      ? (req.adminSession?.role || process.env.ADMIN_ROLE || null)
      : null;

    pool.execute(
      `INSERT INTO security_audit_events
        (request_id, event_type, outcome, actor_type, actor_id, actor_role, http_method, route_key, status_code, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.securityRequestId, event.type, outcome, event.actorType, actorId, actorRole,
        req.method, event.routeKey, res.statusCode, hashIp(req)
      ]
    ).catch(() => {
      // Keep the response path independent; emit only a correlation ID, never request data.
      process.stderr.write(JSON.stringify({ event: 'security_audit_write_failed', requestId: req.securityRequestId }) + '\\n');
    });

    res.setHeader('Server-Timing', `app;dur=${Math.max(0, Date.now() - startedAt)}`);
  });

  next();
}
