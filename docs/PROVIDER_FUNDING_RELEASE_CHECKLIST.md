# Provider funding account release checklist

## Release boundary

- Keep this feature on `feature/provider-funding-ledger` until build and staging checks pass.
- Do not merge or deploy until the owner explicitly approves the release.
- Do not use production customer wallets or real provider credentials for tests.
- Provider funding ledger balances are internal accounting funds, not live balances held by providers.

## Staging prerequisites

1. Use an isolated staging database with a current application schema and no production customer data.
2. Confirm the staging app points only to that database and uses staging provider configuration.
3. Take a staging database snapshot/backup.
4. Apply `drizzle/0003_provider_funding_ledger.sql` then `drizzle/0004_provider_funding_reservations.sql` using the migration/owner account.
5. Deploy the feature branch to staging only; do not run migrations automatically at application startup.
6. Sign in as a staging admin with `api_config:manage`, and test an admin without that permission.

## Required tests

- Funding summary shows ledger balance minus all active reservations as the available balance.
- Manual debits and purchase reservations cannot spend funds already reserved by another purchase.
- A Hubbu live request reserves the configured service `baseCostKobo` before the provider call; insufficient funding sends no provider request and does not debit the customer wallet.
- Confirmed Hubbu success settles exactly one funding debit; confirmed failure releases the reservation; uncertain outcome keeps it reserved.
- MEGADATA4U reserves catalog cost/face value (not the customer's markup-including selling price), settles on success, releases on confirmed failure, and retains reservation on pending/ambiguous result.
- Insufficient provider funding does not charge a customer wallet or submit a provider purchase.
- Customer wallet debit/refund behavior and Paystack funding remain unchanged.
- Duplicate requests do not create duplicate provider calls or funding debits.
- Funding API access is denied to admins without `api_config:manage`.
- Invalid amounts and duplicate internal/external references are rejected.
- Existing login, customer wallet, Paystack, verification, VTU, and admin flows pass regression tests.

## Before production

- Review CI results and staging tests; confirm both migrations have been applied to staging.
- Review database backup/restore procedure and reservation reconciliation procedure.
- Confirm production admin permissions and UI access.
- Obtain explicit release approval before merging, applying production migrations, or deploying.
- This feature accounts for provider cost internally; it does not send top-up money to Hubbu or MEGADATA4U. The external provider balance must still be funded separately.
