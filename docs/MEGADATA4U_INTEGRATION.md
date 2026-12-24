# Megadata4u integration guide

Status: **Live customer & admin integration connected.** Customers can buy Data Bundles, Airtime (VTU), Cable TV (GOtv/DStv/Startimes), Electricity (Prepaid/Postpaid), and Exam PINs (WAEC/NECO/NABTEB) directly from their SmartVerify wallet with 4-digit Transaction PIN verification, idempotency protection, atomic wallet locking, and automatic refunds on definitive failed orders.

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
- `POST /api/customer/vtu/purchase` — PIN-verified, idempotent purchase with server-derived pricing and atomic wallet debit/refund
- `GET /api/customer/vtu/history` — signed-in customer's VTU orders and refunds

## Safety rules
- Prices for data plans, cable packages, and exam PINs are always looked up from Megadata4u's live catalog on the server—browser-supplied prices are never trusted.
- Outbound purchases are never auto-retried; ambiguous network timeouts stay `pending` instead of risking double charges or premature refunds.
- SmartVerify customer wallet, Paystack deposits, Dedicated Virtual Accounts, and Hubbu identity verification remain intact and separate from the Megadata4u provider wallet.
