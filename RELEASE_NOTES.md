# 🚀 Release Notes — v1.1.0

**Release Tag:** `v1.1.0`  
**Date:** November 24, 2026  
**Tenant Engine:** HG Store / White-Label E-Commerce Platform  

---

## 🌟 Overview

Version **1.1.0** is a comprehensive milestone release delivering universal cross-device mobile compatibility, complete 4-tier catalog hierarchy drilldowns, full Excel/CSV bulk import with Series parsing, security hardening with zero password disclosures, and production-grade PDF estimate generation.

---

## 📦 Key Highlights & Changes

### 1. 🛍️ 4-Tier Catalog Hierarchy (Category ➔ Brand ➔ Series ➔ Product)
- **Cascading Filter Chips**:
  - **Level 1**: Category (`METAL BOX`, `DISTRIBUTION BOX`, `SWITCH & ACCESSORIES`)
  - **Level 2**: Brand (`HAVERY GOLD`, `ANCHOR`, `HIFI`, `CONA`, etc.)
  - **Level 3**: Series (`1.0 MM Standard`, `1.2 MM Heavy`, `Premium Gold`, `Royal Gold`, `Deluxe Gold`, `Anchor Standard`, `Modular Switches`, `Modular MCB`, etc.)
  - **Level 4**: Individual product SKUs with live discount % and pricing
- **Cascading Logic**:
  - Selecting a category dynamically calculates available brands.
  - Selecting a brand dynamically filters available series.
  - Reset filters and Android hardware back navigation restore the view hierarchically.

### 2. 📱 Universal Cross-Device Android & iOS Responsive Engine
- **Hardware Safe-Area Insets (`useSafeAreaInsets`)**:
  - Full edge-to-edge support across all Android skins (Samsung One UI, Xiaomi HyperOS, Oppo/Realme ColorOS, Vivo OriginOS, OnePlus OxygenOS, Google Pixel) and iOS.
  - Dynamically calculates padding for **center & corner camera hole-punches**, waterdrop notches, Dynamic Islands, and **Android software navigation bars** (both 3-button bar and gesture pill).
  - Modal bottom sheets (`CartModal`, `WishlistModal`) automatically elevate action buttons above the gesture bar to eliminate tap interference.
- **Adaptive Screen Sizing**:
  - **Compact Phones (320px – 360px)**: Header dynamically adjusts logo size, typography, and switches Wholesale Customer button to an icon badge (`👤`) to prevent cramped layouts.
  - **Standard Devices (375px – 412px)**: Optimal 2-column card spacing.
  - **Phablets & Foldables (600px – 899px)**: 3-column catalog grid.
  - **Tablets & Large Displays (≥ 900px)**: 4-column catalog grid with centered modal containers (`maxWidth: 640px`).
- **Accessibility Font Clamping**:
  - Applied `maxFontSizeMultiplier` across buttons, badge pills, and cards so Android system-level display zoom or large font accessibility settings never distort or clip UI containers.
- **Native Android Hardware Back Button**:
  - Integrated `BackHandler` listener: Pressing Back while browsing products returns the customer to the Category Catalog first; pressing Back with an active search query clears the input before exiting.
- **Scrollable Authentication Barriers**:
  - Wrapped admin passcode and recovery key entry in a scrollable view with `flexGrow: 1` and `keyboardShouldPersistTaps="handled"`, preventing on-screen keyboards on compact 5" devices from obscuring submit buttons.

### 3. 📊 Excel & CSV Bulk Catalog Import / Export Engine
- **Series Column Parsing**:
  - Added full support for `Series`, `Series Name`, `series`, and `series_name` columns in `.xlsx`, `.xls`, and `.csv` files.
  - Parsed records automatically preserve and update Series in the catalog database.
- **Interactive Pre-Import Preview Table**:
  - Bulk import modal in Web Admin now includes a dedicated **`Series`** column with visual badge styling (`✨ {p.series}`), allowing administrators to review Series values before committing the import.
