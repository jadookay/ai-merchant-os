# AIBOSX Preview Migration Reconciliation — 2026-12-13

## Scope and safety

Read-only comparison of the canonical integration branch and isolated Supabase project `hicvgrkltwkqhnioakcg`. Production was not accessed. No database schema, migration history, or business rows were changed.

Snapshot captured against canonical commit `4b220e71c4a9f33ffdf09f621bd2f1491a7f10d0`:

- Source SQL migration files in Git: **52**
- Applied migration records reported by Supabase: **48**
- Exact filename-stem/name matches (ignoring timestamp): **33**
- Source migration names without an exact applied-name match: **19**
- Applied migration names without an exact source-name match: **15**
- The four newest security migrations (20261213141225, 20261213141439, 20261213142400, 20261213142741) are present in both source and applied history.

These are inventory comparisons, not proof of schema drift. A migration may have been renamed, consolidated, applied under a different timestamp, or represented by a later migration. The four-record difference is not a reason to replay or backfill anything.

## Exact-name matches

The 33 exact-name matches establish that the corresponding migration name exists in both source and applied history. They do **not** establish that the applied SQL bytes equal the current Git file bytes. The migration API returns version/name metadata, not the historical SQL body. Therefore an exact SQL content/hash comparison cannot be claimed from this source alone.

## Unresolved source names

The following 19 source migration filenames do not have an exact same-name record in the preview's applied migration list:

- `20261112180000_aibos_sales_favorites_audit.sql`
- `20261112183000_aibos_merchant_team_access.sql`
- `20261114103813_guard_void_sale_against_live_invoice_and_payment.sql`
- `20261114162636_enforce_six_digit_shericeri_business_ids.sql`
- `20261114163153_cap_business_ids_at_six_digits.sql`
- `20261114170000_enable_authorized_realtime_and_register_owner_devices.sql`
- `20261114171500_authorize_realtime_device_and_inventory_views.sql`
- `20261114190000_enforce_six_digit_business_id_sequence_max.sql`
- `20261114193000_allow_opening_balance_inventory_movement_for_inventory_managers.sql`
- `20261114194000_allow_opening_balance_inventory_movement_trigger.sql`
- `20261122090000_link_supplier_bills_to_stock_purchases.sql`
- `20261122133807_recover_inventory_journal_workflows.sql`
- `20261125120000_rwanda_payroll_foundation.sql`
- `20261125123000_restrict_payroll_workflow_writes.sql`
- `20261125130000_rwanda_future_pension_rates.sql`
- `20261125140000_rwanda_payroll_run_workflows.sql`
- `20261125170000_payroll_compensation_history.sql`
- `20261125180000_rwanda_payroll_statutory_payments.sql`
- `20261125190000_customer_credit_sales_and_pos_receipts.sql`

## Unresolved applied names

The following 15 applied records do not have an exact same-name source file:

- `enforce_inactive_product_inventory_rules`
- `preserve_idempotent_inventory_retries`
- `allow_ordered_purchase_receipt_transition`
- `fix_ordered_purchase_receipt_product_columns`
- `post_opening_stock_journal_atomically`
- `require_finance_permission_for_opening_stock`
- `post_inventory_movement_journals_atomically`
- `recover_inventory_journal_workflows_preview`
- `customer_credit_sales_pos_receipts`
- `20261125120000_rwanda_payroll_foundation`
- `20261125123000_restrict_payroll_workflow_writes`
- `20261125130000_rwanda_future_pension_rates`
- `20261125140000_rwanda_payroll_run_workflows`
- `20261125170000_payroll_compensation_history`
- `20261125180000_rwanda_payroll_statutory_payments`

Several pairs are plausible equivalents based on their names (for example, payroll records with an embedded source timestamp, or the customer-credit migration with a slightly different name). Those are **candidate mappings only** until SQL content and schema effects are compared. Do not treat name similarity as proof.

## Feature-level catalog checks

The following functionality was checked against the live preview catalog in the earlier read-only audit:

