import assert from 'node:assert/strict';
import { pool } from '../db/pool.js';

const baseUrl = process.env.API_BASE_URL || 'http://127.0.0.1:3210';
const origin = baseUrl;
const adminPassword = process.env.ADMIN_PASSWORD || '';
const adminUsername = process.env.ADMIN_USERNAME || '';
assert.ok(adminPassword && adminUsername, 'CI admin credentials must be configured');

const before = await pool.execute('SELECT COALESCE(MAX(id), 0) AS id FROM security_audit_events');
const startId = Number(before[0][0].id);

const invalidLogin = await fetch(`${baseUrl}/api/admin/login`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: adminUsername, password: 'wrong-password-for-audit-test' })
});
assert.equal(invalidLogin.status, 401);

const validLogin = await fetch(`${baseUrl}/api/admin/login`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: adminUsername, password: adminPassword })
});
assert.equal(validLogin.status, 200);
assert.ok(validLogin.headers.get('x-request-id'), 'responses should include a correlation ID');
const auth = await validLogin.json();
const cookie = validLogin.headers.get('set-cookie')?.split(';', 1)[0];
assert.ok(cookie && auth.csrfToken, 'admin login should issue session cookie and CSRF token');

const unauthorized = await fetch(`${baseUrl}/api/admin/security-events`);
assert.equal(unauthorized.status, 401, 'security event feed must require admin authentication');

let rows = [];
for (let attempt = 0; attempt < 30; attempt += 1) {
  [rows] = await pool.execute(
    'SELECT event_type, outcome, route_key, ip_hash FROM security_audit_events WHERE id > ? ORDER BY id ASC',
    [startId]
  );
  if (rows.some(row => row.event_type === 'admin.login' && row.outcome === 'success') &&
      rows.some(row => row.event_type === 'admin.login' && row.outcome === 'failure')) break;
  await new Promise(resolve => setTimeout(resolve, 100));
}
assert.ok(rows.some(row => row.event_type === 'admin.login' && row.outcome === 'failure' && row.route_key === 'admin.login'));
assert.ok(rows.some(row => row.event_type === 'admin.login' && row.outcome === 'success' && row.route_key === 'admin.login'));
assert.ok(rows.every(row => !String(row.route_key).includes('?')), 'query strings must not be stored');
assert.ok(rows.every(row => row.ip_hash === null || /^[a-f0-9]{64}$/.test(row.ip_hash)), 'IP addresses must be stored only as keyed hashes');

const eventsResponse = await fetch(`${baseUrl}/api/admin/security-events?limit=100`, {
  headers: { Cookie: cookie }
});
assert.equal(eventsResponse.status, 200);
const eventsPayload = await eventsResponse.json();
assert.ok(Array.isArray(eventsPayload.data));
assert.ok(eventsPayload.data.some(row => row.eventType === 'admin.login'));
assert.ok(!JSON.stringify(eventsPayload).includes(adminPassword), 'event feed must never expose credentials');

const logout = await fetch(`${baseUrl}/api/admin/logout`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': auth.csrfToken }
});
assert.equal(logout.status, 204);
console.log('Security audit smoke tests passed.');
await pool.end();
