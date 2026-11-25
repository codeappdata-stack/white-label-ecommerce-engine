import * as fs from 'fs';
import * as path from 'path';
import { HexColorRegex, PackageIdRegex, PhoneRegex, SafeLabelRegex } from '../packages/core/src/schemas';
import { resolveSafeTenantPaths } from './tenant-utils';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeTsString(value: string): string {
  return JSON.stringify(value).slice(1, -1);
}

function sanitizeEnvValue(value: string): string {
  return value.replace(/[\r\n]/g, '');
}

function parseArgs() {
  const args = process.argv.slice(2);
  let name = '';
  let primaryColor = '#0284c7';
  let whatsapp = '919876543210';
  let packageId = '';

  for (let i = 0; i < args.length; i++) {
    const arg = args[i] || '';
    if (arg.startsWith('--name=')) {
      name = arg.split('=')[1] || '';
    } else if (arg === '--name' && args[i + 1]) {
      name = args[++i] || '';
    } else if (arg.startsWith('--primary=')) {
      primaryColor = arg.split('=')[1] || '';
    } else if (arg.startsWith('--whatsapp=')) {
      whatsapp = arg.split('=')[1] || '';
    } else if (arg.startsWith('--package=')) {
      packageId = arg.split('=')[1] || '';
    }
  }

  name = name.trim();
  if (!name || !SafeLabelRegex.test(name)) {
    console.error('❌ Error: Valid tenant name (2-100 safe characters) is required.');
    console.error('Example: npm run tenant:create -- --name="VoltMaster" --primary="#0284c7"');
    process.exit(1);
  }

  if (!HexColorRegex.test(primaryColor)) {
    console.error(`❌ Error: Invalid hex color "${primaryColor}". Expected #RGB or #RRGGBB.`);
    process.exit(1);
  }

  if (!PhoneRegex.test(whatsapp)) {
    console.error(`❌ Error: Invalid WhatsApp number "${whatsapp}". Expected 10-15 digits.`);
    process.exit(1);
  }

  const slug = slugify(name);
  if (!packageId) {
    packageId = `com.${slug.replace(/-/g, '')}.app`;
  }
  if (!PackageIdRegex.test(packageId)) {
    console.error(`❌ Error: Invalid Android package ID "${packageId}".`);
    process.exit(1);
  }

  return { name, slug, primaryColor, whatsapp, packageId };
}

async function main() {
  const { name, slug, primaryColor, whatsapp, packageId } = parseArgs();
  const rootDir = path.resolve(__dirname, '..');
  const { tenantDir } = resolveSafeTenantPaths(rootDir, slug);
  const templateDir = path.join(rootDir, 'tenants', '_template');

  console.log('\n======================================================');
  console.log(`⚡ ONBOARDING NEW CLIENT TENANT: [${name}]`);
  console.log('======================================================\n');

  if (fs.existsSync(tenantDir)) {
    console.error(`❌ Error: Tenant folder already exists at: ${tenantDir}`);
    process.exit(1);
  }

  fs.mkdirSync(path.join(tenantDir, 'assets'), { recursive: true });

  const orderPrefix =
    name
      .replace(/[^a-zA-Z0-9]/g, '')
      .substring(0, 3)
      .toUpperCase() || 'HG';

  // Read template config and safely escape interpolated placeholders
  const templateConfigFile = path.join(templateDir, 'tenant.config.ts');
  let configContent = fs.readFileSync(templateConfigFile, 'utf-8');

  configContent = configContent
    .replace(/{{TENANT_ID}}/g, escapeTsString(slug))
    .replace(/{{BRAND_NAME}}/g, escapeTsString(name))
    .replace(/{{TAGLINE}}/g, escapeTsString(`${name} Electrical Supplies & Catalog`))
    .replace(/{{ANDROID_PACKAGE_ID}}/g, escapeTsString(packageId))
    .replace(/{{PRIMARY_COLOR}}/g, escapeTsString(primaryColor))
    .replace(/{{PRIMARY_GRADIENT}}/g, escapeTsString(primaryColor))
    .replace(/{{ACCENT_COLOR}}/g, '#f59e0b')
    .replace(/{{WHATSAPP_NUMBER}}/g, escapeTsString(whatsapp))
    .replace(/{{SUPPORT_PHONE}}/g, escapeTsString(`+${whatsapp}`))
    .replace(/{{ORDER_PREFIX}}/g, escapeTsString(orderPrefix));

  fs.writeFileSync(path.join(tenantDir, 'tenant.config.ts'), configContent);

  // Copy template assets
  const templateAssetsDir = path.join(templateDir, 'assets');
  if (fs.existsSync(templateAssetsDir)) {
    const assets = fs.readdirSync(templateAssetsDir);
    for (const asset of assets) {
      fs.copyFileSync(
        path.join(templateAssetsDir, asset),
        path.join(tenantDir, 'assets', asset)
      );
    }
  }

  // Create .env.local safely without newline injection
  const safeName = sanitizeEnvValue(name);
  const safeSlug = sanitizeEnvValue(slug);
  const safeWhatsapp = sanitizeEnvValue(whatsapp);
  const envContent = `# Environment configuration for tenant: ${safeName}
APP_TENANT=${safeSlug}
NEXT_PUBLIC_SUPABASE_URL=https://${safeSlug}.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-${safeSlug}-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-${safeSlug}-service-role-key
NEXT_PUBLIC_WHATSAPP_NUMBER=${safeWhatsapp}
`;
  fs.writeFileSync(path.join(tenantDir, '.env.local'), envContent, { mode: 0o600 });

  console.log(`✅ Tenant directory initialized at: tenants/${slug}/`);
  console.log(`✅ Config created:               tenants/${slug}/tenant.config.ts`);
  console.log(`✅ Assets copied:                tenants/${slug}/assets/`);
  console.log(`✅ Local env scaffolded:         tenants/${slug}/.env.local`);
  console.log('\nNext steps to launch client in <30 minutes:');
  console.log(`1. Create Supabase project and paste credentials into tenants/${slug}/.env.local`);
  console.log(`2. Run: npm run seed -- --tenant=${slug}`);
  console.log(`3. Run: npm run build:client -- --tenant=${slug}`);
  console.log('======================================================\n');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
