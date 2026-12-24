# SmartVerify — API Integration Guide

All identity verification calls route through **one centralized backend module**:

```
src/server/verificationAdapter.ts
```

API keys and base URLs are **never** included in frontend JavaScript, browser storage, or the Android APK.

## 1. Environment Variables (Backend Only)

Configure these in your server environment / Secrets panel (never prefix with `VITE_`):

```env
API_PROVIDER_NAME="Your Provider Name"
API_BASE_URL="https://api.your-provider.example"
API_SECRET_KEY="YOUR_SECRET_API_KEY"
API_ENVIRONMENT="mock"   # Change to "sandbox" or "live" after wiring docs
API_TIMEOUT_MS="15000"
```

Administrators can also store encrypted credentials directly under **Admin Console → API Management** (encrypted with AES-256-GCM; full key is never returned again after saving).

## 2. Current Testing Behavior

Until your provider's official endpoint documentation is wired into `runConfiguredProviderAdapter()` inside `src/server/verificationAdapter.ts`:

- `API_ENVIRONMENT=mock` executes the isolated mock testing adapter and clearly labels every response and receipt as **Mock Testing Mode (Not Live)**.
- Numbers ending in `9999` deterministically simulate a failed lookup and automatic wallet refund.
- Numbers ending in `8888` deterministically simulate a network timeout and `needs_reconciliation` status check flow.
- Setting `sandbox` or `live` without adding the provider's exact endpoint mapping safely refuses to invent fake live success responses.

## 3. Wiring Your Real Provider Documentation (e.g. Hubbu)

You can configure your single provider API key directly inside **Admin Console → API Management** without editing code:

1. Enter your provider's HTTPS **API Base URL** (from your logged-in provider developer dashboard).
2. Paste your **API Secret Key** (stored write-only with AES-256-GCM encryption; never exposed to browsers or the APK).
3. Select the **Authentication Header Format** required by your provider:
   - `Authorization: Bearer <key>`
   - `X-API-KEY: <key>`
   - `api-key: <key>`
   - Custom header name
4. Under **Per-Operation Endpoint Mapping**, enter the exact HTTP method and relative path for each operation from your provider docs:
   - `nin.verify`, `nin.info_match`
   - `bvn.verify`, `bvn.info_match`
   - `cac.verify`
   - `nin.modification`, `bvn.modification`
5. Save and click **Run Health Check**, then switch environment from `mock` to `sandbox` or `live` once tested. Unmapped operations safely refuse to run in live/sandbox mode instead of guessing paths.

For custom response shapes or transaction-status reconciliation endpoints, customize `extractSafeProviderFields()` and `checkProviderTransactionStatus()` in `src/server/verificationAdapter.ts`. Always keep `writeApiRequestLog()` and `redactValue()` active so 11-digit NIN/BVN strings and tokens are scrubbed from logs.

## 3b. Your Platform's Own Developer REST API (`/api/v1`)

Authenticated customers can create and revoke `nt_live_...` API keys under **Customer Portal → Developer API**. Keys are stored as SHA-256 hashes only and support:

- `GET /api/v1/services` — list enabled services and NGN pricing
- `GET /api/v1/wallet/balance` — check authenticated wallet balance
- `POST /api/v1/verify` — execute an idempotent verification check (`serviceCode`, `fields`, `consentAccepted`, `idempotencyKey`)
- `GET /api/v1/verifications/:reference` — fetch receipt status and masked results

## 4. Paystack Payment Setup (Wallet Funding)

Paystack is the sole payment gateway for this platform. Enter your Paystack Secret Key (`sk_test_...` or `sk_live_...`) directly under **Admin Console → API Management → Paystack Wallet Payments**, or set `PAYSTACK_SECRET_KEY` in server environment variables.

Point your Paystack Dashboard webhook URL to:

```
https://<your-domain>/api/webhooks/payments
```

- Paystack signatures (`x-paystack-signature`) are verified with HMAC-SHA512 over the raw JSON body using your Paystack Secret Key (or optional `PAYSTACK_WEBHOOK_SECRET` override).
- Both webhook settlement and direct **Verify Payment** checks validate `currency === 'NGN'` and exact kobo amount before crediting wallets inside a PostgreSQL `SELECT ... FOR UPDATE` transaction.
