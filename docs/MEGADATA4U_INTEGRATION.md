# Megadata4u integration guide

Status: VTUGate code and routes have been removed and replaced with the Megadata4u server-side shell. Live purchase calls remain disabled until exact endpoint contracts from your logged-in Megadata4u **Developer's API** dashboard are confirmed.

## Required server-side environment variables
Configure these strictly in **Settings → Secrets** (never in `VITE_*`, browser code, Android assets, or Git):

- `MEGADATA4U_API_KEY` — your Megadata4u API token
- `MEGADATA4U_API_BASE_URL` — defaults to `https://megadata4u.com` (must be HTTPS and restricted to `megadata4u.com` or its subdomains)
- `MEGADATA4U_AUTH_SCHEME` — `Token` (default) or `Bearer`
- `MEGADATA4U_ACCOUNT_ENDPOINT` — optional relative path (e.g. `/api/user/`) for the read-only connection check
- `MEGADATA4U_ENVIRONMENT` — `sandbox` (default) or `live`

## Admin endpoints currently active
- `GET /api/admin/megadata4u/status` (`api_config:manage` required) — reports configuration status without returning the API key.
- `POST /api/admin/megadata4u/test-connection` (`api_config:manage` required) — performs a read-only GET check against `MEGADATA4U_ACCOUNT_ENDPOINT` with a 15-second timeout and no redirects.

## Service contracts to confirm from Developer's API
Before enabling any money-moving purchase route, confirm exact endpoint paths, HTTP methods, request fields, network/plan IDs, and definitive success/pending/failed response fields for:

- Account / wallet balance check
- Data bundles (MTN, Airtel, Glo, 9mobile)
- Airtime top-up
- Cable TV validation & subscription (DStv, GOtv, Startimes)
- Electricity meter validation & token payment
- Result checker / exam PINs
- Bulk SMS
- Recharge card printing
- Transaction status / history / requery

## Protected existing systems
- SmartVerify customer wallet and ledger
- Paystack checkout, webhooks, and Dedicated Virtual Accounts
- Hubbu identity verification integration
