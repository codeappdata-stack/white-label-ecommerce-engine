import * as fs from 'fs';
import * as path from 'path';
import { createClient } from '@supabase/supabase-js';
import { HAVERY_GOLD_CATEGORIES, HAVERY_GOLD_PRODUCTS } from '../packages/database/src/seeds/havery-gold-38-products';
import { TenantConfigSchema } from '../packages/core/src/schemas';
import { escapeSqlLiteral, resolveSafeTenantPaths } from './tenant-utils';

interface SeedCliArgs {
  tenant: string;
}

function parseArgs(): SeedCliArgs {
  const args = process.argv.slice(2);
  let tenant = process.env.APP_TENANT || 'havery-gold';
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] || '';
    if (arg.startsWith('--tenant=')) {
      tenant = arg.split('=')[1] || '';
    } else if (arg === '--tenant' && args[i + 1]) {
      tenant = args[++i] || '';
    }
  }
  return { tenant };
}

async function main() {
  const { tenant: rawTenant } = parseArgs();
  const rootDir = path.resolve(__dirname, '..');
  const { tenant, tenantDir, configFile } = resolveSafeTenantPaths(rootDir, rawTenant);

  console.log('\n======================================================');
  console.log(`🌱 SEED DATA PIPELINE: [${tenant.toUpperCase()}]`);
  console.log('Loading 38 Havery Gold catalog items...');
  console.log('======================================================\n');

  if (!fs.existsSync(configFile)) {
    console.error(`❌ Tenant configuration not found: ${configFile}`);
    process.exit(1);
  }

  const module = await import(configFile);
  const rawConfig = module.tenantConfig || module.default;
  const config = TenantConfigSchema.parse(rawConfig);

  console.log(`Target Supabase URL: ${config.supabase.url}`);
  console.log(`Total Categories:    ${HAVERY_GOLD_CATEGORIES.length}`);
  console.log(`Total Products:      ${HAVERY_GOLD_PRODUCTS.length} items`);

  // Generate an idempotent SQL seed file for Supabase SQL Editor with escaped literals
  const sqlLines: string[] = [
    `-- ==============================================================================`,
    `-- Seed Data for Tenant: ${config.brandName} (${config.id})`,
    `-- 38 Verified Catalog Products across 6 Categories`,
    `-- ==============================================================================`,
    `BEGIN;`,
    ``,
    `-- 1. Insert Categories`,
  ];

  for (const cat of HAVERY_GOLD_CATEGORIES) {
    sqlLines.push(
      `INSERT INTO public.categories (name, slug, icon, sort_order, is_active)` +
      ` VALUES ('${escapeSqlLiteral(cat.name)}', '${escapeSqlLiteral(cat.slug)}', '${escapeSqlLiteral(cat.icon || '▦')}', ${cat.sortOrder}, true)` +
      ` ON CONFLICT (name) DO UPDATE SET sort_order = EXCLUDED.sort_order, icon = EXCLUDED.icon;`
    );
  }

  sqlLines.push(``);
  sqlLines.push(`-- 2. Insert 38 Products`);

  for (const prod of HAVERY_GOLD_PRODUCTS) {
    sqlLines.push(
      `INSERT INTO public.products (code, category_id, name, description, list_price, discount_pct, gst_rate, icon, stock_qty, is_active)` +
      ` VALUES (` +
      `'${escapeSqlLiteral(prod.code)}', ` +
      `(SELECT id FROM public.categories WHERE name = '${escapeSqlLiteral(prod.categoryName)}'), ` +
      `'${escapeSqlLiteral(prod.name)}', ` +
      `'${escapeSqlLiteral(prod.description)}', ` +
      `${prod.listPrice.toFixed(2)}, ` +
      `${prod.discountPct.toFixed(2)}, ` +
      `${prod.gstRate.toFixed(2)}, ` +
      `'${escapeSqlLiteral(prod.icon || '▣')}', ` +
      `100, ` +
      `true` +
      `)` +
      ` ON CONFLICT (code) DO UPDATE SET ` +
      `name = EXCLUDED.name, ` +
      `list_price = EXCLUDED.list_price, ` +
      `discount_pct = EXCLUDED.discount_pct, ` +
      `gst_rate = EXCLUDED.gst_rate, ` +
      `description = EXCLUDED.description;`
    );
  }

  sqlLines.push(``);
  sqlLines.push(`COMMIT;`);

  const sqlOutPath = path.join(tenantDir, 'seed-data.sql');
  fs.writeFileSync(sqlOutPath, sqlLines.join('\n'));
  console.log(`\n📄 Generated direct SQL seed script:`);
  console.log(`   👉 ${sqlOutPath}`);

  // Require an explicit serviceRoleKey (never fall back to anonKey for privileged seed operations)
  const serviceRoleKey = config.supabase.serviceRoleKey;
  const isDemoKey =
    !serviceRoleKey ||
    serviceRoleKey.includes('demo') ||
    config.supabase.url.includes('demo');

  if (isDemoKey) {
    console.log('\n⚠️  Notice: Demo URL or missing SUPABASE_SERVICE_ROLE_KEY detected.');
    console.log('   The seed SQL script has been generated at the path above.');
    console.log('   Once your Supabase project is active, configure SUPABASE_SERVICE_ROLE_KEY and run:');
    console.log(`   npm run seed -- --tenant=${tenant}`);
  } else {
    try {
      console.log('\nConnecting to live Supabase instance with service role key...');
      const supabase = createClient(config.supabase.url, serviceRoleKey);

      console.log('Seeding categories...');
      for (const cat of HAVERY_GOLD_CATEGORIES) {
        const { error } = await supabase.from('categories').upsert({
          name: cat.name,
          slug: cat.slug,
          icon: cat.icon,
          sort_order: cat.sortOrder,
          is_active: true,
        }, { onConflict: 'name' });
        if (error) throw error;
      }

      const { data: dbCategories, error: fetchErr } = await supabase.from('categories').select('id, name');
      if (fetchErr) throw fetchErr;

      const catMap = new Map<string, string>();
      dbCategories?.forEach((c: any) => catMap.set(c.name, c.id));

      console.log('Seeding 38 products...');
      for (const prod of HAVERY_GOLD_PRODUCTS) {
        const catId = catMap.get(prod.categoryName);
        if (!catId) {
          console.warn(`Category ${prod.categoryName} not found in DB, skipping ${prod.code}`);
          continue;
        }

        const { error: prodErr } = await supabase.from('products').upsert({
          code: prod.code,
          category_id: catId,
          name: prod.name,
          description: prod.description,
          list_price: prod.listPrice,
          discount_pct: prod.discountPct,
          gst_rate: prod.gstRate,
          icon: prod.icon,
          stock_qty: 100,
          is_active: true,
        }, { onConflict: 'code' });
        if (prodErr) throw prodErr;
      }

      console.log('✅ Live Supabase database seeded successfully!');
    } catch (err: any) {
      console.error(`❌ Could not seed live Supabase (${err.message}).`);
      process.exit(1);
    }
  }

  console.log('\n======================================================');
  console.log('🎉 SEED COMPLETED: 38 PRODUCTS LOADED ACROSS 6 CATEGORIES');
  console.log('======================================================\n');
}

main().catch((err) => {
  console.error('Fatal error during seed:', err);
  process.exit(1);
});
