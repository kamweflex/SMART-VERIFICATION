# Hosting SmartVarfy on Cloudflare (`https://smartvarfy.com.ng`)

SmartVarfy is a **full-stack app**:
- **Frontend:** React + Vite SPA (`dist/`) with PWA service worker (`sw.js`)
- **Backend:** Express Node.js API (`server.ts`) + PostgreSQL (`pg`) + Paystack webhooks + Hubbu & Megadata4u integrations

Because Cloudflare Pages / Workers Static Assets only serve static frontend files, choose one of the two deployment options below.

---

## Option A (Recommended): Cloudflare Proxy / Tunnel in Front of Node.js Server

Everything stays on a single domain (`https://smartvarfy.com.ng`) with zero cross-origin cookie issues.

1. Deploy `server.ts` + PostgreSQL on a Node.js host (Railway, Render, Fly.io, Cloud Run, or a Linux VPS) with:
   - Build command: `npm run build`
   - Start command: `NODE_ENV=production npm start`
   - Required env vars (see `.env.example`):
     - `APP_URL=https://smartvarfy.com.ng`
     - `ALLOWED_ORIGINS=https://smartvarfy.com.ng,https://www.smartvarfy.com.ng`
     - `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`
     - `SQL_SSL=true` (required by Neon, Supabase, Railway, Render, RDS; leave `false` for local/private Postgres without TLS)
     - `SESSION_SECRET` (32+ random characters)
     - `ENCRYPTION_KEY` (32+ random characters — keep permanent so saved API keys stay decryptable across restarts)
     - `API_BASE_URL`, `API_SECRET_KEY`, `API_ENVIRONMENT=live` (Hubbu)
     - `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET` (Paystack)
     - `MEGADATA4U_API_TOKEN` (if VTU is enabled)
     - `RESEND_API_KEY` or `SMTP_*` (email delivery)
2. In **Cloudflare Dashboard → DNS**:
   - Point `smartvarfy.com.ng` (and `www`) to your server host (or attach a **Cloudflare Tunnel** via `cloudflared` forwarding `https://smartvarfy.com.ng` → `http://127.0.0.1:3000`).
   - Enable the orange cloud (**Proxied**).
3. In **Cloudflare Dashboard → SSL/TLS**:
   - Set Encryption Mode to **Full (strict)**.
   - Enable **Always Use HTTPS** under Edge Certificates.
4. Set your **Paystack Webhook URL** to:
   - `https://smartvarfy.com.ng/api/webhooks/payments`

---

## Option B: Split Hosting (Cloudflare Pages / Static Assets + Separate API Subdomain)

Serve the frontend from Cloudflare's edge and run the Node.js API at `https://api.smartvarfy.com.ng`.

### 1. Deploy the Backend (`https://api.smartvarfy.com.ng`)
Deploy `server.ts` + PostgreSQL as in Option A, setting:
- `APP_URL=https://smartvarfy.com.ng`
- `ALLOWED_ORIGINS=https://smartvarfy.com.ng,https://www.smartvarfy.com.ng`
- `SQL_SSL=true` (for managed cloud Postgres)
- Paystack Webhook URL: `https://api.smartvarfy.com.ng/api/webhooks/payments`

### 2. Deploy the Frontend to Cloudflare (`https://smartvarfy.com.ng`)

**Using Cloudflare Pages (Git Integration):**
- Build command: `npm run build`
- Build output directory: `dist`
- Environment variable (build-time):
  - `VITE_API_BASE_URL=https://api.smartvarfy.com.ng`
- Custom domain: `smartvarfy.com.ng` (and optionally `www.smartvarfy.com.ng` redirecting to apex)

**Or using Wrangler CLI (Workers Static Assets):**
```bash
VITE_API_BASE_URL=https://api.smartvarfy.com.ng npm run build
npx wrangler deploy
```
Then attach `smartvarfy.com.ng` under **Cloudflare Dashboard → Workers & Pages → smartvarfy → Settings → Domains & Routes**.

---

## Security & Caching Files Included

- `wrangler.jsonc` — Cloudflare Workers Static Assets config serving `./dist` with SPA fallback.
- `public/_headers` — HSTS, `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`, `nosniff`, strict referrer policy, and cache headers (`no-cache` for `index.html`, `sw.js`, and `manifest.webmanifest`; 1-year immutable caching for hashed JS/CSS/fonts).
- `public/_redirects` — SPA route fallback (`/* /index.html 200`).
- `public/robots.txt` & `public/sitemap.xml` — Configured for `https://smartvarfy.com.ng`.

## Post-Deploy Verification Checklist

1. `curl -i https://smartvarfy.com.ng/api/health` (or `https://api.smartvarfy.com.ng/api/health` in Option B) returns HTTP `200` with `{"ok":true,"ready":true}`.
2. Sign in, fund/verify a test wallet deposit, and confirm Paystack webhook delivery succeeds.
3. Open DevTools → Application → Service Workers to verify PWA installability and offline shell.
4. Keep `ENCRYPTION_KEY` and `SESSION_SECRET` backed up safely—never commit `.env` or secret keys to Git.
