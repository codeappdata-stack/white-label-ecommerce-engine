# ⚡ Vercel Deployment Guide (Admin Panel)

This guide covers deploying the White-Label Admin Panel on [Vercel](https://vercel.com) with global edge distribution and SSL.

---

### Step-by-Step Vercel Deployment

1. **Push Code to GitHub**:
   Ensure your code is pushed to your remote GitHub/GitLab repository.

2. **Import Project in Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new).
   - Select your repository and click **Import**.

3. **Configure Project Settings**:
   - **Framework Preset**: Next.js
   - **Root Directory**: Click *Edit* and select: `apps/admin`
   - **Build Command**: Leave as default (`npm run build`)
   - **Output Directory**: Leave as default (`.next`)
   - **Install Command**: Leave as default or `npm install`

4. **Add Environment Variables**:
   Under **Environment Variables**, configure the tenant keys:
   | Key | Value | Description |
   | :--- | :--- | :--- |
   | `APP_TENANT` | `havery-gold` | Active tenant identifier |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://xyz.supabase.co` | Dedicated Client Supabase URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbG...` | Client public anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbG...` | Client private service key (Server-only) |
   | `NEXT_PUBLIC_WHATSAPP_NUMBER` | `919876543210` | Client WhatsApp sales phone |

5. **Deploy**:
   - Click **Deploy**.
   - Deployment typically completes in under 60 seconds.
   - Your admin panel will be accessible at `https://havery-gold-admin.vercel.app`.

---

### Multi-Tenant Domain Routing (Optional)

To route multiple client subdomains on Vercel:
- Under **Settings → Domains**, add `haverygold.yourdomain.com` and `apexelectricals.yourdomain.com`.
- The Next.js middleware / layout automatically resolves the tenant based on the incoming hostname or `APP_TENANT` environment variable.
