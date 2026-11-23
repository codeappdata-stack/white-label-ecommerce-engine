import * as fs from 'fs';
import * as path from 'path';

const storePath = path.resolve(__dirname, '../apps/admin/data/store.json');

const args = process.argv.slice(2);
const newPassword = (args[0] && args[0].trim()) ? args[0].trim() : 'admin123';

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

  store.settings.adminPassword = newPassword;

  fs.writeFileSync(storePath, JSON.stringify(store, null, 2), 'utf-8');

  console.log('\n' + '='.repeat(60));
  console.log('👑 HG STORE ADMIN PASSCODE RESET');
  console.log('='.repeat(60));
  console.log(`✓ Admin Password successfully updated!`);
  console.log(`• New Password:         ${newPassword}`);
  console.log(`• Master Recovery Key:  ${process.env.ADMIN_RECOVERY_KEY || 'HG-RESET-2026'}`);
  console.log(`• Admin Web URL:        http://localhost:3000 (or LAN IP:3000)`);
  console.log('='.repeat(60) + '\n');
} catch (err: any) {
  console.error('❌ Failed to reset admin password:', err.message);
  process.exit(1);
}
