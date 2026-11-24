# 🏆 White-Label Multi-Tenant E-Commerce Platform (v1.1.0)

A production-grade, single-engine white-label mobile & web e-commerce platform built with **TypeScript**, **React Native / Expo**, **Next.js 15**, and **Supabase**. Designed to spin up fully branded mobile shopping apps (with local APK generation) and web admin dashboards for clients in **under 30 minutes**.

> [!NOTE]
> For the complete list of features, bug fixes, and upgrade notes, see [RELEASE_NOTES.md](file:///Users/dinesh/Desktop/project/HaveryGold/HG/RELEASE_NOTES.md).

---

## 🌟 Key Highlights

- **One Codebase, Config-Driven Multi-Tenancy**: Every client gets a single typed config file (`tenants/<client>/tenant.config.ts`) defining brand name, logo, theme colors, package ID, Supabase & Firebase credentials, and WhatsApp dispatch hotline.
- **One-Command Branded APK Generation**:
  ```bash
  npm run build:client -- --tenant=havery-gold
  ```
  Generates native Android manifests, branded assets, colors, and builds `dist/apk/<tenant>-v1.1.0-release.apk`.
- **Complete Supabase Isolation**: Zero data co-mingling. Each client owns their own dedicated Supabase database on the free tier with Row Level Security (RLS) and signed storage URLs.
- **67 Pre-Loaded Catalog Products**: Complete electrical catalog across 3 categories (`METAL BOX`, `DISTRIBUTION BOX`, `SWITCH & ACCESSORIES`) with 12 distinct Series and real-time 18% GST and custom discount calculations.
- **Universal Mobile Compatibility**: 100% responsive across all Android brands (Samsung, Xiaomi, Oppo, Vivo, OnePlus, Pixel) and screen formats (small 320-360px phones, foldables, tablets).
- **Direct WhatsApp Order Engine**: Customers configure quantities, adjust wholesale discount rates, and transmit formatted orders directly to the client's official WhatsApp sales line.
- **Production Quality**: Strict TypeScript, shimmer loading skeletons, progressive image lazy-loading, error boundaries, and Zod input validation throughout.

---

## 🏗️ Architecture & Folder Structure

```text
HG/
├── .env.example                          # Environment template
├── package.json                          # Monorepo workspaces & CLI orchestrator
├── tsconfig.base.json                    # Base TypeScript compiler settings
│
├── tenants/                              # One dedicated folder per client
│   ├── havery-gold/                      # Havery Gold (Default / Demo Client)
│   │   ├── tenant.config.ts              # Core tenant configuration file
│   │   ├── seed-data.sql                 # Ready-to-run idempotent SQL seed
│   │   └── assets/
│   │       ├── icon.png                  # App icon (1024x1024)
│   │       ├── splash.png                # Mobile splash screen (1284x2778)
│   │       ├── logo.svg                  # Brand vector logo
│   │       └── google-services.json      # Client Firebase FCM credentials
│   │
│   └── _template/                        # Scaffolding template for new onboarding
│       ├── tenant.config.ts
│       └── assets/
│
├── packages/
│   ├── core/                             # Shared business logic and schemas
│   │   ├── src/
│   │   │   ├── types.ts                  # TenantConfig, Product, Order, Pricing
│   │   │   ├── schemas.ts                # Zod validation schemas
│   │   │   ├── math.ts                   # 18% GST calculation, discounts & totals
│   │   │   └── whatsapp.ts               # Formatted WhatsApp message generator
│   │   └── package.json
│   │
│   └── database/                         # Migrations & seed catalog
│       ├── migrations/
│       │   ├── 001_initial_schema.sql    # Categories, Products, Orders, RLS
│       │   └── 002_storage_setup.sql     # Storage buckets & signed upload policies
│       └── src/seeds/
│           └── havery-gold-38-products.ts# Exact 38 Havery Gold catalog items
│
├── apps/
│   ├── mobile/                           # React Native / Expo Shopping App
│   │   ├── app.config.ts                 # Dynamic Expo config reading active tenant
│   │   └── src/
│   │       ├── App.tsx                   # Main shopping screen & header
│   │       ├── components/
│   │       │   ├── Skeletons.tsx         # Shimmer loading placeholders
│   │       │   ├── LazyImage.tsx         # Progressive blur/cached image loader
│   │       │   ├── ProductCard.tsx       # Live discount & 18% GST calculator
│   │       │   ├── CategoryFilters.tsx   # Category filter chips
│   │       │   ├── CartModal.tsx         # WhatsApp checkout & order submission
│   │       │   └── ErrorBoundary.tsx     # Graceful error catch & retry
│   │       ├── services/                 # Supabase client & fallback data
│   │       └── theme/                    # Dynamic theme provider
│   │
│   └── admin/                            # Web Admin Dashboard (Next.js 14)
│       ├── Dockerfile                    # Multi-stage Dockerfile for Coolify
│       └── src/
│           ├── app/
│           │   ├── page.tsx              # Dashboard metrics & catalog overview
│           │   ├── products/page.tsx     # Product CRUD & discount margin editor
│           │   ├── orders/page.tsx       # Orders & WhatsApp dispatch history
│           │   └── api/upload/route.ts   # Secure signed upload URL generator
│           └── components/               # Navbar, Table skeletons, file uploader
│
├── scripts/                              # CLI Automation Tooling
│   ├── build-client.ts                   # Generates branded APK
│   ├── seed.ts                           # Seeds client Supabase project
│   ├── create-tenant.ts                  # Onboards new client in seconds
│   └── verify-tenant.ts                  # Health check & diagnostics
│
└── docs/                                 # Operational Guides
    ├── ONBOARDING.md                     # 30-Minute client onboarding guide
    ├── FIREBASE_SETUP.md                 # Push notifications & FCM guide
    ├── COOLIFY_DEPLOYMENT.md             # Self-hosted Coolify deployment guide
    └── VERCEL_DEPLOYMENT.md              # 1-Click Vercel deployment guide
```

---

## 🛍️ 4-Level Catalog Hierarchy & Navigation

The platform organizes products using a structured 4-level drill-down:
```text
Level 1: Category   ──▶  [Distribution Box, Metal Box, Indo Junction Box, Indo Meter Box, Switch & Accessories]
      │
Level 2: Brand      ──▶  [HG STORE, ANCHOR, LEGRAND, SCHNEIDER, ...]
      │
Level 3: Series     ──▶  [Premium Gold, Royal Gold, Deluxe Gold, Modular Series, ...]
      │
Level 4: Product    ──▶  [Individual SKUs with real-time pricing, packing, discounts, & GST]
```
- **Mobile Customer Catalog**: Interactive cascading chips allow seamless switching between categories, brands, and sub-series without blank states.
- **Admin Management & Bulk Import**: Full CRUD support with brand/series filtering and bulk Excel/CSV import/export supporting the `Series` column.

---

## 🔑 Admin Password Recovery & Reset

If the administrator forgets their portal or mobile passcode, two instant recovery options are built-in:

### Method 1: Self-Service via Web / Mobile UI
1. Click **"Forgot Passcode / Need to Reset?"** on the Admin login screen (Web) or in the Mobile Admin panel.
2. Enter the **Master Recovery Key**: `HG-RESET-2026` *(configurable in `.env` via `ADMIN_RECOVERY_KEY`)*.
3. Type the new desired passcode (e.g. `admin123`) and confirm. The password updates immediately in the live store.

### Method 2: Terminal CLI Reset
Run the root CLI command from your server or development environment:
```bash
# Reset to default 'admin123'
npm run reset:password

# Or specify a custom password:
npm run reset:password mySecurePass2026
```

---

## 🖨️ A4/A6 Estimate & Tax Invoice PDF Engine

Built-in high-density invoice generation engineered specifically for laser and thermal printers:
- **Paper**: A4 (210 x 297 mm) with print content centered exactly over physical A6 (105 x 148 mm) slips.
- **Dual Document Modes**:
  - **Estimate**: Clean quotation format without GST/HSN clutter.
  - **Tax Invoice**: Official billing with GSTIN, HSN codes, and CGST/SGST/IGST breakdown.
- **High Density Layout**: Compact row calculation accommodates 22–28 line items per page.
- **Multi-page Continuation**: Dynamic "Copy 1 of N", continuous serial numbers, and footer summaries on the final sheet.

---

## 📱 Cross-Device Android & iOS Layout Engine

Optimized for 100% compatibility across all Android screen sizes and densities (entry-level 360px phones to large 10" POS tablets):
- **Dynamic Responsive Grid**: Automatic column scaling based on screen width.
- **Safe Area Insets**: Edge-to-edge support with safe padding for punch-hole cameras, water-drop notches, and gesture navigation bars.
- **Accessibility Font Clamping**: `maxFontSizeMultiplier` prevents text overflow or truncation when system accessibility zoom is enabled.

---

## ⚡ Quickstart

### 1. Install Dependencies
```bash
npm install
```

### 2. Verify Client Configuration
```bash
npm run tenant:verify -- --tenant=havery-gold
```

### 3. Seed Supabase Database (38 Havery Gold Items)
```bash
npm run seed -- --tenant=havery-gold
```
*Note: If testing without a live Supabase database, this automatically produces `tenants/havery-gold/seed-data.sql` ready to paste into any Supabase SQL editor.*

### 4. Build Branded Android APK
```bash
npm run build:client -- --tenant=havery-gold
```
*Output: `dist/apk/havery-gold-v1.0.0-release.apk`*

### 5. Launch Admin Panel (Web)
```bash
npm run dev:admin
```
Open [http://localhost:3000](http://localhost:3000) to view the catalog management, discount editor, and order tracker.

### 6. Launch Mobile Shopping App
```bash
npm run dev:mobile
```

---

## 📦 Verified Catalog: 38 Havery Gold Products

| Category | Count | Sample Items | Price Range |
| :--- | :---: | :--- | :--- |
| **Premium Gold** | 7 | 4 Way, 6 Way, 8 Way, 10 Way, 12 Way, 16 Way, 18 Way | ₹755.00 – ₹2,250.00 |
| **Deluxe Gold** | 6 | 4 Way, 6 Way, 8 Way, 10 Way, 12 Way, 16 Way | ₹755.00 – ₹1,380.00 |
| **Royal Gold** | 6 | 4 Way, 6 Way, 8 Way, 10 Way, 12 Way, 16 Way | ₹1,250.00 – ₹2,500.00 |
| **Premium Single Door** | 7 | 2 Pole, 4 Pole, 4 Pole (7"/10"/15"), 6 Pole, 8 Pole | ₹225.00 – ₹850.00 |
| **TPN Double Door** | 4 | 4 Way, 6 Way, 8 Way, 12 Way TPN DD | ₹3,000.00 – ₹9,500.00 |
| **Metal Box** | 8 | 2MM, 3MM, 4MM, 6MM, 8MM, 12MM, 16MM, 18MM S BOX | ₹79.00 – ₹345.00 |
| **Total** | **38** | **Full Distribution Board & Enclosure Lineup** | **₹79.00 – ₹9,500.00** |

---

## 🛡️ Security, Performance & Architecture Features

### 1. Database Row Level Security (RLS)
- Public anonymous users can read active categories and products (`is_active = true`).
- Anonymous users can submit orders with validated customer details and positive totals.
- All modifications (`INSERT`, `UPDATE`, `DELETE`) on products and categories require authenticated admin credentials or service role keys.

### 2. Secure Signed Storage Upload URLs
- Product images are uploaded via signed one-time upload URLs generated by `/api/upload`.
- Files are validated server-side for permitted MIME types (`image/jpeg`, `image/png`, `image/webp`) and size limits (max 5MB).

### 3. Image Lazy-Loading Strategy (`LazyImage.tsx`)
- Displays category glyph glyphs (e.g. ▣, ▤, ▧) immediately as instant zero-layout-shift placeholders.
- Asynchronously loads remote images with memory and disk caching (`cachePolicy="memory-disk"`).
- Smooth 300ms crossfade transition once bytes decode.

### 4. Shimmer Loading Skeletons (`Skeletons.tsx`)
- Animated pulse skeletons for category chips, 2-column product cards, and admin tables eliminate visual jitter while queries resolve.

### 5. Error Boundaries (`ErrorBoundary.tsx`)
- Traps unhandled render exceptions gracefully and provides a branded retry button without crashing the mobile app or browser.

---

## 🚀 Onboarding a New Client in < 30 Minutes

1. **Scaffold Tenant**:
   ```bash
   npm run tenant:create -- --name="VoltMaster" --primary="#0284c7" --whatsapp="919876543210"
   ```
2. **Provision Supabase**: Create a new free-tier project at [database.new](https://database.new) and add keys to `tenants/voltmaster/.env.local`.
3. **Seed Catalog**:
   ```bash
   npm run seed -- --tenant=voltmaster
   ```
4. **Build APK**:
   ```bash
   npm run build:client -- --tenant=voltmaster
   ```
5. **Detailed Guide**: Follow [docs/ONBOARDING.md](docs/ONBOARDING.md) for step-by-step instructions.

---

## 🚢 Deployment Options

- **Admin Panel on Coolify**: See [docs/COOLIFY_DEPLOYMENT.md](docs/COOLIFY_DEPLOYMENT.md) for Dockerfile & self-hosted deployment.
- **Admin Panel on Vercel**: See [docs/VERCEL_DEPLOYMENT.md](docs/VERCEL_DEPLOYMENT.md) for 1-click cloud deployment.
- **Push Notifications**: See [docs/FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md) for Firebase Cloud Messaging setup.
