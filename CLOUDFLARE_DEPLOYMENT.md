# Smart Verify on Cloudflare

This configuration serves the Vite-built frontend from Cloudflare Workers Static Assets and forwards /api and /api/* requests to the existing Express backend. It does not move or recreate the PostgreSQL database, authentication, wallet, payment, or provider integrations.

## Required before production deployment

1. Confirm the HTTPS origin of the existing, working Express backend. Do not use the public website URL if that URL already points back to this Cloudflare Worker; that would create a proxy loop.
2. Configure the Worker variable BACKEND_ORIGIN in Cloudflare as that backend's origin only, for example https://backend.example.com (no path, query, credentials, or trailing route).
3. Set the backend's APP_URL to https://smartvarfy.com.ng if this domain is the canonical public site. Keep all existing database credentials, session/encryption secrets, payment secrets, and provider secrets in the backend environment; do not put them in Vite variables or this repository.
4. Build with npm run build, then deploy with npx wrangler deploy after authenticating Wrangler to the correct Cloudflare account.
5. Attach smartvarfy.com.ng to the deployed Worker only after testing its workers.dev URL and confirming that the API health endpoint reaches the existing backend.

## Verification checklist

- GET /api/health returns the existing backend's health response, not a Worker placeholder.
- The homepage and SPA route load successfully.
- Authentication bootstrap, login, logout, and session cookies work.
- Wallet balance and transaction history load.
- Verification requests and payment callbacks reach the existing Express routes.
- Browser network logs contain no unexpected 405 responses.
- Confirm the backend is not reachable only through a URL that redirects back to the Cloudflare custom domain.

This configuration intentionally returns a clear 503 for API requests if BACKEND_ORIGIN is missing. It must not be treated as production-ready until the real backend origin is configured and the checks above pass.
