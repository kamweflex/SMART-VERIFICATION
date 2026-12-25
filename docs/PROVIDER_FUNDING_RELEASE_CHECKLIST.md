# Provider funding ledger release checklist

## Release boundary

- Keep this feature on `feature/provider-funding-ledger` until staging checks pass.
- Do not apply the migration to production as part of a routine deploy.
- Do not merge or deploy until the owner explicitly approves the release.
- The ledger records externally confirmed movements only. It does not move money or query live provider balances.
- Do not use production customer wallets or real provider credentials for testing.

## Staging prerequisites

1. Create or select an isolated staging database with a current application schema and no production customer data.
2. Confirm the staging application uses that database and the expected staging provider configuration.
3. Take a staging database snapshot/backup.
4. Apply `drizzle/0003_provider_funding_ledger.sql` once using the database migration/owner account.
5. Deploy the feature branch to staging only; do not run the migration automatically during application startup.
6. Sign in as a staging admin with `api_config:manage`, and also test an admin without that permission.

## Required tests

- Admin with `api_config:manage` can load the funding summary after migration.
- Admin without `api_config:manage` cannot load or write ledger entries; the UI does not repeatedly request the summary.
- A credit requires a positive valid amount, an external reference, and a meaningful note.
- A debit requires a provider (`hubbu` or `megadata4u`), an external reference, and a meaningful note.
- A credit cannot be assigned to a provider; malformed providers and unknown fields are rejected.
- Reusing either the internal reference or the external reference returns a conflict and creates no second row.
- A debit larger than the available ledger balance returns a conflict and creates no row.
- Two concurrent debits cannot make the ledger balance negative.
- A successful credit/debit changes only the funding ledger; it does not change customer wallet balances or call a provider/bank transfer endpoint.
- The summary totals reconcile with the inserted test rows and display the latest entries in the expected order.
- If the migration is absent, the API returns a safe not-ready response and the rest of the application continues to operate.
- Existing login, customer wallet, Paystack funding, verification purchases, and provider service flows still pass regression tests.

## Before production

- Review staging results and database backup/restore procedure.
- Confirm migration execution and rollback/recovery plan with the database owner.
- Confirm the production admin role assignments and access to the new tab.
- Obtain explicit release approval before merging, applying the production migration, or deploying.
- If automatic provider wallet funding is later requested, obtain and review official provider API documentation first; implement idempotency, status checks, reconciliation, and failure/reversal handling as a separate change.
