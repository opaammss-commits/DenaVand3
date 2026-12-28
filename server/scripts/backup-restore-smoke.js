import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db/pool.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const root = await fs.mkdtemp(path.join(os.tmpdir(), 'denavand-backup-smoke-'));
const marker = `backup-restore-smoke-${process.pid}`;
const markerValue = { proof: 'restored', sequence: 42 };
const mediaDir = path.join(root, 'media-store');
const mediaName = '123e4567-e89b-42d3-a456-426614174000.webp';
const mediaBytes = Buffer.from('backup-restore-media-fixture');
let backupPath;
await fs.mkdir(mediaDir, { recursive: true });
await fs.writeFile(path.join(mediaDir, mediaName), mediaBytes);
const testEnv = { ...process.env, MEDIA_STORAGE_DIR: mediaDir };

try {
  await pool.execute('INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)', [marker, JSON.stringify(markerValue)]);
  const backupOutput = execFileSync(process.execPath, [path.join(currentDir, 'backup.js'), root], {
    encoding: 'utf8',
    env: testEnv
  });
  const match = backupOutput.match(/Backup completed: (.+)/);
  assert.ok(match, 'backup command should report its completed directory');
  backupPath = match[1].trim();

  const manifest = JSON.parse(await fs.readFile(path.join(backupPath, 'manifest.json'), 'utf8'));
  assert.equal(manifest.format, 'denavand-backup-v1');
  assert.equal(manifest.mediaFiles, 1, 'backup should include the media fixture');
  assert.deepEqual(await fs.readFile(path.join(backupPath, 'private-media', mediaName)), mediaBytes);
  assert.ok(manifest.tables.some((table) => table.name === 'site_settings' && table.rowCount > 0));
  assert.ok(manifest.tables.some((table) => table.name === 'rate_limiter_flexible'),
    'backup should include persistent rate-limit counters');

  const guarded = spawnSync(process.execPath, [path.join(currentDir, 'restore.js'), backupPath], {
    encoding: 'utf8',
    env: { ...testEnv, ALLOW_DESTRUCTIVE_RESTORE: 'false' }
  });
  assert.notEqual(guarded.status, 0, 'restore must refuse to run without explicit destructive confirmation');

  await pool.execute('DELETE FROM site_settings WHERE setting_key = ?', [marker]);
  await fs.unlink(path.join(mediaDir, mediaName));
  execFileSync(process.execPath, [path.join(currentDir, 'restore.js'), backupPath], {
    encoding: 'utf8',
    env: { ...testEnv, ALLOW_DESTRUCTIVE_RESTORE: 'true' }
  });
  const [rows] = await pool.execute('SELECT setting_value FROM site_settings WHERE setting_key = ? LIMIT 1', [marker]);
  assert.equal(rows.length, 1, 'restore should recover the deleted test row');
  assert.deepEqual(await fs.readFile(path.join(mediaDir, mediaName)), mediaBytes, 'restore should recover the media fixture');
  const value = typeof rows[0].setting_value === 'string' ? JSON.parse(rows[0].setting_value) : rows[0].setting_value;
  assert.deepEqual(value, markerValue);
  await pool.execute('DELETE FROM site_settings WHERE setting_key = ?', [marker]);
  console.log('Backup and restore smoke tests passed');
} finally {
  await pool.end();
  await fs.rm(root, { recursive: true, force: true });
}
