# Provider funding ledger: safe rollout

## Purpose
The provider-funding ledger is separate from customer wallets, Paystack customer deposits, and provider-side balances. It supports an auditable record of verified money movements for Hubbu and MEGADATA4U.

## Important limitation
The current Hubbu verification adapter and MEGADATA4U client submit service requests and can inspect provider account/balance data where supported. The repository does not currently implement a documented API operation that transfers money from SmartVarfy to either provider. Therefore, ledger entries are accounting records only; they do not move money, top up a provider account, or automatically settle a provider invoice.

Do not represent the ledger balance as cash held by SmartVarfy or as the live balance in a provider account. Do not create a credit entry until a deposit has actually cleared, and do not create a debit entry until the provider payment has actually been sent and confirmed.

## API (admin permission: api_config:manage)
- GET /api/admin/provider-funding/summary — provider-specific totals and latest 100 entries.
- POST /api/admin/provider-funding/entries — append a credit/debit accounting entry for an already-completed movement. Each reference is unique; entries cannot be edited or deleted through this API.

Example request body:
{
  "provider": "megadata4u",
  "entryType": "credit",
  "amountNaira": 10000,
  "reference": "PFL-unique-reference-123",
  "externalReference": "bank-transfer-or-provider-receipt",
  "note": "Confirmed deposit to MEGADATA4U provider account"
}

## Database migration
Apply `drizzle/0003_provider_funding_ledger.sql` using the database owner/admin account before enabling the route in a deployed environment. The application intentionally does not run DDL at startup.

## Next gate before automated settlement
Obtain official provider documentation and account approval for a supported provider funding/settlement operation, including authentication, idempotency, status lookup, and refund/reversal semantics. Until verified, existing customer-wallet purchases and provider API behavior must remain unchanged.
