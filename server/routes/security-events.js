import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAdmin, requireAdminPermission } from '../auth/admin-auth.js';
import { createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const router = Router();
const securityEventsRateLimit = rateLimit(createRateLimitOptions({
  name: 'security-events-read',
  rule: { id: 'ip', max: 30, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'ADMIN_READ_RATE_LIMITED'
}));

router.get('/security-events', securityEventsRateLimit, requireAdmin, requireAdminPermission('security:read'), async (req, res, next) => {
  try {
    const rawLimit = req.query.limit;
    const limit = rawLimit === undefined ? 50 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ error: 'INVALID_LIMIT' });
    }
    const [rows] = await pool.execute(
      `SELECT id, request_id, event_type, outcome, actor_type, actor_id, actor_role,
              http_method, route_key, status_code, ip_hash, created_at
       FROM security_audit_events
       ORDER BY id DESC LIMIT ?`,
      [limit]
    );
    res.set('Cache-Control', 'no-store').json({
      data: rows.map(row => ({
        id: String(row.id),
        requestId: row.request_id,
        eventType: row.event_type,
        outcome: row.outcome,
        actorType: row.actor_type,
        actorId: row.actor_id,
        actorRole: row.actor_role,
        method: row.http_method,
        route: row.route_key,
        status: Number(row.status_code),
        ipHash: row.ip_hash,
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    next(error);
  }
});

export default router;
