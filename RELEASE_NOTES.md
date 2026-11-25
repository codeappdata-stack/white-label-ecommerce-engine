# 🚀 Release Notes — v1.3.0

**Release Tag:** `v1.3.0`  
**Date:** November 25, 2026  
**Tenant Engine:** HG Store / White-Label E-Commerce Platform  

---

## 🌟 Overview

Version **1.3.0** is a production-readiness and security-hardening release preparing the platform for live deployment. It introduces live admin-configurable **A6 & A5 print margins** with inside-margin cut borders, resolves embedded PDF preview/print framing blocks, enforces full server-side authentication, authorization, cryptography, pricing verification, XSS/CSV neutralization, Supabase RLS hardening, CLI/Docker supply-chain protections, and delivers a clean deployment data baseline with zero test orders, test customers, or test uploads.

---

## 📦 Key Features & Enhancements

### 1. 🖨️ Precision A6 / A5 Print Layout & Live Admin Margin Controls
- **A6 Centering Safe Margins**: Calibrated centered A6-on-A4 PDFs (`105 × 148 mm`) and direct A6 slip templates to default `3mm` Top/Bottom and `5mm` Left/Right margins (`5mm / 7mm` for A5) so content never clips on laser/inkjet edges.
- **Admin Live Margin Editor**:
  - Added Top, Bottom, Left, and Right millimeter (`mm`) margin controls directly inside both the **Centered A6-on-A4 PDF Modal** (`PrintEstimateModal`) and the **Slip Print & Paper Size Preview Modal** (`/orders`, supporting separate persisted presets for **A6** and **A5**).
  - Settings persist in browser `localStorage` with 1-click **Reset Margins** controls and dynamic table column resizing so `Description`, `Qty`, and `Amount` columns never overflow across arbitrary margins.
- **Inside-Margin Cut Border**:
  - Updated **Draw cut border** (`showBoxBorder`) to draw strictly inside the configured printable margins with crisp `1.2mm` horizontal / `1.0mm` vertical inner padding and dynamic header centering.
- **Blob PDF Preview & Print Engine**:
  - Switched PDF preview and hidden print iframe playback to managed `blob:` object URLs (`URL.createObjectURL` + cleanup) paired with strict `'self'` framing policies (`X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`, `frame-src 'self' blob: data:`), eliminating Chrome PDF blocking while still blocking third-party framing.

---

### 2. 🔒 Comprehensive Security Hardening
- **Server-Side Authentication, Sessions & Rate Limiting (`apps/admin`)**:
  - Replaced client-only `localStorage` gate checks and mobile `'admin123'` fail-open fallbacks with salted `scrypt` password hashing (`crypto.scryptSync` + `crypto.timingSafeEqual`), HMAC-SHA256 signed `HttpOnly; SameSite=Lax` web cookies, and Bearer tokens for mobile clients.
  - Password changes and resets increment password versions (`pv`), immediately revoking all active admin/customer sessions.
  - Added sliding-window IP/account rate limiting on `/api/auth`, `/api/auth/reset`, `/api/customers`, and `/api/customers/login`.
  - Removed hardcoded `'admin123'` and `'HG-RESET-2026'` runtime fallbacks; HTTP password recovery fails closed (`503`) unless `ADMIN_RECOVERY_KEY` (≥ 8 chars) is explicitly configured.
  - Updated CLI [scripts/reset-admin-password.ts](scripts/reset-admin-password.ts) to require an explicit ≥ 8-character password and write salted `scrypt$` hashes atomically.
- **Strict API Authorization, Customer Isolation & Server-Side Pricing**:
  - Required admin authentication on all catalog mutations (`/api/products`, `/api/categories`, `/api/brands`, `/api/banners`), bulk Excel/CSV import & export (`/api/products/bulk`), uploads (`/api/upload`), settings updates (`/api/settings`), customer management (`/api/customers` `GET/PATCH/DELETE`), and order status updates (`PATCH /api/orders`).
  - Stripped `adminPassword` from public `GET /api/settings` and stripped password hashes from all customer DTOs and WhatsApp approval messages.
  - Rejected duplicate phone registration collisions with HTTP `409` instead of overwriting existing accounts; switched customer onboarding to 10-character CSPRNG passwords.
  - Added `/api/customers/me` for token-scoped self-profile sync and scoped customer `GET /api/orders` strictly to the authenticated buyer's own phone/customerCode.
  - Enforced server-side catalog pricing (`listPrice`, catalog `discountPct` / `withoutBillDiscountPct`, `gstRate`), positive bounded quantities, `status: 'pending'` on order creation, and `orderNumber` collision ownership checks in `addOrder`.