| Feature | Catalog evidence | Assessment |
|---|---|---|
| Sales/audit metadata | `sales.transaction_id`, `invoice_number`, `void_reason`, `voided_at`, `voided_by`, `stock_applied`; `products.favorite`; `audit_log.reason`, `actor_user_id`; `purchases.stock_applied` | Present |
| Merchant/team access | `merchant_members`, `team_login_attempts`, `merchant_device_sessions` tables | Present |
| Sale void protection | `shericeri_void_sale` checks linked invoice state and invoice payments before voiding; reverses journals and retains sale rows | Present |
| Six-digit Shericeri IDs | `merchants_shericeri_id_six_digits_check`; sequence min 100000 / max 999999 | Present |
| Device/inventory access | `merchant_device_sessions_team_select`; `inventory_movements_cost_view_select` | Present |
| Opening-stock integrity | Private opening-stock journal helper and finance-permission check exist; opening stock is paired with journal posting | Present |
| Supplier-bill purchase link | `bills.purchase_id`; `bills_validate_purchase_link` trigger | Present |
| Inventory journal recovery | Deferred inventory-movement/journal integrity triggers and private journal recovery helpers exist | Present |
| Customer credit and receipts | Sales credit columns, `shericeri_record_customer_receipt`, and payment reclassification triggers exist | Present |

Catalog presence proves that these objects exist in the current preview. It does not prove the exact historical migration that created them, nor does it prove that a clean replay from an empty database succeeds.

## Required next verification — simulation, not assumption

Before any production migration plan:

1. Obtain a fresh, versioned schema-only baseline from the isolated preview (no business rows and no production credentials).
2. Build a disposable PostgreSQL/Supabase-compatible test database from that baseline.
3. Reconstruct the intended migration order from the actual source SQL and verified applied-history evidence. Do not invent missing historical SQL or alter migration history to force a match.
4. Replay the candidate sequence in the disposable database, stopping on the first SQL error.
5. Run post-replay catalog assertions for tables, columns, indexes, constraints, triggers, RLS policies, grants, and function definitions.
6. Run behaviour simulations for sale posting, duplicate/offline retry, purchase receipt, stock adjustment, sale void/reversal, journal balance, customer receipt, and owner/staff/device-session authorization.
7. Compare resulting catalog/function definitions with the isolated preview. Publish the exact commands, test output, and any remaining differences.

**Simulation boundary:** the current 52/48 inventory comparison and catalog checks are verified observations. A clean migration replay has **not** yet been executed. No claim of successful replay should be made until the disposable-database run and assertions pass.

## Release rule

- Do not modify `schema_migrations` manually.
- Do not mark unapplied migrations as applied.
- Do not replay unknown migrations on the populated preview or production.
- Do not use the populated preview as a disposable simulation database.
- Keep the mismatch as a release gate until source-to-applied lineage and clean replay are demonstrated.

## Backup and restore safety audit — refreshed snapshot

- The app-level JSON backup importer in both `index.html` and `preview-live/index.html` remains intentionally paused. Static regression tests reject direct delete/insert restoration of sales, expenses, products, journal entries, or journal lines.
- The preview database currently has 40 public base tables, all 40 with RLS enabled; it has no private base tables and no application backup/restore/import RPCs.
- The schema-only restore workflow is not runnable against the current preview state: its preflight requires an empty public/private application schema, while this preview already has 40 public tables. Its post-import assertions are pinned to an older 27-table / 138-policy schema.
- The schema restore workflow references Actions run `44921545179`, but that run currently exposes zero retained artifacts. The export workflow sets artifact retention to one day, so the hard-coded artifact reference expires.
- That workflow imports schema only, not business rows, and targets `PREVIEW_DB_URL`; it is not a safe substitute for transactional merchant-data backup restoration.

Do not run the current schema-restore workflow against the populated preview project. Do not enable app-level restore until a server-side atomic restore design proves preservation of sales, payments, inventory movements, journal entries, and audit history using disposable fixtures.