- **Online Copy-Paste Parser**:
  - Updated clipboard parser to accept both standard 13-column template format (with Series) and legacy 12-column format.
- **Intelligent Update Mode (`bulkSaveProducts`)**:
  - When updating prices via Excel, existing Series assignments are safely preserved unless explicitly overridden.

### 4. 📁 Category Management Dashboard & Modal Enhancements
- **Web Admin Category Manager (`/categories`)**:
  - Full CRUD dashboard with "+ Create Category" modal, automatic URL-safe slug generation, 14 icon glyphs, photo preview, and sort ordering.
  - Displays product count badges linking directly to filtered product views.
- **Mobile Admin Category FAB**:
  - Floating Action Button (`➕ New Category`) in the Categories tab with high-contrast accessibility styling (`#16a34a`).
- **Phantom Category Cleanup**:
  - Updated deletion logic in `store.ts` so deleting a category cleanly unlinks assigned products, preventing deleted categories from persisting in filters.

### 5. 🔒 Security Hardening & Password Disclosure Removal
- **Zero Password Hints**:
  - Completely removed all default password format disclosures, pattern reminders (`First 4 letters + First 4 mobile digits`), and hint cards across:
    - Customer Login and Registration screens
    - Customer Profile Modal
    - Admin Passcode Entry and Auth Gate
    - Admin Customer Table and WhatsApp approval messages
- **Admin Password Recovery**:
  - Master Recovery Key reset mechanism (`HG-RESET-2026`) available directly in Web and Mobile modals.
  - Dedicated server CLI script: `npm run reset:password [newPassword]`.

### 6. 🧾 Dual Billing Calculations & PDF Engine
- **Dual Billing Switch**:
  - **With GST Bill**: Tax-Inclusive pricing (Base Price + 18% GST = Final Rate).
  - **Without Bill**: Direct wholesale commercial estimate without tax.
- **Cart & PDF Recalculations**:
  - Cart quantity adjustments and custom wholesale discount percentages immediately recalculate line items and grand totals without rounding discrepancies.
- **Slip PDF Engine**:
  - Direct 1-tap WhatsApp sharing and A5/A6 laser/thermal print layouts with dynamic page numbering.

---

## 🗄️ Production Catalog Verification (67 Products)

| Category | Brand | Series | Item Count |
| :--- | :--- | :--- | :---: |
| **METAL BOX** | HAVERY GOLD | 1.0 MM Standard | 9 |
| **METAL BOX** | HAVERY GOLD | 1.2 MM Heavy | 6 |
| **METAL BOX** | ANCHOR | Anchor Standard | 8 |
| **DISTRIBUTION BOX** | HAVERY GOLD | Premium Gold | 7 |
| **DISTRIBUTION BOX** | HAVERY GOLD | Royal Gold | 6 |
| **DISTRIBUTION BOX** | HAVERY GOLD | Deluxe Gold | 6 |
| **SWITCH & ACCESSORIES** | HIFI / HAVERY GOLD | Modular Switches | 16 |
| **SWITCH & ACCESSORIES** | HIFI | Modular MCB | 2 |
| **SWITCH & ACCESSORIES** | HIFI | Flatino Series | 1 |
| **SWITCH & ACCESSORIES** | HIFI | Hi-Class Series | 1 |
| **SWITCH & ACCESSORIES** | HIFI | Modular Accessories | 3 |
| **SWITCH & ACCESSORIES** | HIFI | Fan Regulators | 2 |
| **Total** | | | **67** |

---

## 🛠️ Verification & Build Status

- **Monorepo Version**: `1.1.0` (Root, `@hg/admin`, `@hg/mobile`, `@hg/core`, `@hg/database`)
- **TypeScript**: `cd apps/mobile && npx tsc --noEmit` ➔ **0 errors**
- **Admin Production Build**: `npm run build:admin` ➔ **All 21 static and dynamic routes compiled successfully**
- **Expo Bundler**: Active on `exp://192.168.1.7:8081`
- **Admin Server**: Active on `http://localhost:3000` / `http://192.168.1.7:3000`
