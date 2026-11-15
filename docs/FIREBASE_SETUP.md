# 🔥 Firebase Cloud Messaging (FCM) Setup Guide

This guide details how to configure Firebase Push Notifications for any client tenant.

---

### 1. Create Firebase Project

1. Navigate to the [Firebase Console](https://console.firebase.google.com/).
2. Click **Add Project**:
   - **Project Name**: e.g. `havery-gold-app` (or matching client ID).
   - Google Analytics: Optional (can disable for faster setup).
3. Click **Create Project**.

---

### 2. Register Android Application

1. On the Project Overview page, click the **Android** icon.
2. Enter the Android package details:
   - **Android package name**: Must match `androidPackageId` in `tenant.config.ts` (e.g. `com.haverygold.app`).
   - **App nickname**: `Havery Gold Mobile`.
   - **Debug signing certificate SHA-1**: Optional for push notifications.
3. Click **Register App**.

---

### 3. Download & Place `google-services.json`

1. Download `google-services.json`.
2. Move the file into the client's asset directory:
   ```bash
   cp ~/Downloads/google-services.json tenants/havery-gold/assets/google-services.json
   ```
3. When `npm run build:client -- --tenant=havery-gold` runs, this file is automatically copied to `android/app/google-services.json`.

---

### 4. Service Account Key for Admin Server (Push Notifications)

To allow the Admin Panel or Supabase Database Webhooks to broadcast order updates to customers:

1. In Firebase Console, go to **Project Settings (⚙️) → Service Accounts**.
2. Select **Firebase Admin SDK** (Node.js).
3. Click **Generate new private key** and confirm.
4. Open the downloaded JSON and set the following in your client `.env.local` or host environment:
   ```bash
   FIREBASE_PROJECT_ID="havery-gold-app"
   FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxxxx@havery-gold-app.iam.gserviceaccount.com"
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvg...==\n-----END PRIVATE KEY-----\n"
   ```

---

### 5. Testing Push Notifications

You can test notifications directly from the Firebase Console:
1. Go to **Engage → Messaging** in Firebase Console.
2. Click **Create your first campaign** → **Firebase Notification messages**.
3. Enter title: `Special Havery Gold Wholesale Discount!`.
4. Target: select Android package (`com.haverygold.app`).
5. Send immediately.
