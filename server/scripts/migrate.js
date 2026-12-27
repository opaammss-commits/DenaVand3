import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required database environment variables: ${missing.join(', ')}`);
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const migrationDir = path.join(currentDir, '..', 'db', 'migrations');
const connection = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number.parseInt(process.env.DB_PORT || '3306', 10),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  charset: 'utf8mb4',
  multipleStatements: true
});

try {
  await connection.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(191) NOT NULL PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const files = (await fs.readdir(migrationDir))
    .filter((name) => name.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const [rows] = await connection.execute(
      'SELECT version FROM schema_migrations WHERE version = ? LIMIT 1',
      [file]
    );
    if (rows.length) {
      console.log(`Already applied: ${file}`);
      continue;
    }

    const sql = await fs.readFile(path.join(migrationDir, file), 'utf8');
    console.log(`Applying: ${file}`);
    await connection.query(sql);
    await connection.execute('INSERT INTO schema_migrations (version) VALUES (?)', [file]);
    console.log(`Applied: ${file}`);
  }
} finally {
  await connection.end();
}
