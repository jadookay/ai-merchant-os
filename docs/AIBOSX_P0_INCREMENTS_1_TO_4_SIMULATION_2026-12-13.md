# AIBOSX P0 Increments 1–4 — Simulation Evidence

**Date:** 13 December 2026  
**Scope:** Isolated integration branch only  
**Branch:** `integration/unified-preview-localization-2026-12-13`  
**Verified implementation/test commit:** `cd6324752371d6ab96e8a9eefaa7db8c910456a3`  
**Current branch head when this record was written:** `12fd4c1cf2586ca9539838facd05d8efbb925a07`

This record summarizes the first four development increments. It distinguishes disposable simulation evidence from live-device, hosted-provider and production verification.

## 1. Offline transaction integrity

**Implementation**
- `supabase/migrations/20261213154800_aibos_sale_cart_replay_payload_integrity.sql`
- Existing offline outbox and `shericeri_sync_sale_cart` flow retained.
- Replays are accepted only when the immutable committed sale payload matches; changed amounts, quantities, costs, customer/payment details or invoice metadata are rejected.
- Product rows are locked in deterministic order before stock validation and posting.

**Simulation evidence**
- `tests/two-device-sale-cart.integration.sql`: actual sale-cart RPC, first commit, exact retry, changed-price replay rejection and inventory reconciliation.
- `tests/two-device-sale-cart-concurrency.sh`: two authenticated device sessions race for the final unit. Exactly one sale commits; the other receives a stock conflict. The test checks one sale movement, one revenue journal, one COGS journal and four balanced journal lines.
- `tests/browser/offline-outbox-restart-recovery.mjs`: actual app IndexedDB outbox survives offline reload; a simulated server commit with a lost response retries with the same transaction ID and clears the queue only after idempotent confirmation.

**Result:** PASS in disposable PostgreSQL and browser simulation.

## 2. Advanced inventory and expiry

**Implementation**
- `supabase/migrations/20261213155921_batch_inventory_fefo_and_expiry_tracking.sql`
- Batch/lot traceability, expiry dates, FEFO allocation, aggregate-stock/batch reconciliation, purchase receipt idempotency, audited batch changes and exact sale-void restoration.

**Simulation evidence**
- `tests/batch-inventory-fefo.integration.sql` exercises purchase receipts, exact purchase retries, FEFO across multiple batches, expired-stock rejection, sale void restoration, expired-stock write-off, ordered-to-received purchases, batch metadata updates and aggregate stock reconciliation.
- The browser offline recovery test also checks that offline FEFO allocations and batch depletion survive an app restart.

**Result:** PASS in disposable PostgreSQL and browser simulation.

## 3. MTN MoMo and Airtel Money reconciliation

**Implementation**
- `supabase/migrations/20261213162408_mobile_money_statement_reconciliation.sql`
- `supabase/migrations/20261213163025_mobile_money_statement_reconciliation_hardening.sql`
- Provider-tagged POS sale metadata, statement file-hash idempotency, duplicate-reference detection, immutable imported lines, match/unmatch audit history, provider-aware candidate selection and statement balance controls.
- Reconciliation is audit-only; importing or matching a statement does not post accounting journals.

**Simulation evidence**
- `tests/mobile-money-reconciliation.integration.sql` now exercises both providers.
- `tests/mobile-money-csv-parser.test.mjs` exercises MTN-style comma-delimited and Airtel-style semicolon-delimited exports, quoted commas, decimal-comma amounts, day-first dates, debit/credit direction, fees, net amounts, currency validation, deterministic fallback references and fail-closed malformed fee/net handling.
- Airtel and MTN POS sales retain provider/reference metadata and accept exact retries while rejecting altered provider metadata.
- Both statement types import and match by exact provider reference.
- A negative test confirms an MTN statement cannot be matched to an Airtel sale.
- Duplicate provider references, unmatching/rematching, completion and opening/closing balance reconciliation are checked.
- Journal count is asserted unchanged by statement import and reconciliation.

**Result:** PASS in disposable PostgreSQL. This does not establish a live connection to either provider.

## 4. Shericeri Action Centre

**Implementation**
- Existing local-first Action Centre in `preview-live/index.html`.
- Recommendations use the current local merchant context and permission scope.
- Expired/near-expiry stock, low stock, declining sales, estimated loss and recorded cash movement can surface as review actions.
- Actions navigate to existing views; they do not create sales, purchases, payments, stock movements or journals.

**Simulation evidence**
- `tests/shericeri-action-centre.test.mjs` checks priority ordering, evidence-backed recommendations, permission filtering, review-only actions, four-language labels and absence of network/RPC dependencies in the rule engine.

**Result:** PASS in the application behaviour suite.

## Consolidated CI evidence

- [Forward-only migration replay — push run 49143961774](https://github.com/jadookay/ai-merchant-os/actions/runs/49143961774): all four migrations replayed in disposable PostgreSQL; schema/security assertions passed; sale-cart, two-device concurrency, FEFO, both-provider reconciliation and CSV parser tests passed; **374 Node application tests passed, 0 failed**.
- [Unified preview release gates — push run 49142841124](https://github.com/jadookay/ai-merchant-os/actions/runs/49142841124): static regression and browser offline/atomic-cache jobs passed.
- [Canonical GitHub Pages mirror sync — run 49143971998](https://github.com/jadookay/ai-merchant-os-locale-preview/actions/runs/49143971998): all **374 Node tests passed, 0 failed**; exact source app blob `441c3165f1be5033a67b37f74a5d4d599badefb6` and 1,286-key inventory were verified before mirroring.
- [Schema-only preview snapshot and disposable migration replay — run 49144619661](https://github.com/jadookay/ai-merchant-os/actions/runs/49144619661): read-only export produced a 395,230-byte schema dump (SHA-256 `1816ed8ce9f97351a6509933f1ea86922c65e9917a0b99742d126b6d04be4c3b`); all four branch migrations were applied only to disposable PostgreSQL; 45 public base tables passed RLS checks, protected RPC grants passed, no business rows were present, and the schema-only artifact was retained.
- [Latest fallback mirror sync — run 49144700489](https://github.com/jadookay/ai-merchant-os-locale-preview/actions/runs/49144700489): latest integration commit mirrored after all 374 Node tests and the dynamic 1,286-key source alignment gate passed.
- [AIBOS regression checks — current branch head](https://github.com/jadookay/ai-merchant-os/actions/runs/49142930183): passed.
- [Language review workbook build — current branch head](https://github.com/jadookay/ai-merchant-os/actions/runs/49142930145): passed after removing a stale hard-coded 1,276-key assertion; the workbook now derives its required key count from the versioned inventory.

## Boundaries and remaining validation

- All SQL fixtures were synthetic and ran only in disposable PostgreSQL 17.11.
- The browser test used the real app's IndexedDB/outbox code with a simulated Supabase response; it is not a physical-device test.
- No production database, production Edge Function, production branch, populated preview database or provider API was changed.
- No Netlify deployment was performed.
- Physical Android/Windows two-device testing, live hosted Supabase Auth/RLS negative testing, and provider-supplied MTN/Airtel statement samples remain separate validation tasks.
- Direct MTN MoMo/Airtel Money API connectivity remains an external integration dependency.
- PR #104 remains open and unmerged. No production release is authorized by this record.
