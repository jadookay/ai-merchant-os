# AIBOSX Master Product Roadmap — Rwanda First

![AIBOSX — Boss Your Business](../preview-live/assets/aibosx-logo.webp)

**Official brand:** AIBOSX  ·  **Campaign line:** Boss Your Business  ·  **Product promise:** Smarter Business. Greater Impact.


**Product:** AIBOSX Ltd. — AI-powered Business Operating System  
**Intelligence companion:** Shericeri  
**Roadmap date:** 12 December 2026  
**Implementation target:** isolated preview first; production only after review and explicit approval.

## Product ambition

Make AIBOSX the accessible, dependable business operating system that Rwandan entrepreneurs can start with and continue using as they grow. AIBOSX connects business operations and records; Shericeri helps authorized users understand those records and take owner-approved action.

This roadmap is a product and engineering plan, not a claim that every listed capability is already implemented, certified, integrated or production-ready.

## Delivery principles and non-negotiable safeguards

1. Preserve the existing sales transaction engine, payment allocation, inventory deduction, journal posting, financial formulas, audit history and working synchronization.
2. Extend existing functions and schemas where possible; do not create duplicate ledgers, parallel sale-posting paths or competing stock balances.
3. Build and test on an isolated branch/preview. Do not deploy, merge, migrate production, change secrets, or alter production data without explicit approval.
4. Treat every financial, fiscal, stock and payment action as auditable and idempotent. Retrying an operation must not create a second business event.
5. Respect merchant, branch, user and role permissions in every query, AI context, document and action.
6. Keep verified records distinct from estimates, model-generated interpretations and external provider responses.
7. Offline mode must show what is local, queued, synchronized, conflicted or blocked. Never report a fiscal invoice or external payment as successful until confirmed by its authoritative provider.
8. Integrations depend on provider APIs, agreements, credentials, certification and technical approval. Do not simulate live connectivity or claim certification.
9. Multilingual user-facing functionality must cover English, Kinyarwanda and French; Swahili is a regional expansion target.
10. Prefer small, reversible increments with regression tests and a preview verification record.

## Status vocabulary

- **Existing foundation:** described in the current or earlier repository work; still requires exact-branch verification.
- **Partial / needs validation:** some workflow or code exists, but end-to-end behaviour is not proven.
- **New build:** not yet established as complete in the target preview.
- **External dependency:** requires provider access, agreement, regulatory guidance or certification.
- **Later opportunity:** strategically valuable but not a first-release dependency.

A status in this document is not a production-readiness certification.

## Master roadmap

| Workstream | Capability | Initial status | Priority |
|---|---|---|---|
| Platform foundation | Existing POS, sales and payment recording | Existing foundation; regression-protect | P0 |
| Platform foundation | Journal posting, financial statements and source integrity | Existing foundation; regression-protect | P0 |
| Platform foundation | Merchant/branch/user permission isolation | Partial; audit required | P0 |
| Offline | Persistent local outbox and pending-operation visibility | Existing foundation; validate | P0 |
| Offline | Idempotent retries and duplicate prevention | Existing foundation; validate | P0 |
| Offline | Atomic multi-line sale synchronization and stock conflict handling | Existing candidate work; validate | P0 |
| Offline | Offline expense, purchase, payment and stock-adjustment recovery | Partial; audit each operation | P0 |
| Offline | Multi-device conflict detection and safe resolution | New build / integration validation | P0 |
| Offline | Sync health centre, retry controls and actionable error states | Partial; complete | P0 |
| Inventory | Stock movements, opening stock and adjustments | Existing foundation; regression-protect | P0 |
| Inventory | Batch/lot number and expiry-date tracking | Needs branch/schema audit | P0 |
| Inventory | Near-expiry, expired and low-stock alerts | Partial / new build | P0 |
| Inventory | FEFO/FIFO picking support and expiry-aware sale warnings | New build | P1 |
| Inventory | Stocktaking, variance investigation and approvals | Partial / new build | P1 |
| Inventory | Warehouse/branch transfers with audit trail | Partial / new build | P1 |
| Inventory | Product units, pack-to-piece conversion and variants | Partial; decimal schema constraints known | P1 |
| Payments | Cash, MoMo and credit payment recording | Existing preview foundation; verify | P0 |
| Payments | Split tenders and partial settlement | Needs audit | P1 |
| Payments | Import MTN MoMo/Airtel Money/bank statements | New build | P0 |
| Payments | Match imported entries to recorded receipts, fees and refunds | New build | P0 |
| Payments | Unmatched, duplicate, reversed and pending-payment queues | New build | P0 |
| Payments | Direct MTN MoMo/Airtel Money APIs | External dependency | P1 |
| Shericeri intelligence | Permission-scoped business context and long-form insight | Existing candidate/preview work; verify | P0 |
| Shericeri intelligence | Ask-your-business questions with source period and calculations | Partial; audit and improve | P0 |
| Shericeri intelligence | Explain changes in sales, gross margin, expenses and cash | Partial / new build | P0 |
| Shericeri intelligence | Proactive stock, expiry, debt, expense and margin alerts | Partial / new build | P0 |
| Shericeri intelligence | Forecasts with assumptions, data coverage and confidence | New build | P1 |
| Shericeri intelligence | Business recommendations linked to evidence | Partial / new build | P1 |
| Shericeri intelligence | Weekly/monthly business coach reviews | Partial / new build | P1 |
| Shericeri intelligence | Business memory with owner review, edit and delete controls | Local transcript exists; structured memory needs validation | P1 |
| Shericeri intelligence | Action Centre for alerts, approvals and follow-ups | New build | P0 |
| Shericeri documents | Extract supplier invoices, receipts and statements into drafts | Existing extraction foundations; extend carefully | P1 |
| Shericeri documents | Document review, field confidence and duplicate detection | New build | P1 |
| Voice | Authenticated speech transcription workflow | Existing foundation; validate | P0 |
| Voice | Kinyarwanda speech-to-text accuracy on real Android devices | Not proven; test and improve | P0 |
| Voice | Natural Kinyarwanda text-to-speech | Native bridge foundation; voice quality/device coverage unverified | P0 |
| Voice | Offline Kinyarwanda STT/TTS fallback | External/model/device dependency; investigate | P1 |
| Voice | Voice commands that create drafts and require confirmation | Partial / new build | P0 |
| Rwanda compliance | EBM/EIS workflows and fiscal status tracking | External dependency; RRA guidance/certification required | P1 |
| Rwanda compliance | VAT/PAYE/RSSB support and tax-period reminders | Partial / needs current-rule validation | P1 |
| Commerce | CRM, loyalty, customer reminders and supplier procurement | Partial / new build | P1 |
| Industry modules | Retail, wholesale/distribution and restaurant workflows | Core foundation / staged extensions | P1 |
| Industry modules | Pharmacy, manufacturing, hotel and construction modules | Later opportunity | P2 |
| Ecosystem | Supplier network, marketplace and financing readiness | Later opportunity | P2 |
| Trust | Backup/restore, device revocation, monitoring and incident workflows | Partial / audit required | P0 |

