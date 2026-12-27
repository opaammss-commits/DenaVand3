import 'dotenv/config';
import fs from 'node:fs';

const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missing = required.filter((key) => !process.env[key]);

if (missing.length) {
  throw new Error(`Missing required database environment variables: ${missing.join(', ')}`);
}

let ssl;
if (process.env.DB_SSL === 'true') {
  const caPath = process.env.DB_SSL_CA;
  ssl = {
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    ...(caPath ? { ca: fs.readFileSync(caPath, 'utf8') } : {})
  };
}

export function getDatabaseConfig(overrides = {}) {
  return {
    host: process.env.DB_HOST,
    port: Number.parseInt(process.env.DB_PORT || '3306', 10),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    waitForConnections: true,
    connectionLimit: Math.max(1, Number.parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10)),
    queueLimit: 0,
    charset: 'utf8mb4',
    timezone: 'Z',
    decimalNumbers: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    ...(ssl ? { ssl } : {}),
    ...overrides
  };
}
