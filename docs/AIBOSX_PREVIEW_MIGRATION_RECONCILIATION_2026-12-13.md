# AIBOSX Preview Migration Reconciliation — 2026-12-13

## Scope and safety

Read-only comparison of the canonical integration branch and isolated Supabase project `hicvgrkltwkqhnioakcg`. Production was not accessed. No database schema, migration history, or business rows were changed.

Snapshot captured against canonical integration head `363044e5f5a779c86659cd13b1a1438d88c92f5d`:

- Source SQL migration files in Git: **52**
- Applied migration records reported by the isolated preview: **48**
- Matching logical migration names after stripping a leading 14-digit timestamp from both source filename stems and Supabase migration names: **39**
- Of those 39 logical-name matches, **15** also have an exact version/timestamp match; **24** have a different applied timestamp.
- Source logical names without an applied-name match: **13**
- Applied logical names without a source-name match: **9**

This corrects the earlier audit's overly strict name comparison. Supabase's migration API returns a separate applied `version` and `name`; some stored names themselves contain a leading source timestamp. Matching must therefore normalize both the source filename stem and the database name before comparing. Version differences remain important evidence and must not be silently normalized away.

The 39 logical-name matches are evidence of name correspondence only. The 24 timestamp differences still require lineage explanation. The 13/9 unmatched names require source-to-catalog reconciliation. Neither name correspondence nor feature presence proves that the exact SQL bytes in Git are the bytes historically applied.

## Logical names present in source but not in applied history

- `20261112180000_aibos_sales_favorites_audit`
- `20261112183000_aibos_merchant_team_access`
- `20261114103813_guard_void_sale_against_live_invoice_and_payment`
- `20261114162636_enforce_six_digit_shericeri_business_ids`
- `20261114163153_cap_business_ids_at_six_digits`
- `20261114170000_enable_authorized_realtime_and_register_owner_devices`
- `20261114171500_authorize_realtime_device_and_inventory_views`
- `20261114190000_enforce_six_digit_business_id_sequence_max`
- `20261114193000_allow_opening_balance_inventory_movement_for_inventory_managers`
- `20261114194000_allow_opening_balance_inventory_movement_trigger`
- `20261122090000_link_supplier_bills_to_stock_purchases`
- `20261122133807_recover_inventory_journal_workflows`
- `20261125190000_customer_credit_sales_and_pos_receipts`

## Logical names present in applied history but not in source

- `enforce_inactive_product_inventory_rules`
- `preserve_idempotent_inventory_retries`
- `allow_ordered_purchase_receipt_transition`
- `fix_ordered_purchase_receipt_product_columns`
- `post_opening_stock_journal_atomically`
- `require_finance_permission_for_opening_stock`
- `post_inventory_movement_journals_atomically`
- `recover_inventory_journal_workflows_preview`
- `customer_credit_sales_pos_receipts`

## Candidate lineage pairs — not yet proven

Catalog evidence and migration naming suggest these candidate relationships:

| Source migration | Applied migration name | Why it is a candidate |
|---|---|---|
| `20261122133807_recover_inventory_journal_workflows` | `recover_inventory_journal_workflows_preview` | Similar inventory journal recovery scope; live helper/trigger objects exist |
| `20261125190000_customer_credit_sales_and_pos_receipts` | `customer_credit_sales_pos_receipts` | Same feature scope; credit-sale and receipt objects exist |
| `20261122090000_link_supplier_bills_to_stock_purchases` | No exact applied name | Supplier-bill purchase link and validation trigger exist in catalog, but applied lineage is unresolved |

The remaining unmatched names are not mapped by guesswork. The feature-level checks below describe current catalog state, not historical migration provenance.

## Version mismatches among logical-name matches

Twenty-four logical-name matches have different source and applied timestamps. These include expense/bill migrations, purchase void/reversal migrations, payroll migrations, contractor migrations, and others. The full version/name pairs were re-read directly from the current Git tree and Supabase migration list. The difference can arise from a migration being applied under a different timestamp or re-created/renamed later; the exact historical explanation remains unverified.

The four newest security migrations have exact source/applied version matches:
- `20261213141225_revoke_anon_journal_posting_rpc.sql`
- `20261213141439_restrict_purchase_insert_to_authenticated.sql`
- `20261213142400_recover_inactive_product_sale_sync_guards.sql`
- `20261213142741_require_owner_device_session_for_rpc_access.sql`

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


## Historical clean-replay baseline gate (13 December 2026)

The full historical clean migration replay is **blocked** because the repository does not contain the pre-first-migration base schema. The earliest tracked migration, `20261112180000_aibos_sales_favorites_audit.sql`, alters existing `public.sales`, `public.products`, `public.audit_log` and `public.purchases` tables; it does not create them. The first tracked Git commit adding that migration also contains no base schema SQL. The inspected backup repository contains no database schema dump.

The successful current-state schema snapshot restore (Actions run [49125779266](https://github.com/jadookay/ai-merchant-os/actions/runs/49125779266)) does not provide the historical baseline and must not be replayed with all 52 migrations on top. A dedicated fail-closed test now prevents us from claiming a clean replay until an authoritative pre-migration schema is recovered. See [the baseline blocker audit](AIBOSX_CLEAN_MIGRATION_REPLAY_BASELINE_BLOCKER_2026-12-13.md).

Do not reset the populated preview, use production credentials, fabricate a baseline from current schema, or manually edit migration history. If the historical baseline cannot be recovered, establish a clearly labeled forward-only checkpoint from a reviewed preview schema snapshot; this will support future migration replay but will not prove the historical sequence.
