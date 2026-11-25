import { ExpoConfig, ConfigContext } from 'expo/config';
import * as path from 'path';
import * as fs from 'fs';

const TENANT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export default ({ config }: ConfigContext): ExpoConfig => {
  const tenantId = (process.env.APP_TENANT || 'havery-gold').trim();
  if (!TENANT_SLUG_REGEX.test(tenantId)) {
    throw new Error(`Invalid APP_TENANT identifier: "${tenantId}"`);
  }

  const tenantsRoot = path.resolve(__dirname, '../../tenants');
  const tenantDir = path.resolve(tenantsRoot, tenantId);
  if (!tenantDir.startsWith(tenantsRoot + path.sep)) {
    throw new Error(`Resolved tenant directory escapes tenants/: ${tenantId}`);
  }
  const tenantConfigFile = path.resolve(tenantDir, 'tenant.config.ts');

  const tenant = {
    id: tenantId,
    brandName: 'HG Store',
    androidPackageId: 'com.haverygold.app',
    version: '1.0.0',
    buildNumber: 1,
    theme: {
      primaryColor: '#c91f31',
      backgroundColor: '#f5f6f8',
    },
    contact: {
      whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '917733004475',
    },
    supabase: {
      url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo-haverygold.supabase.co',
      anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'demo-anon-key',
    },
  };

  if (fs.existsSync(tenantConfigFile)) {
    try {
      const raw = fs.readFileSync(tenantConfigFile, 'utf-8');
      const brandMatch = raw.match(/brandName:\s*['"]([^'"]+)['"]/);
      const pkgMatch = raw.match(/androidPackageId:\s*['"]([^'"]+)['"]/);
      const primaryMatch = raw.match(/primaryColor:\s*['"]([^'"]+)['"]/);
      const bgMatch = raw.match(/backgroundColor:\s*['"]([^'"]+)['"]/);

      if (brandMatch && brandMatch[1]) tenant.brandName = brandMatch[1];
      if (pkgMatch && pkgMatch[1]) tenant.androidPackageId = pkgMatch[1];
      if (primaryMatch && primaryMatch[1]) tenant.theme.primaryColor = primaryMatch[1];
      if (bgMatch && bgMatch[1]) tenant.theme.backgroundColor = bgMatch[1];
    } catch {
      // Keep default branding values on parse error
    }
  }

  const iconRelativePath = `../../tenants/${tenantId}/assets/icon.png`;
  const googleServicesPath = `../../tenants/${tenantId}/assets/google-services.json`;

  return {
    ...config,
    name: tenant.brandName,
    slug: tenant.id,
    owner: process.env.EAS_OWNER || 'kpc080s-team',
    version: tenant.version,
    orientation: 'portrait',
    icon: iconRelativePath,
    userInterfaceStyle: 'light',
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      bundleIdentifier: tenant.androidPackageId,
    },
    android: {
      adaptiveIcon: {
        foregroundImage: iconRelativePath,
        backgroundColor: tenant.theme.primaryColor,
      },
      package: tenant.androidPackageId,
      versionCode: tenant.buildNumber,
      googleServicesFile: fs.existsSync(path.resolve(__dirname, googleServicesPath))
        ? googleServicesPath
        : undefined,
      permissions: [
        'INTERNET',
        'ACCESS_NETWORK_STATE',
        'VIBRATE',
        'POST_NOTIFICATIONS',
      ],
    },
    extra: {
      tenantId: tenant.id,
      brandName: tenant.brandName,
      primaryColor: tenant.theme.primaryColor,
      whatsappNumber: tenant.contact.whatsappNumber,
      supabaseUrl: tenant.supabase.url,
      supabaseAnonKey: tenant.supabase.anonKey,
      apiUrl: process.env.EXPO_PUBLIC_API_URL,
      eas: {
        projectId: process.env.EAS_PROJECT_ID || 'e8693af3-0153-49b2-b492-a2a3e360cc5e',
      },
    },
  };
};
