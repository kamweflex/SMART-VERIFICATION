# SmartVarfy admin funding account

This is a separate central account balance shown in the admin dashboard. It is not a customer wallet and is not a live balance held by Hubbu or MEGADATA4U.

- **Credit**: record a deposit only after it is confirmed in the actual receiving bank/payment account. An external bank/payment reference is mandatory.
- **Debit**: record a payment only after it is confirmed as paid to Hubbu or MEGADATA4U. The provider and external receipt/reference are mandatory.
- Entries are append-only, references are unique, and provider debits cannot take the ledger below zero (database transaction + advisory lock).
- This API is accounting only. It does not initiate bank transfers, provider top-ups, or service purchases.
- Existing customer wallets, Paystack customer funding, auth data and provider service purchase flows remain separate.

## Migration
Apply `drizzle/0003_provider_funding_ledger.sql` using the database owner/admin process before deploying this branch. The application does not run DDL at startup.

## Automation gate
Automatic provider settlement is not enabled. Before adding it, verify official provider-supported funding APIs and their authentication, idempotency, status inquiry, reversal and reconciliation behavior. Only then can confirmed admin account funds be used for automated payments.
