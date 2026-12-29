# AIBOSX Two-Device Sale-Cart Integrity — 13 December 2026

## Scope

This increment hardens the existing `public.shericeri_sync_sale_cart(jsonb,jsonb)` RPC without changing the POS transaction path, journal posting, accounting formulas, or the offline outbox format.

All implementation and database replay work is isolated to the integration branch and disposable PostgreSQL. No production database or populated preview database is modified.

## Defect reproduced

The original RPC recognized an invoice as already recorded when the merchant, transaction ID, line count, and line IDs matched. It did not compare the submitted line values with the committed server rows.

A retry could therefore reuse the same transaction and line identifiers while changing financial values (for example, the sale price) and still receive `already_recorded=true`.

The new database integration test reproduced this against the actual PostgreSQL function using synthetic merchant, owner, device-session, product, stock-movement, and opening-journal fixtures.

## Change

Migration `20261213154800_aibos_sale_cart_replay_payload_integrity.sql` is generated using `supabase migration new` and strengthens the existing RPC's idempotency branch.

An invoice replay is now accepted only when every existing line matches its submitted:
- Product, quantity, price and cost
- Customer identity and customer snapshot details
- Invoice number and transaction identity
- Payment method and credit due date
- Product snapshot and receipt note
- Original creation timestamp
- Posted/non-voided state

A same-ID replay with changed immutable business data raises:

`Sale invoice replay payload does not match the existing server record`

The existing partial-invoice rejection, deterministic product row locking, stock conflict response, inventory movement capture, sale insertion, and automatic revenue/COGS journal posting remain intact.

## Simulation gates

The disposable PostgreSQL integration suite checks:

1. A new sale-cart call commits once.
2. An exact retry in a later transaction returns `already_recorded=true`.
3. A replay with the same identifiers but a changed sale price is rejected.
4. Stock remains reconciled to inventory movements after retry.
5. Two authenticated device sessions racing for the last unit produce one committed sale and one stock conflict.
6. The winning race produces one sale movement, one revenue journal, one COGS journal, and four balanced journal lines.
7. No overselling or duplicate financial posting occurs.

The test database is restored from the pinned schema-only checkpoint and populated only with synthetic CI fixtures. This is database-level simulation evidence, not a claim of testing two physical devices or live hosted Supabase concurrency.

## Safety

- Integration branch only; PR #104 remains unmerged.
- No production Supabase SQL, migration, Edge Function, or configuration changes.
- No writes to the populated preview project.
- No Netlify deployment.
- Existing sale, payment, inventory, journal and offline-sync code paths are preserved.
- A failing integration gate blocks this increment from being considered complete.
