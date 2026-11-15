# 🚀 Coolify Deployment Guide (Self-Hosted Admin Panel)

[Coolify](https://coolify.io/) is an open-source, self-hosted platform-as-a-service (alternative to Vercel / Heroku). This guide covers deploying the Next.js White-Label Admin Panel on a Coolify instance with SSL, persistent caching, and client tenant isolation.

---

### Prerequisites

- A VPS (Ubuntu 22.04 / Debian 12 on Hetzner, DigitalOcean, or AWS EC2).
- Coolify v4 installed (`curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash`).
- A domain or subdomain pointed to your VPS IP (e.g. `admin.haverygold.com`).

---

### Method 1: Git-Based Deployment via Dockerfile (Recommended)

1. **Create New Resource in Coolify**:
   - Open your Coolify Dashboard.
   - Go to **Projects → Production → + New Resource**.
   - Select **Public Repository** or **Private Repository (GitHub / GitLab)**.
   - Enter your repository URL (e.g. `https://github.com/your-org/HG`).

2. **Configure Build Settings**:
   - **Build Pack**: Select `Dockerfile`.
   - **Base Directory**: `/` (repository root).
   - **Dockerfile Path**: `apps/admin/Dockerfile`.
   - **Exposed Port**: `3000`.

3. **Configure Environment Variables**:
   In Coolify's **Environment Variables** tab for the application, add:
   ```ini
   NODE_ENV=production
   APP_TENANT=havery-gold
   NEXT_PUBLIC_SUPABASE_URL=https://your-tenant-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1...
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1...
   NEXT_PUBLIC_WHATSAPP_NUMBER=919876543210
   PORT=3000
   ```

4. **Attach Custom Domain**:
   - Under **General Settings → Domains**, enter:
     `https://admin.haverygold.com`
   - Coolify automatically provisions a Let's Encrypt SSL certificate via Traefik.

5. **Deploy**:
   - Click **Deploy**.
   - View live build logs in the Coolify terminal. Once build completes, your admin panel is live with HTTPS!

---

### Method 2: Deploying Multiple Client Admin Panels on One Server

Because our architecture uses a single codebase with tenant configuration files:

To host an admin panel for **Client A (Havery Gold)** and **Client B (Apex Electricals)** on the same Coolify host:

1. Clone or add the same repository twice in Coolify.
2. For Instance 1:
   - Domain: `https://haverygold-admin.yourdomain.com`
   - Env: `APP_TENANT=havery-gold`
3. For Instance 2:
   - Domain: `https://apexelectricals-admin.yourdomain.com`
   - Env: `APP_TENANT=apex-electricals`

Each instance connects to its respective isolated Supabase database and displays its own branding, colors, and catalog data.

---

### Webhook Auto-Deployment

1. In Coolify, navigate to **Webhooks**.
2. Copy the **Deploy Webhook URL**.
3. In GitHub/GitLab, go to **Settings → Webhooks** and paste the URL.
4. Set event to **Just the push event**. Every `git push` will automatically trigger a rolling update.
