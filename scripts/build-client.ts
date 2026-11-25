import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { PublicTenantConfigSchema, TenantConfigSchema } from '../packages/core/src/schemas';
import { escapeGroovyString, escapeXml, resolveSafeTenantPaths } from './tenant-utils';

interface CliArgs {
  tenant: string;
  variant: 'release' | 'debug';
  skipGradle: boolean;
}

const ALLOWED_VARIANTS = new Set<'release' | 'debug'>(['release', 'debug']);

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let tenant = process.env.APP_TENANT || 'havery-gold';
  let variantRaw = 'release';
  let skipGradle = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i] || '';
    if (arg.startsWith('--tenant=')) {
      tenant = arg.split('=')[1] || '';
    } else if (arg === '--tenant' && args[i + 1]) {
      tenant = args[++i] || '';
    } else if (arg.startsWith('--variant=')) {
      variantRaw = arg.split('=')[1] || '';
    } else if (arg === '--variant' && args[i + 1]) {
      variantRaw = args[++i] || '';
    } else if (arg === '--skip-gradle' || arg === '--dry-run') {
      skipGradle = true;
    }
  }

  if (!ALLOWED_VARIANTS.has(variantRaw as 'release' | 'debug')) {
    console.error(`❌ Error: Invalid --variant "${variantRaw}". Allowed values: release, debug.`);
    process.exit(1);
  }

  return { tenant, variant: variantRaw as 'release' | 'debug', skipGradle };
}

