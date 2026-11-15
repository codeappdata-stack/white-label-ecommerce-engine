import * as fs from 'fs';
import * as path from 'path';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseArgs() {
  const args = process.argv.slice(2);
  let name = '';
  let primaryColor = '#0284c7';
  let whatsapp = '919876543210';
  let packageId = '';

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--name=')) {
      name = arg.split('=')[1];
    } else if (arg === '--name' && args[i + 1]) {
      name = args[++i];
    } else if (arg.startsWith('--primary=')) {
      primaryColor = arg.split('=')[1];
    } else if (arg.startsWith('--whatsapp=')) {
      whatsapp = arg.split('=')[1];
    } else if (arg.startsWith('--package=')) {
      packageId = arg.split('=')[1];
    }
  }

  if (!name) {
    console.error('❌ Error: Tenant name is required.');
    console.error('Example: npm run tenant:create -- --name="VoltMaster" --primary="#0284c7"');
    process.exit(1);
  }

  const slug = slugify(name);
  if (!packageId) {
    packageId = `com.${slug.replace(/-/g, '')}.app`;
  }

  return { name, slug, primaryColor, whatsapp, packageId };
}

async function main() {
  const { name, slug, primaryColor, whatsapp, packageId } = parseArgs();
  const rootDir = path.resolve(__dirname, '..');
  const targetDir = path.join(rootDir, 'tenants', slug);
  const templateDir = path.join(rootDir, 'tenants', '_template');

  console.log('\n======================================================');
  console.log(`⚡ ONBOARDING NEW CLIENT TENANT: [${name}]`);
  console.log('======================================================\n');

  if (fs.existsSync(targetDir)) {
    console.error(`❌ Error: Tenant folder already exists at: ${targetDir}`);
    process.exit(1);
  }

  fs.mkdirSync(path.join(targetDir, 'assets'), { recursive: true });

  // Read template config and replace placeholders
  const templateConfigFile = path.join(templateDir, 'tenant.config.ts');
  let configContent = fs.readFileSync(templateConfigFile, 'utf-8');

  configContent = configContent
    .replace(/{{TENANT_ID}}/g, slug)
    .replace(/{{BRAND_NAME}}/g, name)
    .replace(/{{TAGLINE}}/g, `${name} Electrical Supplies & Catalog`)
    .replace(/{{ANDROID_PACKAGE_ID}}/g, packageId)
    .replace(/{{PRIMARY_COLOR}}/g, primaryColor)
    .replace(/{{PRIMARY_GRADIENT}}/g, primaryColor)
    .replace(/{{ACCENT_COLOR}}/g, '#f59e0b')
    .replace(/{{WHATSAPP_NUMBER}}/g, whatsapp)
    .replace(/{{SUPPORT_PHONE}}/g, `+${whatsapp}`)
    .replace(/{{ORDER_PREFIX}}/g, name.substring(0, 3).toUpperCase());

  fs.writeFileSync(path.join(targetDir, 'tenant.config.ts'), configContent);

  // Copy template assets
  const templateAssetsDir = path.join(templateDir, 'assets');
  if (fs.existsSync(templateAssetsDir)) {
    const assets = fs.readdirSync(templateAssetsDir);
    for (const asset of assets) {
      fs.copyFileSync(
        path.join(templateAssetsDir, asset),
        path.join(targetDir, 'assets', asset)
      );
    }
  }

  // Create .env.local
  const envContent = `# Environment configuration for tenant: ${name}
APP_TENANT=${slug}
NEXT_PUBLIC_SUPABASE_URL=https://${slug}.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-${slug}-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-${slug}-service-role-key
NEXT_PUBLIC_WHATSAPP_NUMBER=${whatsapp}
`;
  fs.writeFileSync(path.join(targetDir, '.env.local'), envContent);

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
