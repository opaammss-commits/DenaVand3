import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { getDatabaseConfig } from '../db/config.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const migrationDir = path.join(currentDir, '..', 'db', 'migrations');
const connection = await mysql.createConnection(getDatabaseConfig({ multipleStatements: true }));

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