async function main() {
  const { tenant: rawTenant, variant, skipGradle } = parseArgs();
  const rootDir = path.resolve(__dirname, '..');
  const { tenant, tenantDir, configFile } = resolveSafeTenantPaths(rootDir, rawTenant);

  console.log('\n======================================================');
  console.log(`🚀 BRANDED APK BUILD PIPELINE: [${tenant.toUpperCase()}]`);
  console.log('======================================================\n');

  // 1. Verify tenant config exists
  if (!fs.existsSync(configFile)) {
    console.error(`❌ Error: Tenant configuration file not found at: ${configFile}`);
    console.error(`Available tenants: ${fs.readdirSync(path.join(rootDir, 'tenants')).filter(f => !f.startsWith('_')).join(', ')}`);
    process.exit(1);
  }

  // 2. Load and validate tenant config
  console.log(`[1/5] 📋 Loading & Validating tenant config: ${tenant}...`);
  const module = await import(configFile);
  const rawConfig = module.tenantConfig || module.default;

  const parseResult = TenantConfigSchema.safeParse(rawConfig);
  if (!parseResult.success) {
    console.error('❌ Tenant configuration schema validation failed:');
    console.error(JSON.stringify(parseResult.error.format(), null, 2));
    process.exit(1);
  }

  const config = parseResult.data;
  // Strip all server-only secrets (Supabase serviceRoleKey, Firebase privateKey/clientEmail) before bundling
  const publicConfig = PublicTenantConfigSchema.parse({
    ...config,
    supabase: {
      url: config.supabase.url,
      anonKey: config.supabase.anonKey,
      storageBucket: config.supabase.storageBucket,
    },
    firebase: {
      projectId: config.firebase.projectId,
      fcmEnabled: config.firebase.fcmEnabled,
    },
  });

  console.log(`   ✅ Brand Name:         "${publicConfig.brandName}"`);
  console.log(`   ✅ Android Package ID: "${publicConfig.androidPackageId}"`);
  console.log(`   ✅ Version:            ${publicConfig.version} (Build ${publicConfig.buildNumber})`);
  console.log(`   ✅ Primary Brand Color: ${publicConfig.theme.primaryColor}`);
  console.log(`   ✅ WhatsApp Hotline:   ${publicConfig.contact.whatsappNumber}`);
  console.log(`   ✅ Supabase Instance:  ${publicConfig.supabase.url}`);

  // 3. Verify assets
  console.log('\n[2/5] 🎨 Checking branded assets...');
  const assetsDir = path.join(tenantDir, 'assets');
  const iconPath = path.join(assetsDir, 'icon.png');
  const splashPath = path.join(assetsDir, 'splash.png');
  const googleServicesPath = path.join(assetsDir, 'google-services.json');

  if (!fs.existsSync(iconPath)) {
    console.warn(`   ⚠️ Warning: icon.png not found at ${iconPath}. Using fallback.`);
  } else {
    console.log(`   ✅ App Icon:   ${iconPath}`);
  }

  if (!fs.existsSync(splashPath)) {
    console.warn(`   ⚠️ Warning: splash.png not found at ${splashPath}. Using fallback.`);
  } else {
    console.log(`   ✅ Splash Screen: ${splashPath}`);
  }

  if (!fs.existsSync(googleServicesPath)) {
    console.warn(`   ⚠️ Warning: google-services.json not found. Push notifications will be disabled.`);
  } else {
    console.log(`   ✅ Firebase Services: ${googleServicesPath}`);
  }

  // 4. Generate Android native build project
  console.log('\n[3/5] ⚙️  Generating native Android project with dynamic branding...');
  const distDir = path.join(rootDir, 'dist');
  const outputApkDir = path.join(distDir, 'apk');
  const androidBuildsRoot = path.resolve(distDir, 'android-builds');
  const nativeBuildDir = path.resolve(androidBuildsRoot, tenant);
  if (!nativeBuildDir.startsWith(androidBuildsRoot + path.sep)) {
    throw new Error(`Invalid native build path for tenant ${tenant}`);
  }

  fs.mkdirSync(outputApkDir, { recursive: true });
  fs.mkdirSync(nativeBuildDir, { recursive: true });

  const androidManifestContent = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="${escapeXml(publicConfig.androidPackageId)}">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:label="${escapeXml(publicConfig.brandName)}"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:theme="@style/AppTheme"
        android:allowBackup="false"
        android:supportsRtl="true">

        <meta-data android:name="tenant_id" android:value="${escapeXml(publicConfig.id)}" />
        <meta-data android:name="supabase_url" android:value="${escapeXml(publicConfig.supabase.url)}" />
        <meta-data android:name="whatsapp_number" android:value="${escapeXml(publicConfig.contact.whatsappNumber)}" />

        <activity
            android:name=".MainActivity"
            android:label="${escapeXml(publicConfig.brandName)}"
            android:exported="true"
            android:configChanges="keyboard|keyboardHidden|orientation|screenSize"
            android:launchMode="singleTask"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`;

  const buildGradleContent = `apply plugin: 'com.android.application'

android {
    namespace "${escapeGroovyString(publicConfig.androidPackageId)}"
    compileSdkVersion 34

    defaultConfig {
        applicationId "${escapeGroovyString(publicConfig.androidPackageId)}"
        minSdkVersion 24
        targetSdkVersion 34
        versionCode ${publicConfig.buildNumber}
        versionName "${escapeGroovyString(publicConfig.version)}"

        resValue "string", "app_name", "${escapeGroovyString(publicConfig.brandName)}"
        resValue "string", "tenant_id", "${escapeGroovyString(publicConfig.id)}"
        resValue "string", "primary_color", "${escapeGroovyString(publicConfig.theme.primaryColor)}"
    }

    buildTypes {
        release {
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
        debug {
            applicationIdSuffix ".debug"
        }
    }
}
`;

  const colorsXmlContent = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="primary">${escapeXml(publicConfig.theme.primaryColor)}</color>
    <color name="primary_gradient">${escapeXml(publicConfig.theme.primaryGradient || publicConfig.theme.primaryColor)}</color>
    <color name="accent">${escapeXml(publicConfig.theme.accentColor)}</color>
    <color name="background">${escapeXml(publicConfig.theme.backgroundColor)}</color>
    <color name="surface">${escapeXml(publicConfig.theme.surfaceColor)}</color>
    <color name="text">${escapeXml(publicConfig.theme.textColor)}</color>
</resources>`;

  const appDir = path.join(nativeBuildDir, 'app', 'src', 'main');
  const resValuesDir = path.join(appDir, 'res', 'values');
  fs.mkdirSync(resValuesDir, { recursive: true });

  fs.writeFileSync(path.join(appDir, 'AndroidManifest.xml'), androidManifestContent);
  fs.writeFileSync(path.join(nativeBuildDir, 'app', 'build.gradle'), buildGradleContent);
  fs.writeFileSync(path.join(resValuesDir, 'colors.xml'), colorsXmlContent);

  if (fs.existsSync(googleServicesPath)) {
    fs.copyFileSync(googleServicesPath, path.join(nativeBuildDir, 'app', 'google-services.json'));
  }

  if (fs.existsSync(iconPath)) {
    const mipmapDir = path.join(appDir, 'res', 'mipmap-xxxhdpi');
    fs.mkdirSync(mipmapDir, { recursive: true });
    fs.copyFileSync(iconPath, path.join(mipmapDir, 'ic_launcher.png'));
  }

  // Write ONLY client-safe public config into mobile bundle assets
  const runtimeJsonPath = path.join(appDir, 'assets', 'tenant-active.json');
  fs.mkdirSync(path.dirname(runtimeJsonPath), { recursive: true });
  fs.writeFileSync(runtimeJsonPath, JSON.stringify(publicConfig, null, 2));

  console.log(`   ✅ Android package generated in: ${nativeBuildDir}`);

  // 5. Gradle build execution (fail closed unless --skip-gradle explicitly supplied)
  console.log(`\n[4/5] 🔨 Compiling Android APK (${variant} variant)...`);

  let javaAvailable = false;
  try {
    execFileSync('java', ['-version'], { stdio: 'pipe' });
    javaAvailable = true;
  } catch {
    javaAvailable = false;
  }

  const finalApkName = `${publicConfig.id}-v${publicConfig.version}-${variant}.apk`;
  const finalApkPath = path.join(outputApkDir, finalApkName);

  if (skipGradle) {
    console.log('   ℹ️  --skip-gradle flag provided; assembling dry-run manifest without compiling native APK...');
    const buildManifest = {
      tenant: publicConfig.id,
      brandName: publicConfig.brandName,
      packageId: publicConfig.androidPackageId,
      version: publicConfig.version,
      buildNumber: publicConfig.buildNumber,
      builtAt: new Date().toISOString(),
      variant,
      supabaseUrl: publicConfig.supabase.url,
      whatsappNumber: publicConfig.contact.whatsappNumber,
      theme: publicConfig.theme,
      nativeBuildPath: nativeBuildDir,
    };

    fs.writeFileSync(
      path.join(outputApkDir, `${publicConfig.id}-build-info.json`),
      JSON.stringify(buildManifest, null, 2)
    );
  } else {
    const gradlewPath = path.join(nativeBuildDir, 'gradlew');
    if (!javaAvailable || !fs.existsSync(gradlewPath)) {
      console.error(
        '❌ Native Gradle build prerequisites unavailable (requires Java JDK and ./gradlew). Pass --skip-gradle for dry-run manifest generation.'
      );
      process.exit(1);
    }

    const gradleTask = `assemble${variant.charAt(0).toUpperCase()}${variant.slice(1)}`;
    console.log(`   Executing ./gradlew ${gradleTask}...`);
    execFileSync('./gradlew', [gradleTask], {
      cwd: nativeBuildDir,
      stdio: 'inherit',
    });
  }

  console.log('\n[5/5] 🎉 BUILD COMPLETE!');
  console.log('======================================================');
  console.log(`📦 Branded APK Location:`);
  console.log(`   👉 ${finalApkPath}`);
  console.log(`📁 Native Android Project:`);
  console.log(`   👉 ${nativeBuildDir}`);
  console.log('------------------------------------------------------');
  console.log(`📱 Package:  ${publicConfig.androidPackageId}`);
  console.log(`🏷️  Version:  ${publicConfig.version} (Code ${publicConfig.buildNumber})`);
  console.log(`🎨 Brand:    ${publicConfig.brandName}`);
  console.log(`⚡ Supabase: ${publicConfig.supabase.url}`);
  console.log(`💬 WhatsApp: https://wa.me/${publicConfig.contact.whatsappNumber}`);
  console.log('======================================================\n');
}

main().catch((err) => {
  console.error('Fatal error during build:', err);
  process.exit(1);
});
