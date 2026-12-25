# SmartVarfy admin funding account

This is a separate central account balance shown in the admin dashboard. It is not a customer wallet and is not a live balance held by Hubbu or MEGADATA4U.

- **Credit**: record a deposit only after it is confirmed in the actual receiving bank/payment account. An external bank/payment reference is mandatory.
- **Manual debit**: record a provider payment only after it is confirmed as paid to Hubbu or MEGADATA4U. The provider and external receipt/reference are mandatory.
- **Automatic purchase accounting**: live Hubbu verification and MEGADATA4U purchase routes reserve the configured provider cost before calling the provider, settle that reservation to a ledger debit after confirmed success, and release it only after confirmed failure. Ambiguous/pending results retain the reservation.
- **Provider costs**: Hubbu uses the service's configured `baseCostKobo`; MEGADATA4U uses catalog plan prices for data/cable/exam, the live API-user airtime percentage when supplied (otherwise face value is reserved conservatively), and face value for electricity. Customer selling prices and customer-wallet transactions remain separate.
- Entries are append-only, references are unique, and reservations/debits share a database advisory lock to prevent concurrent overspending.
- This account is an internal funding ledger. It does not initiate bank transfers or top up the provider account automatically; the provider must already have sufficient external balance for its API to fulfill a purchase.
- Existing customer wallets, Paystack customer funding, authentication data and provider adapters are preserved.

## Migrations

Apply in order using the database owner/migration process before enabling this feature:

1. `drizzle/0003_provider_funding_ledger.sql`
2. `drizzle/0004_provider_funding_reservations.sql`

The application does not run DDL at startup. Existing reservations in `reserved` state are intentionally counted as unavailable until the provider outcome is resolved; do not manually delete them.

## Operational checks

- Reconcile the funding ledger with actual deposits and provider cost records.
- Review old `reserved` entries and resolve only after confirming provider outcomes.
- Test on an isolated staging database before production release.
- A confirmed provider purchase is settled to the internal ledger; it does not move money into the external provider wallet.
