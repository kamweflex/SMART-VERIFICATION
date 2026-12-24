# VTUGate integration plan

Status: preparation branch only. No VTUGate purchase calls are enabled yet.

## Scope
- Cover every VTUGate dashboard service area requested: Airtime, Bulk Airtime, Bulk Batches, Data, Cable TV, Electricity, Education, SMS, International, Sell Gift Cards, Gift Card Balance, and transaction History.
- Support MTN, Airtel, Glo and 9mobile for airtime/data only where confirmed by VTUGate's live catalog.
- Fetch provider catalogs, products, plans and prices from VTUGate; do not hardcode unknown product IDs or prices.
- Keep the SmartVerify customer NGN wallet as the customer-facing payment source for supported purchase services; gift-card sale/payout flow requires separate provider contract confirmation.
- Keep Paystack wallet funding and existing dedicated virtual bank accounts unchanged.
- Do not restore or include Paybeta.
- See `docs/VTUGATE_FULL_SERVICE_SCOPE.md` for the full service-by-service contract checklist.

## Provider connection
- Base URL: https://api.vtugate.com
- API authentication: Authorization: Bearer <VTUGATE_API_KEY>
- Content-Type: application/x-www-form-urlencoded
- Server-only environment variables:
  - VTUGATE_API_KEY
  - VTUGATE_API_BASE_URL (defaults to https://api.vtugate.com)
  - Never use VITE_ prefixed variables for the secret. Never send the key to the browser or Android app.

## Safe transaction design
1. Customer selects Airtime or Data, network, amount/plan, and recipient phone number.
2. Server validates network, phone number, amount/plan and current provider catalog. Prices and plan identifiers are taken from the server-side VTUGate response, not trusted from the browser.
3. Require an idempotency key and create a pending transaction record before calling the provider.
4. Lock the customer's SmartVerify wallet row and reserve/debit the exact customer charge once, using the existing wallet ledger conventions.
5. Call VTUGate from the server only. Never retry a purchase automatically after an ambiguous timeout; query transaction status first.
6. Mark success only on a definitive provider success response. For definitive failure, refund exactly once. For pending/unknown, retain pending state and reconcile through VTUGate transaction status/history.
7. Store provider reference, SmartVerify reference, service, network, masked phone, amount, cost, markup and status. Redact API keys and full recipient numbers from logs.
8. Notify the customer and expose transaction history/receipt.

## Account Details integration (read-only)
- SmartVerify exposes an admin-only read endpoint at GET /api/admin/vtugate/account-details.
- It calls VTUGate POST /api/v1/accountdetails from the server, with an empty form body and Bearer authentication.
- The route requires the existing api_config:manage admin permission.
- Configure VTUGATE_API_KEY and optional VTUGATE_API_BASE_URL in server-side Secrets only. The base URL defaults to https://api.vtugate.com and must use HTTPS.
- The route has a 15-second timeout, validates the documented response shape, and never returns or logs the API key.
- It returns account profile, wallet balance, KYC/account status and virtual-account details to authorized admins only. It does not modify SmartVerify balances or Paystack/DVA records.
- VTUGate's Test API Key can be used for safe provider testing. A live key must not be used for transaction testing. Account Details is read-only.


## Provider endpoints documented by VTUGate
- Account details: POST /api/v1/accountdetails
- Transaction status (requery) and transaction history are documented in the Transactions section.
- Fetch services / fetch all services are documented in the Services section.
- Buy Airtime / Fetch Data Plans / Buy Data are documented in the Airtime and Data sections.

The Account Details response schema is confirmed and its read-only server route is implemented. Endpoint-specific form field names and response schemas for all money-moving services must still be confirmed before enabling purchase calls. Do not guess field names or assume a purchase response is final success.

## Existing systems that must remain untouched
- SmartVerify customer wallet and wallet ledger.
- Paystack checkout, webhook verification and wallet deposits.
- Dedicated Virtual Bank Accounts and their existing database migrations.
- Existing Hubbu identity verification integration and admin settings.
