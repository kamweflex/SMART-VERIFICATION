# Google AI Studio Handover — SmartVarfy Provider Funding Accounts

**Prepared:** 25 December 2026  
**Purpose:** Continue the existing implementation from the exact stopping point. Do not restart the feature or replace the app/database.

## Project identity and current source

- Repository: `kamweflex/SMART-VERIFICATION`
- Working branch: `feature/provider-funding-ledger`
- Current code commit at handover: `4949c7ef24989ab0ecc44b4d44466352de7eb535`
- Pull request: [PR #4 — Add separate admin funding account and ledger](https://github.com/kamweflex/SMART-VERIFICATION/pull/4)
- PR state: open and draft; not merged.
- Existing backend: Google AI Studio deployment (Cloud Run service previously identified as `smartvarfy`, project `effortless-mystery-xc70r`; verify current deployment details before using).
- Existing frontend: Cloudflare. Do not replace this hosting setup.
- Existing database: PostgreSQL / existing Cloud SQL database. **Reuse the existing production database; do not create a new database or reset existing data.** Verify exact connection and database identity securely from the deployment environment. Never print or commit secrets.

## User's goal

Finish the separate provider-funding account feature end-to-end, then update the existing database, deploy the backend and website, and test the complete feature. Work directly from the current branch and code. Preserve existing customer records and wallets, authentication, Paystack, provider adapters, existing API behavior, and website design. Avoid unrelated rewrites.

The provider accounts are internal accounting ledgers for Hubbu and MEGADATA4U. They do **not** themselves transfer money or top up the real external provider wallets. Admins record a credit only after confirming an actual deposit externally.

## What is implemented so far

The feature branch includes changes to:
- `server.ts`
- `src/components/AdminFundingAccountPanel.tsx`
- `src/pages/AdminConsole.tsx`
- `src/server/routes/customerRoutes.ts`
- `src/server/routes/providerFundingRoutes.ts`
- `src/server/routes/vtuCustomerRoutes.ts`
- `src/server/services/providerFunding.ts`
- `drizzle/0003_provider_funding_ledger.sql`
- `drizzle/0004_provider_funding_reservations.sql`
- `docs/PROVIDER_FUNDING_LEDGER.md`
- `docs/PROVIDER_FUNDING_RELEASE_CHECKLIST.md`
- `.github/workflows/verify.yml`

Implemented behavior:
1. Separate Hubbu and MEGADATA4U funding balances.
2. Admin-only summary and manual ledger-entry endpoints/UI, permission `api_config:manage`.
3. Credits/debits are reference-tracked and duplicate internal/external references are blocked.
4. Provider-specific reservations reduce available funds while purchases are in flight.
5. MEGADATA4U VTU purchases reserve funds before provider calls, settle after confirmed success, release on confirmed failure, and retain reservations when outcomes are ambiguous.
6. Hubbu live verifications reserve configured provider cost before live calls, settle on confirmed success, release only on confirmed failure, and do not reserve mock calls.
7. Duplicate VTU idempotency races attempt to release the losing reservation.
8. Admin view displays provider balances, ledger entries, and unresolved reservations.
9. A recovery-path patch was committed at `4949c7ef24989ab0ecc44b4d44466352de7eb535`: confirmed Hubbu verifications being recovered after interruption now attempt to settle their provider-funding reservation. This latest commit still needs fresh CI and careful review.

## Database migrations — NOT YET APPLIED

Apply these in order to the **existing** database after backup and after verifying the target database:
1. `drizzle/0003_provider_funding_ledger.sql`
2. `drizzle/0004_provider_funding_reservations.sql`

Migration 0003 creates `provider_funding_ledger`; migration 0004 creates `provider_funding_reservations`. The app does not automatically create these tables at startup. Do not deploy code that expects these tables before migrations have succeeded. Do not run destructive schema resets or recreate the database. Confirm migration success using table/schema checks and retain a backup/restore plan.

## Required code review and corrections

Before deploying, inspect the complete latest branch, not only this document:
- Review the new Hubbu recovery change. It calls `settleProviderFunding` before customer-wallet settlement and tolerates `FUNDING_RESERVATION_NOT_FOUND` for legacy requests. Confirm ordering and failure behavior are safe; ensure a failed funding settlement cannot produce misleading customer success or an inconsistent state.
- Check all confirmed-success, confirmed-failure, and ambiguous paths in both provider integrations.
- Verify funding debits, reservations, and customer-wallet transactions are idempotent under retries/concurrency.
- Verify no customer charge or provider request happens if provider funding is insufficient.
- Verify confirmed provider failure releases reservations exactly once; never release an ambiguous/pending transaction.
- Review admin ledger-entry concurrency. Ensure manual credits/debits cannot race with reservations or allow a negative available balance; use the same locking discipline for all operations that affect available balance.
- Confirm the database integer types, constraints, unique references, foreign keys, and migration compatibility with the actual existing schema.
- Verify authenticated admin IDs and permission checks.
- Check whether provider-cost calculations match real provider contracts/configuration.

Known pricing checks:
- MEGADATA4U airtime uses API-user percentage when supplied and otherwise reserves face value conservatively. Verify the actual live response field names/percentage semantics.
- Hubbu uses service `baseCostKobo`. Verify it represents actual provider cost, not customer selling price.
- Internal ledger balances are not live balances from provider APIs.

## Mandatory validation and release sequence

1. Read the repository and PR #4, confirm the current branch/head commit and inspect every changed file.
2. Run the project's checks using its lockfile/runtime:
   - `bun install --frozen-lockfile`
   - `bun run lint`
   - `bun run build`
   Add automated tests where possible; do not report tests as passing unless they actually ran.
3. Add/execute tests for:
   - each provider's balance isolation;
   - admin permissions and unauthorized access;
   - duplicate internal/external references;
   - invalid amounts and insufficient provider funds;
   - concurrent purchases/debits and no overspending;
   - confirmed success settles one debit;
   - confirmed failure releases one reservation;
   - ambiguous result stays reserved;
   - interrupted Hubbu recovery settles funding and customer wallet exactly once;
   - MEGADATA4U duplicate idempotency race;
   - customer wallet/Paystack/authentication regression.
4. If a staging environment exists, use a separate isolated staging database and staging provider credentials. Apply migrations there first and validate pricing/API response shapes.
5. Back up the existing production database, verify exact target identity, then apply migrations 0003 and 0004 in order using the authorized migration process.
6. Deploy the backend to the existing Google AI Studio/Cloud Run service. Check health/logs and ensure the deployed revision uses the correct existing database and required configuration.
7. Deploy the matching frontend to the existing Cloudflare site.
8. Run end-to-end smoke tests against the deployed site/backend and inspect logs, database rows, ledger balances, reservations, and customer wallet transactions.
9. Update PR #4 and this document with actual commit IDs, migration results, deployment revisions, test results, and any unresolved limitations. Do not claim success without evidence.

## Deployment and safety constraints

The previous assistant could access GitHub code/PRs but did not have authorized direct tools for Cloud SQL/PostgreSQL migrations, Google AI Studio/Cloud Run deployment, or Cloudflare deployment. No production migration or deployment has been completed by that assistant. Continue through the authorized Google AI Studio / Cloud Run and Cloudflare workflows available to you.

- Never ask the user to paste secrets, private keys, database URLs, or provider credentials into chat.
- Never replace the existing database, auth system, customer wallets, Paystack flow, provider integrations, or hosting.
- Do not merge or deploy blindly before migrations and validation.
- Do not mark production as complete if a required access path or test is unavailable. Instead, complete every part you can and give the user one precise remaining action, not a repeated generic checklist.

## Instruction to Google AI Studio

**Continue the work from commit `4949c7ef24989ab0ecc44b4d44466352de7eb535` on `feature/provider-funding-ledger`. Do not restart or merely summarize. Inspect the real code, fix remaining issues, run validation, apply the migrations to the existing database safely, deploy the existing backend and Cloudflare frontend, and test the complete feature. Preserve all existing data and features. Report concrete evidence for every completed step and continue until the release is actually finished.**
