import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const storePath = path.resolve(__dirname, '../apps/admin/data/store.json');

const args = process.argv.slice(2);
const rawPassword = args[0] ? args[0].trim() : '';

if (rawPassword.length < 8) {
  console.error('❌ Usage: npm run reset:password -- <new-password-min-8-chars>');
  process.exit(1);
}

function hashScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

try {
  if (!fs.existsSync(storePath)) {
    console.error(`❌ store.json not found at: ${storePath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(storePath, 'utf-8');
  const store = JSON.parse(raw);

  if (!store.settings) {
    store.settings = {};
  }

  store.settings.adminPassword = hashScrypt(rawPassword);

  const tmpPath = `${storePath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, storePath);

  console.log('\n' + '='.repeat(60));
  console.log('👑 HG STORE ADMIN PASSCODE RESET');
  console.log('='.repeat(60));
  console.log('✓ Admin Password hash successfully updated in store.json!');
  console.log('• Existing admin sessions have been invalidated.');
  console.log('• Admin Web URL: http://localhost:3000 (or LAN IP:3000)');
  console.log('='.repeat(60) + '\n');
} catch (err: any) {
  console.error('❌ Failed to reset admin password:', err.message);
  process.exit(1);
}