## Delivery sequence

### Phase 0 — Baseline and safety audit

- Identify the exact preview commit and current application version.
- Map all offline queues, local storage, retry handlers, sync RPCs, triggers and journal dependencies.
- Map the inventory schema and existing expiry/batch fields, including migrations in repository history.
- Map Shericeri data context, AI modes, permissions, transcript persistence, voice bridge, STT and TTS paths.
- Document current tests and known failures.
- Record the protected transaction and accounting invariants before changing code.

**Exit gate:** an evidence-based implementation map and passing baseline regression suite. No production changes.

### Phase 1 — Offline reliability
**Non-negotiable offline independence:** core business operations must not require an active internet connection to open the already-installed app, view previously synchronized records, or capture supported sales, payments, expenses and stock operations. Local writes must be durable before the UI reports them as saved. The app must disclose unsupported offline actions and stale data, and must never pretend cloud-only services (live provider confirmations, fiscal submission, cloud AI) are available offline. Initial installation, first authentication and later cloud synchronization still require connectivity.


1. Define a canonical operation envelope: operation ID, merchant ID, branch ID, actor, entity/source ID, operation type, payload version, created time, retry count and state.
2. Audit existing queue formats before changing them; preserve backwards compatibility with pending records.
3. Enforce server-side idempotency and atomicity for each supported operation.
4. Make dependency ordering explicit (for example, a posted source reversal must not be deleted before its journal reversal is safely synchronized).
5. Add conflict states and owner/manager resolution paths; never silently overwrite authoritative stock or financial records.
6. Add sync diagnostics and recovery tests for offline → online, timeout, duplicate retry, expired session, partial connectivity, two devices and permission changes.

**Acceptance:** no duplicate sales, payments, stock movements or journals under repeated retries; every queued operation has a visible terminal or actionable state; all conflicts are recoverable without silent data loss.

### Phase 2 — Advanced inventory and expiry

1. Confirm current products and inventory movement schema before adding columns or tables.
2. Design batch/lot records linked to merchant, product, branch/warehouse, quantity, cost, received date and expiry date.
3. Add receiving and stock allocation flows that preserve existing inventory movement and accounting paths.
4. Add near-expiry and expired-stock alerts, configurable warning windows and role-based permissions.
5. Add FEFO suggestions and expiry-aware sale warnings; block sales of expired goods only where the merchant's policy and applicable rules require it.
6. Add stocktake variance review and approval.

**Acceptance:** batch quantities reconcile to product/warehouse totals; sales and returns update the correct batch; expired stock is not silently sold; all changes are auditable; no duplicate journal posting.

### Phase 3 — MTN MoMo and Airtel Money reconciliation

