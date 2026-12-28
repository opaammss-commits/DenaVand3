import 'dotenv/config';
import fs from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db/pool.js';

const root = path.resolve(process.argv[2] || './backups');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const destination = path.join(root, `denavand-${stamp}`);
const temporary = `${destination}.tmp`;
const here = path.dirname(fileURLToPath(import.meta.url));
const mediaDir = path.resolve(process.env.MEDIA_STORAGE_DIR || path.join(here, '../../private-media'));

async function copyMedia(source, target) {
  let entries;
  try { entries = await fs.readdir(source, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return 0; throw error; }
  await fs.mkdir(target, { recursive: true, mode: 0o700 });
  let count = 0;
  for (const entry of entries) {
    if (!entry.isFile() || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i.test(entry.name)) continue;
    const sourcePath = path.join(source, entry.name);
    const stat = await fs.lstat(sourcePath);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Media backup encountered a non-regular file.');
    await fs.copyFile(sourcePath, path.join(target, entry.name), constants.COPYFILE_EXCL);
    count++;
  }
  return count;
}

try {
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  await fs.mkdir(temporary, { mode: 0o700 });
  const connection = await pool.getConnection();
  let tables;
  let database;
  try {
    await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await connection.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    const [tableRows] = await connection.query(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = \'BASE TABLE\' ORDER BY TABLE_NAME'
    );
    tables = [];
    for (const { TABLE_NAME } of tableRows) {
      const [rows] = await connection.query(`SELECT * FROM ${'\x60'}${TABLE_NAME.replace(/\x60/g, '\x60\x60')}${'\x60'}`);
      tables.push({ name: TABLE_NAME, rows });
    }
    const [dbRows] = await connection.query('SELECT DATABASE() AS name');
    database = dbRows[0]?.name;
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }

  await fs.writeFile(path.join(temporary, 'database.json'), JSON.stringify({ database, tables }), { flag: 'wx', mode: 0o600 });
  const mediaCount = await copyMedia(mediaDir, path.join(temporary, 'private-media'));
  const manifest = {
    format: 'denavand-backup-v1',
    createdAt: new Date().toISOString(),
    database,
    tables: tables.map(({ name, rows }) => ({ name, rowCount: rows.length })),
    mediaFiles: mediaCount,
    restoreRequires: 'Same DENAVAND schema migrations applied before restore'
  };
  await fs.writeFile(path.join(temporary, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx', mode: 0o600 });
  await fs.rename(temporary, destination);
  console.log(`Backup completed: ${destination}`);
  console.log(`Tables: ${tables.length}; media files: ${mediaCount}`);
} catch (error) {
  await fs.rm(temporary, { recursive: true, force: true });
  console.error('Backup failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
