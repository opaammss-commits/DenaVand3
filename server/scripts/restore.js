import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db/pool.js';

const source = path.resolve(process.argv[2] || '');
const here = path.dirname(fileURLToPath(import.meta.url));
const mediaDir = path.resolve(process.env.MEDIA_STORAGE_DIR || path.join(here, '../../private-media'));
const allowedTables = new Set([
  'schema_migrations', 'categories', 'products', 'customers', 'customer_addresses',
  'orders', 'order_items', 'journal_items', 'site_settings', 'custom_requests',
  'customer_sessions', 'admin_sessions', 'api_rate_limits', 'rate_limiter_flexible', 'security_audit_events'
]);

if (!process.argv[2] || process.env.ALLOW_DESTRUCTIVE_RESTORE !== 'true') {
  throw new Error('Restore is destructive. Supply a backup directory and set ALLOW_DESTRUCTIVE_RESTORE=true after taking a fresh backup.');
}

const manifest = JSON.parse(await fs.readFile(path.join(source, 'manifest.json'), 'utf8'));
if (manifest.format !== 'denavand-backup-v1' || !Array.isArray(manifest.tables)) {
  throw new Error('Unsupported or invalid backup manifest.');
}
const snapshot = JSON.parse(await fs.readFile(path.join(source, 'database.json'), 'utf8'));
if (snapshot.database !== manifest.database || !Array.isArray(snapshot.tables)) {
  throw new Error('Backup database metadata does not match its manifest.');
}
const names = snapshot.tables.map((table) => table.name);
if (names.length !== manifest.tables.length || names.some((name) => !allowedTables.has(name)) ||
    new Set(names).size !== names.length ||
    snapshot.tables.some((table) => !Array.isArray(table.rows))) {
  throw new Error('Backup contains unknown, duplicate, or malformed table data.');
}
for (const table of manifest.tables) {
  const match = snapshot.tables.find((candidate) => candidate.name === table.name);
  if (!match || match.rows.length !== table.rowCount) throw new Error('Backup row counts do not match manifest.');
}
const mediaSource = path.join(source, 'private-media');
const mediaEntries = await fs.readdir(mediaSource).catch((error) => error.code === 'ENOENT' ? [] : Promise.reject(error));
if (!Number.isInteger(manifest.mediaFiles) || manifest.mediaFiles !== mediaEntries.length) {
  throw new Error('Backup media file count does not match manifest.');
}
for (const name of mediaEntries) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i.test(name)) {
    throw new Error('Backup contains an unexpected media filename.');
  }
  const stat = await fs.lstat(path.join(mediaSource, name));
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Backup media contains a non-regular file.');
}

const connection = await pool.getConnection();
try {
  const [currentRows] = await connection.query(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = \'BASE TABLE\''
  );
  const current = new Set(currentRows.map((row) => row.TABLE_NAME));
  if (names.some((name) => !current.has(name))) {
    throw new Error('Database schema is missing tables from this backup. Run npm run db:migrate first.');
  }
  await connection.query('SET FOREIGN_KEY_CHECKS = 0');
  await connection.beginTransaction();
  try {
    for (const name of names) {
      await connection.query(`DELETE FROM ${'\x60'}${name}${'\x60'}`);
    }
    for (const { name, rows } of snapshot.tables) {
      if (!rows.length) continue;
      const columns = Object.keys(rows[0]);
      if (rows.some((row) => Object.keys(row).length !== columns.length || columns.some((key) => !(key in row)))) {
        throw new Error(`Inconsistent row shape in table ${name}`);
      }
      const columnSql = columns.map((column) => `${'\x60'}${column}${'\x60'}`).join(', ');
      const placeholders = columns.map(() => '?').join(', ');
      const sql = `INSERT INTO ${'\x60'}${name}${'\x60'} (${columnSql}) VALUES (${placeholders})`;
      for (const row of rows) {
        const values = columns.map((column) => {
          const value = row[column];
          if (value !== null && typeof value === 'object' && !Buffer.isBuffer(value) && !(value instanceof Date)) {
            return JSON.stringify(value);
          }
          // MySQL DATETIME columns are serialized as ISO-8601 strings in JSON snapshots.
          // Convert UTC ISO timestamps back to MySQL's DATETIME literal format.
          if (typeof value === 'string' &&
              /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) {
            return value.replace('T', ' ').replace(/\.\d{1,3}Z$/, '').replace(/Z$/, '');
          }
          return value;
        });
        await connection.execute(sql, values);
      }
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
  }
} finally { connection.release(); }

await fs.mkdir(mediaDir, { recursive: true, mode: 0o700 });
for (const name of mediaEntries) {
  await fs.copyFile(path.join(mediaSource, name), path.join(mediaDir, name));
}
console.log(`Database restore completed from ${source}`);
console.log(`Restored ${snapshot.tables.length} tables and copied ${mediaEntries.length} media files.`);
console.warn('Media files not present in the backup were not deleted; reconcile the media directory before reopening the storefront.');
await pool.end();
