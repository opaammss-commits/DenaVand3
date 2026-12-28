import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';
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

function sendRequest(port, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ hostname: '127.0.0.1', port, path, headers }, res => {
      res.resume();
      resolve(res);
    });
    req.on('error', reject);
    req.end();
  });
}

try {
  const address = server.address();
  const httpResponse = await sendRequest(address.port, '/probe?x=1', { Host: 'attacker.example' });
  assert.equal(httpResponse.statusCode, 308);
  assert.equal(httpResponse.headers.location, 'https://shop.example/probe?x=1');

  const proxyHttp = await sendRequest(address.port, '/probe', {
    Host: 'shop.example', 'X-Forwarded-Proto': 'http'
  });
  assert.equal(proxyHttp.statusCode, 308);
  assert.equal(proxyHttp.headers.location, 'https://shop.example/probe');

  const proxyHttps = await sendRequest(address.port, '/probe', {
    Host: 'shop.example', 'X-Forwarded-Proto': 'https'
  });
  assert.equal(proxyHttps.statusCode, 200);
  assert.equal(proxyHttps.headers['strict-transport-security'], 'max-age=31536000');
} finally {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
console.log('Transport security smoke tests passed');
