# 💼 Commercial White-Label Setup & Sales Master Guide

> **Confidential Agency Playbook**: Complete guide to monetizing, pitching, deploying, and supporting this multi-tenant white-label e-commerce platform for retail shops, wholesalers, and distributors.

---

## 📑 Table of Contents
1. [Platform Architecture & Value Proposition](#1-platform-architecture--value-proposition)
2. [How to Sell This to Shop Owners (The Winning Pitch)](#2-how-to-sell-this-to-shop-owners-the-winning-pitch)
3. [Pricing & Monetization Models](#3-pricing--monetization-models)
4. [Objection Handling & Closing Techniques](#4-objection-handling--closing-techniques)
5. [Step-by-Step Client Onboarding (Under 30 Minutes)](#5-step-by-step-client-onboarding-under-30-minutes)
6. [Building Branded Android APKs](#6-building-branded-android-apks)
7. [Deploying the Admin Web Portal](#7-deploying-the-admin-web-portal)
8. [Printer Tray Centering & Slip Setup Guide](#8-printer-tray-centering--slip-setup-guide)
9. [Ongoing Client Support & Upsell Opportunities](#9-ongoing-client-support--upsell-opportunities)

---

## 1. Platform Architecture & Value Proposition

This repository contains a **single-engine, multi-tenant B2B/B2C retail commerce platform**:
- **Mobile App (`apps/mobile`)**: React Native / Expo app that generates custom branded Android APKs with client logos, splash screens, and colors.
- **Admin Dashboard (`apps/admin`)**: Next.js web application for inventory management, customer authentication, ledger reporting, and counter printing.
- **Core Engine (`packages/core`)**: Pure business logic, pricing, GST calculation, WhatsApp message generators, and print layout engines.
- **Tenant Isolation (`tenants/<client>`)**: Client configuration files that cleanly isolate store name, WhatsApp sales hotline, theme colors, and assets.

### 🎯 Key Selling Features for Shop Owners:
1. **Zero Order Confusion (WhatsApp Order Format)**:
   - When customers submit carts in the mobile app, the shopkeeper receives a simple, structured WhatsApp message:
     ```text
     #NEW ORDER
     ORDER ID : #0121
     UNQUIE CUSTOMER CODE : HG-CUST-1001
     BILLING TYPE : ESTIMATE
     H-O 12M PLATE - 28 Nos
     H-O 8M PLATE - 29 Nos
     Hi-Fi 6A SPN MCB - 7 Nos
     SENT VIA [SHOP APP NAME]
     ```
   - No prices or taxes in the dispatch text to avoid wholesale negotiation disputes; full details are saved securely in the Admin Portal.
2. **Customer Unique Code System**:
   - Every buyer is assigned an automatic unique code (e.g. `CUST-1001`, `CUST-1002`).
   - Enables personalized credit limits, past order histories, and ledger tracking.
3. **Paper-Saving A6 / A5 Counter Slips (Saves 50%–75% Paper)**:
   - Fits **25+ items on a single A6 page** (105 × 148 mm).
   - **Centered A4 Tray Printing**: Works with ordinary desktop printers without needing expensive thermal printers.
4. **Ledger-Wise Party Reports**:
   - Running debit/credit balances for regular customers.
   - Filter by Tax Invoice vs Estimate.
   - One-click `.xlsx` Excel export for accountants and chartered accountants.
5. **Bulk Catalog Excel Sync**:
   - Shop owners can export their entire catalog to `.xlsx`, update prices in Excel, and re-import. Duplicate products are automatically identified and skipped with clear summary reporting.

---

## 2. How to Sell This to Shop Owners (The Winning Pitch)

### Target Businesses
- **Electrical & Hardware Stores** (Modular switches, wires, distribution boards, pipes)
- **Sanitary & Plumbing Wholesalers**
- **Building Material & Paint Retailers**
- **Textile & Garment Traders**
- **Auto Spare Parts Distributors**
- **FMCG & Provision Wholesalers**

### The 3-Minute In-Person Pitch Script
> *"Namaste [Owner Name], how do your regular contractors and retail customers order from you today? Most shop owners tell me their customers send messy WhatsApp voice notes, handwritten photos on scrap paper, or incomplete product names that cause packing mistakes and payment delays.*
>
> *We have built a dedicated branded mobile ordering app for your shop — with your own logo, store name, and products. Your customers open your app on their phone, add items to cart with exact quantities, and tap 'Send Order'.*
>
> *You receive a clean, structured order list on WhatsApp with customer code and item quantities. Plus, your computer gets an instant Admin Dashboard with party ledgers, Excel price updates, and single-page A6 counter slips that save you 75% on paper costs.*
>
> *You don't need expensive barcode systems or new thermal printers. We set up everything for you in 24 hours."*

---

## 3. Pricing & Monetization Models

You can structure your pricing depending on the client's business size. Here are the two proven models:

### Model A: Setup Fee + Monthly Retainer (Recommended for Recurring Revenue)
| Plan Tier | One-Time Setup Fee | Monthly Support & Hosting | Features Included |
| :--- | :--- | :--- | :--- |
| **Starter Shop** | ₹15,000 (~$180) | ₹1,500 / month (~$20) | Mobile APK + Web Admin + WhatsApp Orders + 200 Products |
| **Wholesale Pro** | ₹25,000 (~$300) | ₹2,500 / month (~$30) | Up to 1,000 Products + Customer Ledgers + A6 Slip Printing |
| **Enterprise / Multi-Branch** | ₹45,000 (~$550) | ₹4,500 / month (~$55) | Custom Domain + Unlimited Products + Priority Support |

### Model B: One-Time White-Label Buyout
- **One-time fee**: ₹40,000 – ₹75,000 per store.
- **Annual AMC (Maintenance & Updates)**: ₹10,000 / year after Year 1.

---

## 4. Objection Handling & Closing Techniques

| Objection | How to Answer |
| :--- | :--- |
| *"My customers are not tech-savvy, they won't use an app."* | *"The app doesn't require passwords or card payments. They just enter their phone number once, browse photos of your products, and tap 'Send to WhatsApp'. It is even simpler than typing a long WhatsApp message."* |
| *"I already have Tally / Vyapar / Busy."* | *"This doesn't replace your accounting software — it feeds clean orders into it! Instead of manually typing messy WhatsApp orders into Tally, you get clean Excel downloads and exact customer account codes."* |
| *"I don't have an expensive thermal bill printer."* | *"You don't need one! Our system prints centered A6 counter slips on your existing regular office printer. You save 75% paper cost immediately."* |

---

## 5. Step-by-Step Client Onboarding (Under 30 Minutes)

### Step 1: Create a New Tenant Config
Run the automated tenant scaffolding script:
```bash
npx tsx scripts/create-tenant.ts --name="deluxe-electricals" --title="Deluxe Electricals"
```
Or duplicate `tenants/_template/` into `tenants/<client-slug>/`:
```bash
cp -r tenants/_template tenants/deluxe-electricals
```

### Step 2: Configure Client Details (`tenant.config.ts`)
Edit `tenants/deluxe-electricals/tenant.config.ts`:
```ts
export const tenantConfig = {
  id: 'deluxe-electricals',
  brandName: 'Deluxe Electricals',
  tagline: 'Wholesale Electrical & Lighting Supply',
  whatsappNumber: '919876543210', // Client's WhatsApp sales hotline
  currencySymbol: '₹',
  theme: {
    primaryColor: '#D97706',      // Brand primary color
    accentColor: '#1E293B',
  },
  androidPackageId: 'com.deluxeelectricals.app',
};
```

### Step 3: Add Client Brand Assets
Drop three image files into `tenants/<client-slug>/assets/`:
1. `icon.png` (1024 × 1024 px PNG - Mobile app icon)
2. `splash.png` (1284 × 2778 px PNG - Loading screen)
3. `logo.svg` or `logo.png` (Vector or transparent PNG logo)

### Step 4: Import Product Catalog
1. Shopkeeper provides their product list (Excel or price sheet).
2. Open Admin Portal at `/products`.
3. Click **"Import Products (Excel)"** and upload their `.xlsx` file.
4. If products are already present, duplicate items are safely ignored and reported.

---

## 6. Building Branded Android APKs

You can generate a standalone release APK for the client without needing a cloud build service:

```bash
# 1. Switch active tenant to the client
npm run build:client -- --tenant=deluxe-electricals

# 2. Build production APK locally via Expo / Gradle
cd apps/mobile
npx expo run:android --variant release
```
The output APK will be generated at:
`dist/apk/<tenant-slug>-v1.0.0-release.apk`

Share this APK directly with the client via WhatsApp or Google Drive. They can share it with all their contractors and customers.

---

## 7. Deploying the Admin Web Portal

### Option A: Coolify / Self-Hosted Docker (Recommended)
1. In your Coolify or Portainer dashboard, select **Docker Compose**.
2. Point repository to your private GitHub repo.
3. Set environment variable `PORT=3000`.
4. Deploy! Total monthly hosting cost: ~$5/month for all 4 clients combined on a VPS (Hetzner / DigitalOcean).

### Option B: Vercel Deployment
1. Connect this GitHub repository to Vercel.
2. Set Root Directory to `apps/admin`.
3. Deploy in 1 click.

---

## 8. Printer Tray Centering & Slip Setup Guide

### How the A6 Centered Print Works
- Standard paper: A4 (`210 × 297 mm`).
- Content area: A6 (`105 × 148 mm`).
- Horizontal Centering: `(210 - 105) / 2 = 52.5 mm`.
- Vertical Centering: `(297 - 148) / 2 = 74.5 mm`.

### Calibration Instructions for the Shopkeeper
1. Place physical A6 paper in the center of the printer tray using the tray slider guides.
2. Open Admin Portal -> Orders -> Click **"Test Tray Alignment"**.
3. In the system print dialog:
   - Select **A4 paper**.
   - Set scale to **"Actual size / 100%"** (never choose "Fit to page").
4. If the border is 1 mm left or right, adjust `Offset X` in settings. The browser remembers the calibration permanently.

---

## 9. Ongoing Client Support & Upsell Opportunities

1. **Seasonal Banner Updates**: Charge ₹1,000 for updating promotional festive banners (Diwali, New Year, Clearance).
2. **Catalog Expansion**: Charge ₹2,500 for photographing and uploading 100 new inventory items.
3. **Multi-Counter Setup**: Connect billing computers at multiple counter desks to the same real-time dashboard.
