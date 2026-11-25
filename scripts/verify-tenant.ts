import * as fs from 'fs';
import * as path from 'path';
import { TenantConfigSchema } from '../packages/core/src/schemas';
import { resolveSafeTenantPaths } from './tenant-utils';

async function main() {
  const args = process.argv.slice(2);
  let rawTenant = process.env.APP_TENANT || 'havery-gold';
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] || '';
    if (arg.startsWith('--tenant=')) {
      rawTenant = arg.split('=')[1] || '';
    } else if (arg === '--tenant' && args[i + 1]) {
      rawTenant = args[++i] || '';
    }
  }

  const rootDir = path.resolve(__dirname, '..');
  const { tenant, tenantDir, configFile } = resolveSafeTenantPaths(rootDir, rawTenant);

  console.log('\n======================================================');
  console.log(`🔍 TENANT HEALTH & CONFIG CHECK: [${tenant.toUpperCase()}]`);
  console.log('======================================================\n');

  if (!fs.existsSync(configFile)) {
    console.error(`❌ Tenant directory or config not found: ${configFile}`);
    process.exit(1);
  }

  const module = await import(configFile);
  const rawConfig = module.tenantConfig || module.default;
  const result = TenantConfigSchema.safeParse(rawConfig);

  if (!result.success) {
    console.error('❌ Tenant configuration schema errors:');
    console.error(result.error.format());
    process.exit(1);
  }

  const config = result.data;
  console.log('✅ Configuration Schema: PASSED');
  console.log(`   • Brand:       ${config.brandName}`);
  console.log(`   • Package ID:  ${config.androidPackageId}`);
  console.log(`   • Theme Color: ${config.theme.primaryColor}`);
  console.log(`   • WhatsApp:    +${config.contact.whatsappNumber}`);
  console.log(`   • Supabase:    ${config.supabase.url}`);

  // Assets check
  const assetsDir = path.join(tenantDir, 'assets');
  const iconExists = fs.existsSync(path.join(assetsDir, 'icon.png'));
  const splashExists = fs.existsSync(path.join(assetsDir, 'splash.png'));
  const googleJsonExists = fs.existsSync(path.join(assetsDir, 'google-services.json'));

  console.log('\nAsset Diagnostics:');
  console.log(`   • icon.png:             ${iconExists ? '✅ Found' : '⚠️ Missing'}`);
  console.log(`   • splash.png:           ${splashExists ? '✅ Found' : '⚠️ Missing'}`);
  console.log(`   • google-services.json: ${googleJsonExists ? '✅ Found' : '⚠️ Missing (push notifications disabled)'}`);

  console.log('\n======================================================');
  console.log('✅ TENANT VERIFICATION COMPLETE: ALL CHECKS PASSED');
  console.log('======================================================\n');
}

main().catch((err) => {
  console.error('Fatal error during verification:', err);
  process.exit(1);
});
