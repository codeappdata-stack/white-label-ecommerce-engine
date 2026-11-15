# ⏱️ Client Onboarding Guide (Under 30 Minutes)

This operational guide walks through provisioning a brand-new white-label e-commerce tenant from scratch with isolated Supabase data, branded Android APK, and admin panel access in **under 30 minutes**.

---

### Time Budget Overview

| Step | Action | Allocated Time |
| :--- | :--- | :--- |
| **Step 1** | Run `npm run tenant:create` CLI scaffolding | **2 mins** |
| **Step 2** | Create Client Supabase Project (Cloud Free Tier) | **5 mins** |
| **Step 3** | Run Migrations & 38-Product Seed Pipeline | **3 mins** |
| **Step 4** | Configure Brand Assets (Icon, Splash, Colors) | **5 mins** |
| **Step 5** | Generate Branded APK (`npm run build:client`) | **5 mins** |
| **Step 6** | Verify WhatsApp Ordering Bridge & Handoff | **3 mins** |
| **Total** | **End-to-End Onboarding Complete** | **~23 mins** |

---

### Step 1: Initialize New Tenant Directory (2 Mins)

Run the automated tenant scaffolding generator:

```bash
npm run tenant:create -- \
  --name="Apex Electricals" \
  --primary="#0284c7" \
  --whatsapp="919876500000" \
  --package="com.apexelectricals.app"
```

This creates a dedicated client directory:
```text
tenants/apex-electricals/
├── tenant.config.ts         # Strictly typed brand settings
├── assets/
│   ├── icon.png             # 1024x1024 app launcher icon
│   ├── splash.png           # 1284x2778 mobile splash screen
│   └── google-services.json # FCM configuration
└── .env.local               # Private keys
```

---

### Step 2: Create Client Supabase Project (5 Mins)

Each client gets their **own isolated Supabase database** on the free tier:

1. Log in to [database.new](https://database.new) (Supabase Console).
2. Click **New Project**:
   - **Name**: `Apex Electricals Store`
   - **Database Password**: Generate a secure password.
   - **Region**: Choose closest to client (e.g. `ap-south-1` Mumbai).
3. Once provisioned (~2 mins), navigate to **Project Settings → API**:
   - Copy **Project URL** (e.g. `https://xyzabcdef.supabase.co`)
   - Copy **anon public API Key**
   - Copy **service_role secret API Key**
4. Paste these into `tenants/apex-electricals/.env.local`:
   ```bash
   APP_TENANT=apex-electricals
   NEXT_PUBLIC_SUPABASE_URL=https://xyzabcdef.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...
   NEXT_PUBLIC_WHATSAPP_NUMBER=919876500000
   ```

---

### Step 3: Run Migrations & 38-Item Catalog Seed (3 Mins)

Run the SQL migration in Supabase SQL Editor:
1. Open `packages/database/migrations/001_initial_schema.sql` and `002_storage_setup.sql`.
2. Paste into the Supabase **SQL Editor** and click **Run**.

Next, seed the 38 catalog products with pricing:
```bash
npm run seed -- --tenant=apex-electricals
```

> **Alternative**: If running offline, copy the generated `tenants/apex-electricals/seed-data.sql` and run it directly in Supabase SQL Editor.

---

### Step 4: Add Visual Assets & Branding (5 Mins)

1. Drop the client's official assets into `tenants/apex-electricals/assets/`:
   - `icon.png`: 1024×1024 PNG (no transparency on Android adaptive icon)
   - `splash.png`: 1284×2778 PNG
   - `logo.svg` or `logo.png`
2. Open `tenants/apex-electricals/tenant.config.ts` to adjust:
   - `brandName`: Client's display name
   - `theme.primaryColor`: Primary brand hex code
   - `contact.whatsappNumber`: Designated sales phone number (digits only, no `+`)
   - `store.defaultGstRate`: 18% (or custom)

---

### Step 5: Generate Branded Android APK (5 Mins)

Run the local build script:
```bash
npm run build:client -- --tenant=apex-electricals
```

The pipeline automatically:
- Validates the tenant configuration schema with Zod.
- Generates native Android project (`AndroidManifest.xml`, `colors.xml`, `build.gradle`).
- Copies client launcher icons and splash screens.
- Injects tenant keys and compiles the APK to:
  `dist/apk/apex-electricals-v1.0.0-release.apk`

---

### Step 6: Test & Deliver (3 Mins)

1. Transfer the `.apk` file to an Android device or test via emulator.
2. Verify:
   - App launches with client's splash screen and brand name.
   - 38 catalog items load under the 6 categories.
   - Adjust discount % and observe real-time 18% GST calculation.
   - Click **Order via WhatsApp**: confirm that WhatsApp opens with the formatted order text addressed to the client's WhatsApp number.
3. Hand off the APK and Admin Panel URL to the client.

**Onboarding Complete in < 25 Minutes!**