1. Start with secure CSV/XLSX/PDF statement import and a normalized transaction staging model.
2. Preserve raw source rows and file provenance; detect duplicate imports using stable fingerprints.
3. Match provider entries to recorded AIBOSX payments using reference, amount, currency, date/time and payer/payee identifiers where available.
4. Handle fees, partial payments, reversals, refunds, pending and unmatched entries separately.
5. Provide a review queue with explicit confirm/reject/manual-match controls and audit history.
6. Pursue direct provider APIs only after obtaining official access and testing credentials.

**Acceptance:** importing the same statement twice creates no duplicate reconciliation events; no unmatched entry is automatically posted as a new sale; provider settlement totals reconcile to matched, unmatched, fee and reversal totals.

### Phase 4 — Shericeri Business Intelligence and Action Centre

1. Define a permission-aware, deterministic business metrics layer shared by dashboards and AI.
2. Provide data-backed answers for sales, gross profit, expenses, receivables, stock and supplier performance.
3. Show reporting period, currency, source coverage, calculation basis and unavailable data.
4. Add explanations for material changes and evidence-linked recommendations.
5. Add rule-based alerts first; introduce forecasts only with sufficient history and explicit assumptions.
6. Add a daily Action Centre with alert acknowledgement, assignment, approval and follow-up.
7. Add structured business memory with user review, correction and deletion controls; keep transcript history distinct from verified business facts.

**Acceptance:** every numerical answer can be traced to authorized source records and a reproducible calculation; AI cannot invent missing figures, bypass permissions or execute sensitive changes without confirmation.

### Phase 5 — Kinyarwanda voice-first Shericeri

1. Audit the current cross-platform voice bridge and existing Whisper transcription path.
2. Build a test corpus of realistic Kinyarwanda business phrases, including amounts, dates, product names, units and mixed Kinyarwanda/English terms.
3. Test STT on actual target Android devices and noisy shop environments.
4. Improve parsing into typed intents and draft fields; require confirmation for expenses, purchases, stock adjustments, sales, refunds and other writes.
5. Evaluate natural Kinyarwanda TTS options for intelligibility, latency, offline support, licensing and total cost before selecting a provider/model.
6. Keep typed input and manual correction available whenever speech confidence is low or the device is offline.
7. Keep English and French voice paths working while improving Kinyarwanda.

**Acceptance:** measured transcription and intent-parsing results on the test corpus; no unconfirmed sensitive action; clear fallback when voice services are unavailable; no false claim of offline capability.

## Cross-cutting test matrix

Every phase must include:
- Owner, admin, manager, cashier, accountant and storekeeper permission tests.
- Merchant and branch isolation tests.
- English, Kinyarwanda and French UI/voice regression where applicable.
- Desktop and Android responsive checks.
- Duplicate submission and retry tests.
- Network loss, timeout, reconnect and stale-session tests.
- Accounting balance, stock quantity and source-to-journal reconciliation.
- Audit-log completeness and data export checks.
- Exact-commit CI results and a preview verification record.

## Release gates

- **Gate A — Source review:** changes are isolated, scoped and reviewed.
- **Gate B — Automated tests:** regression and security checks pass on the exact commit.
- **Gate C — Preview verification:** real workflows tested against an isolated backend or safe fixtures; no production data used for destructive testing.
- **Gate D — Device verification:** Android tests for offline operation, voice, printing and language support.
- **Gate E — User approval:** the owner reviews the preview and explicitly approves any production migration, deployment or merge.

## Current implementation starting point (12 December 2026)

Repository history and open development work indicate existing foundations for:
- A dedicated Shericeri workspace, local per-user/per-merchant transcript persistence and long-form AI Business Insight in the isolated preview.
- An authenticated Whisper transcription path and a native voice bridge contract; real Kinyarwanda accuracy and TTS quality still need device testing.
- Pending-sync visibility, retry handling, atomic cart synchronization and stock conflict handling in earlier candidate branches; exact target-preview coverage needs validation.
- Opening stock, inventory adjustments and stock movement reporting; batch/expiry coverage requires schema and branch audit.
- Cash, MoMo and on-credit POS controls in the isolated preview; external statement reconciliation is a new workstream.

Relevant existing review work to inspect before duplicating implementation:
- PR #90 — isolated preview V14.4.94 reconciliation.
- PR #49 — accounting integrity and AI Business Insight candidate.
- PR #3 — pre-launch offline/voice/search and workflow candidate.
- PR #7 — release hardening and atomic cart synchronization candidate.
- PR #95 — Rwanda-focused privacy/terms and signup consent review draft.

These PR descriptions are discovery pointers, not proof that their code is merged, deployed or fully tested. Reconcile the actual source and exact commits before adopting any changes.

## Immediate next engineering task

Start with **Phase 0 baseline audit**, then implement **Phase 1 offline reliability** in small, testable changes. Do not combine offline queue rewrites, inventory schema changes, provider integrations and Shericeri AI changes into one large release.
