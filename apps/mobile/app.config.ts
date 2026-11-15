import { ExpoConfig, ConfigContext } from 'expo/config';
import * as path from 'path';
import * as fs from 'fs';

export default ({ config }: ConfigContext): ExpoConfig => {
  const tenantId = process.env.APP_TENANT || 'havery-gold';
  const tenantDir = path.resolve(__dirname, '../../tenants', tenantId);
  const tenantConfigFile = path.join(tenantDir, 'tenant.config.ts');

  let tenant = {
    id: 'havery-gold',
    brandName: 'Havery Gold',
    androidPackageId: 'com.haverygold.app',
    version: '1.0.0',
    buildNumber: 1,
    theme: {
      primaryColor: '#c91f31',
      backgroundColor: '#f5f6f8',
    },
    contact: {
      whatsappNumber: '919876543210',
    },
    supabase: {
      url: 'https://demo-haverygold.supabase.co',
      anonKey: 'demo-anon-key',
    },
  };

  if (fs.existsSync(tenantConfigFile)) {
    try {
      // Synchronously check or load JSON/TS config
      const raw = fs.readFileSync(tenantConfigFile, 'utf-8');
      const brandMatch = raw.match(/brandName:\s*['"]([^'"]+)['"]/);
      const pkgMatch = raw.match(/androidPackageId:\s*['"]([^'"]+)['"]/);
      const primaryMatch = raw.match(/primaryColor:\s*['"]([^'"]+)['"]/);
      const bgMatch = raw.match(/backgroundColor:\s*['"]([^'"]+)['"]/);

      if (brandMatch) tenant.brandName = brandMatch[1];
      if (pkgMatch) tenant.androidPackageId = pkgMatch[1];
      if (primaryMatch) tenant.theme.primaryColor = primaryMatch[1];
      if (bgMatch) tenant.theme.backgroundColor = bgMatch[1];
      tenant.id = tenantId;
    } catch {
      // Fallback to defaults
    }
  }

  const iconRelativePath = `../../tenants/${tenantId}/assets/icon.png`;
  const splashRelativePath = `../../tenants/${tenantId}/assets/splash.png`;
  const googleServicesPath = `../../tenants/${tenantId}/assets/google-services.json`;

  return {
    ...config,
    name: tenant.brandName,
    slug: tenant.id,
    version: tenant.version,
    orientation: 'portrait',
    icon: iconRelativePath,
    userInterfaceStyle: 'light',
    splash: {
      image: splashRelativePath,
      resizeMode: 'contain',
      backgroundColor: tenant.theme.primaryColor,
    },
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
      eas: {
        projectId: process.env.EAS_PROJECT_ID,
      },
    },
  };
};
