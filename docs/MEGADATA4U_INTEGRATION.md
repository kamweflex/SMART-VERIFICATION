# Megadata4u integration guide

Status: **Live integration for data, airtime, cable TV, and electricity; result-checker PINs are Coming Soon.** Result-checker PIN purchases remain disabled until Megadata4u confirms the official endpoint and response contract. Do not enable customer charging based only on an assumed `/api/epin/` endpoint.

## Server-side environment variables
Configure strictly in **Settings → Secrets** (never in `VITE_*`, browser code, Android assets, or Git):

- `MEGADATA4U_API_TOKEN` (or `MEGADATA4U_API_KEY`) — your Megadata4u API token
- `MEGADATA4U_API_BASE_URL` — defaults to `https://megadata4u.com` (HTTPS only, restricted to `megadata4u.com` and subdomains)
- `MEGADATA4U_AUTH_SCHEME` — `Token` (verified default) or `Bearer`
- `MEGADATA4U_ACCOUNT_ENDPOINT` — defaults to `/api/user/`
- `MEGADATA4U_ENVIRONMENT` — `live` (default) or `sandbox`

## Active admin routes (`api_config:manage` required)
- `GET /api/admin/megadata4u/status`
- `POST /api/admin/megadata4u/test-connection`
- `GET /api/admin/megadata4u/catalog`
- `GET /api/admin/megadata4u/history?type=topup|data|cablesub|billpayment|epin`

## Active customer routes (`requireAuth` required)
- `GET /api/customer/vtu/catalog` — live plans/prices (never leaks admin balance/email/token)
- `GET /api/customer/vtu/validate-iuc` — Cable TV smart card / IUC validation
- `GET /api/customer/vtu/validate-meter` — Electricity meter validation
- `POST /api/customer/vtu/purchase` — PIN-verified, idempotent purchase with server-derived pricing and atomic wallet debit/refund; result-checker PIN orders return `SERVICE_COMING_SOON` before any wallet reservation
- `GET /api/customer/vtu/history` — signed-in customer's VTU orders and refunds

## Safety rules
- Prices for data plans and cable packages are always looked up from Megadata4u's live catalog on the server—browser-supplied prices are never trusted. Result-checker PINs are not offered or charged until their provider contract is confirmed.
- Outbound purchases are never auto-retried; ambiguous network timeouts stay `pending` instead of risking double charges or premature refunds.
- SmartVarfy customer wallet, Paystack deposits, Dedicated Virtual Accounts, and Hubbu identity verification remain intact and separate from the Megadata4u provider wallet.
