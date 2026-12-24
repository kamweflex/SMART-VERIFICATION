# SmartVerify — NIN & BVN Verification Platform

Full-stack Nigerian identity verification platform built with **React, TypeScript, Tailwind CSS, Express, Drizzle ORM, PostgreSQL**, and **Vite PWA** (with Capacitor Android support).

## Architecture

- **Frontend (`src/pages/`, `src/components/`)**: Landing page, Customer Portal, Protected RBAC Admin Console, Printable/Exportable Receipts, and installable PWA.
- **Backend (`server.ts`, `src/server/`)**: Express API running with Vite middleware in dev and static serving in production.
- **Database (`src/db/schema.ts`)**: PostgreSQL schema with 16 relational tables (`roles`, `permissions`, `role_permissions`, `users`, `admins`, `sessions`, `wallets`, `wallet_transactions`, `verification_services`, `verification_requests`, `verification_results`, `payment_transactions`, `notifications`, `api_configurations`, `api_request_logs`, `audit_logs`).
- **Centralized API Integration (`src/server/verificationAdapter.ts`)**: One backend-only module for all NIN, BVN, and future identity services.

## Local & Production Commands

```bash
npm install
npm run build
npm run lint
npm start
```

## Security & NDPC Highlights

- `scrypt` password hashing with per-user salts and `timingSafeEqual` verification.
- AES-256-GCM encryption for stored provider API keys and minimal verification results (30-day retention expiry).
- Raw 11-digit NIN/BVN numbers are masked (`*******4821`), HMAC-hashed for duplicate detection, and scrubbed from all API and audit logs.
- PostgreSQL `FOR UPDATE` row locks and unique `idempotency_key` constraints prevent duplicate wallet debits and double webhook credits.
- First-run **Initial Super Admin Setup** route locks permanently once the first admin account is created (or set `ADMIN_SETUP_PASSWORD` in Secrets).

## Additional Documentation

- See `API_INTEGRATION_GUIDE.md` for wiring your live identity API documentation and payment gateway webhooks.
- See `ANDROID_BUILD_GUIDE.md` for packaging the shared Android application via Capacitor.