- **Origin CORS, Atomic Storage & Crash Resilience**:
  - Replaced wildcard `Access-Control-Allow-Origin: *` across API routes with origin-allowlisted `corsHeadersFor` (`ALLOWED_ORIGINS` / same-host requests).
  - Upgraded `saveStore` to atomic temp-file + rename writes (`writeFileAtomic`) and fail-closed `getStore` JSON error handling (`503`), eliminating silent fallback resets to default credentials and runtime writes to `tenant.config.ts`.
- **XSS, Upload, File-Serving & Spreadsheet Formula Defense**:
  - Added `escapeHtml` across `buildOrderSlipHtml` in `@hg/core`, sandboxed admin order slip preview (`sandbox="allow-same-origin"`) and hidden print frames (eliminating `document.write`), and added `noopener,noreferrer` to external links.
  - Restricted `/api/upload` to authenticated admins, 5 MB limit, and JPEG/PNG/WebP **magic-byte verification** (blocking SVG/HTML uploads) with UUID filenames; hardened `/uploads/[filename]` with async file streaming, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Content-Security-Policy: sandbox; default-src 'none'`.
  - Added `sanitizeSpreadsheetCell` formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`) and 10 MB / 5,000-row / `cellFormula: false` bounds to bulk imports/exports and ledger exports.
- **Mobile Client & Database / Supply-Chain Hardening**:
  - Separated `PublicTenantConfig` / `PublicTenantConfigSchema` from server-only `serviceRoleKey` and Firebase secrets; made `getAdminSupabase()` strictly server-only & fail-closed.
  - Enforced HTTPS for custom server URLs and non-dev API resolution in `apps/mobile`, moved customer sessions away from plaintext password storage, and cleaned up temporary shared PDFs in `cacheDirectory`.
  - Tightened Supabase RLS migrations ([001_initial_schema.sql](packages/database/migrations/001_initial_schema.sql), [002_storage_setup.sql](packages/database/migrations/002_storage_setup.sql)) to drop anonymous `orders` `SELECT USING (true)`, restrict admin rules to `app_metadata ->> 'role' = 'admin'`, and disallow `image/svg+xml`.
  - Hardened [scripts/build-client.ts](scripts/build-client.ts), [scripts/seed.ts](scripts/seed.ts), [scripts/verify-tenant.ts](scripts/verify-tenant.ts), [scripts/create-tenant.ts](scripts/create-tenant.ts), [apps/mobile/app.config.ts](apps/mobile/app.config.ts), [apps/admin/Dockerfile](apps/admin/Dockerfile), and root `.dockerignore` against path traversal, command/XML/Groovy/SQL injection, secret bundling into APK assets, masked workspace build errors (`|| true`), and non-writable container data/upload paths.

---

### 3. 🧹 Clean Deployment Data Baseline
- Cleared all development/test orders (`orders: []`) and demo customers (`customers: []`) from [apps/admin/data/store.json](apps/admin/data/store.json) while retaining the **67 verified catalog products**, 3 categories, and 3 brands.
- Removed all temporary test upload files from `apps/admin/public/uploads/` (retaining `.gitkeep` only) and cleared dangling `/uploads/` image links from store metadata.
- Updated `getStore()` initial fallback in [apps/admin/src/lib/store.ts](apps/admin/src/lib/store.ts) so fresh deployments start with empty `orders: []` and `customers: []` instead of seeding demo orders or demo customers.

---

### Previous Releases Summary
- **v1.2.0** *(Nov 24, 2026)*: Brand Management (`/brands`), Brand & Series Alias formatting in PDF print slips, Excel/CSV `Brand Alias` and `Series Alias` bulk import/export columns, and core alias dictionaries.
- **v1.1.0** *(Nov 24, 2026)*: Universal responsive mobile engine with safe-area insets, 4-tier catalog drilldown (`Category -> Brand -> Series -> Product`), Series bulk Excel parsing, Category CRUD & phantom-category cleanup, zero password hint UI, and dual-billing GST/Estimate PDF slips.
