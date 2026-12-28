import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import express from 'express';
import { createTransportSecurityMiddleware, parsePublicOrigin } from '../middleware/transport-security.js';

assert.equal(parsePublicOrigin('https://shop.example'), 'https://shop.example');
for (const invalid of ['http://shop.example', 'https://shop.example/path', 'https://user:pass@shop.example', 'not-a-url']) {
  assert.throws(() => parsePublicOrigin(invalid));
}
assert.equal(parsePublicOrigin(undefined), null);

const app = express();
app.set('trust proxy', 1);
app.use(createTransportSecurityMiddleware({ production: true, publicOrigin: 'https://shop.example' }));
app.get('/probe', (_req, res) => res.status(200).send('ok'));
const server = createServer(app);
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;
  const httpResponse = await fetch(`${base}/probe?x=1`, { headers: { Host: 'attacker.example' }, redirect: 'manual' });
  assert.equal(httpResponse.status, 308);
  assert.equal(httpResponse.headers.get('location'), 'https://shop.example/probe?x=1');

  const proxyHttp = await fetch(`${base}/probe`, {
    headers: { Host: 'shop.example', 'X-Forwarded-Proto': 'http' }, redirect: 'manual'
  });
  assert.equal(proxyHttp.status, 308);
  assert.equal(proxyHttp.headers.get('location'), 'https://shop.example/probe');

  const proxyHttps = await fetch(`${base}/probe`, {
    headers: { Host: 'shop.example', 'X-Forwarded-Proto': 'https' }
  });
  assert.equal(proxyHttps.status, 200);
  assert.equal(proxyHttps.headers.get('strict-transport-security'), 'max-age=31536000');
} finally {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
console.log('Transport security smoke tests passed');
