import { randomBytes, scryptSync } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const rl = createInterface({ input: stdin, output: stdout });
try {
  const password = await rl.question('New admin password (minimum 14 characters): ');
  if (password.length < 14) throw new Error('Password must be at least 14 characters.');
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  console.log(`ADMIN_PASSWORD_HASH=${salt}:${hash}`);
} finally {
  rl.close();
}
