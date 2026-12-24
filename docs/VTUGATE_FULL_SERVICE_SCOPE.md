# VTUGate full service scope

This document records the service categories visible in the user's VTUGate dashboard. It is a scope checklist, not an API contract. No endpoint names, request fields, response statuses, or pricing rules are inferred from menu labels.

## Requested service areas

| Dashboard item | SmartVerify integration area | Contract required before live processing |
|---|---|---|
| Airtime | Airtime top-up | Provider endpoint, network codes, amount/phone fields, response and status mapping |
| Bulk Airtime | Multi-recipient airtime | Batch request format, per-recipient results, limits, idempotency and partial-failure handling |
| Bulk Batches | Batch creation and tracking | Batch create/list/detail/status endpoints, batch identifiers and reconciliation |
| Data | Data bundles | Network and plan catalog, plan identifiers, recipient fields, purchase/status responses |
| Cable TV | TV subscription and renewal | Provider/bouquet catalog, smart-card/IUC validation, package codes, renewal fields and responses |
| Electricity | Prepaid/postpaid bills | Disco catalog, meter validation, meter type, vend fields, token response and reversal rules |
| Education | Education/exam services | Supported exam/service catalog, candidate fields, product codes, validation and delivery response |
| SMS | SMS services | Sender ID rules, recipient format, message limits, delivery status and pricing |
| International | International airtime or other international products | Supported countries/operators/products, currency, recipient format, FX/fees and response contracts |
| Sell Gift Cards | Gift-card selling/redemption | Supported brands, quote/rate, card submission, proof/verification, payout and dispute rules |
| Gift Card Balance | Gift-card balance inquiry | Supported brands/card types, required identifiers, privacy and response format |
| History | Transaction history | Query filters, pagination, transaction identifiers and final status definitions |

## Implementation requirements for every money-moving service

- Keep VTUGate credentials on the server only. Never put the key in browser code, Vite variables, Android assets, or logs.
- Use a server-controlled catalog and pricing calculation. Never trust a client-submitted provider price.
- Authenticate the customer and validate all service-specific inputs server-side.
- Use a unique SmartVerify reference and idempotency protection before any purchase or sale submission.
- Apply wallet changes atomically using the existing wallet ledger. Do not alter Paystack funding or dedicated virtual bank account flows.
- Handle success, pending, failed, partial batch results, timeout/unknown, reversal and reconciliation distinctly.
- Never automatically repeat an ambiguous money-moving request. Query provider status/history first.
- Refund or credit exactly once only when the provider confirms a definitive failure or reversal.
- Store minimal transaction metadata and mask sensitive recipient/card/meter identifiers in logs and receipts.
- Keep each service disabled until its exact VTUGate API contract and sandbox behavior have been verified.

## Required provider documentation

For each dashboard item, obtain the official API endpoint(s), HTTP method, exact form/JSON fields, required and optional values, sample success/pending/failure responses, status lookup fields, limits, pricing/fees, and refund/reversal behavior. The dashboard menu alone does not provide these details.

## Existing SmartVerify systems to preserve

- Customer accounts, authentication and permissions.
- NGN wallet and wallet transaction ledger.
- Paystack checkout, webhooks and wallet deposits.
- Paystack Dedicated Virtual Bank Accounts.
- Existing identity verification provider integration, admin configuration and database records.
