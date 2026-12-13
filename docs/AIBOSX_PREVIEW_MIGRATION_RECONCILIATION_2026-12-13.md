# AIBOSX Preview Migration Reconciliation — 2026-12-13

## Scope and safety

Read-only catalog comparison against isolated Supabase project `hicvgrkltwkqhnioakcg`. No production project was accessed. No business rows were modified for this audit.

At this snapshot:
- Branch SQL migration files: 48
- Applied Supabase migration records: 44
- Source filenames not found verbatim in the applied migration names: 13
- Applied migration names not found verbatim in the branch filenames: 9

The counts are not proof of schema drift by themselves. Several earlier source migrations are superseded by later migrations, and some applied records use different names/versions. Do not replay or backfill migrations solely to make the counts equal.

## Feature-level catalog checks

The following functionality from migrations whose names do not match the applied history was checked against the live preview catalog:

| Feature | Catalog evidence | Assessment |
|---|---|---|
| Sales/audit metadata | `sales.transaction_id`, `invoice_number`, `void_reason`, `voided_at`, `voided_by`, `stock_applied`; `products.favorite`; `audit_log.reason`, `actor_user_id`; `purchases.stock_applied` | Present |
| Merchant/team access | `merchant_members`, `team_login_attempts`, `merchant_device_sessions` tables | Present |
| Sale void protection | `shericeri_void_sale` checks linked invoice state and invoice payments before voiding; it reverses journals and retains sale rows | Present |
| Six-digit Shericeri IDs | `merchants_shericeri_id_six_digits_check`; sequence min 100000 / max 999999 | Present |
| Device/inventory access | `merchant_device_sessions_team_select`; `inventory_movements_cost_view_select` | Present |
| Opening-stock integrity | Private opening-stock journal helper and finance-permission check exist; opening stock is paired with journal posting | Present |
| Supplier-bill purchase link | `bills.purchase_id`; `bills_validate_purchase_link` trigger | Present |
| Inventory journal recovery | Deferred inventory-movement/journal integrity triggers and private journal recovery helpers exist | Present |
| Customer credit and receipts | Sales credit columns, `shericeri_record_customer_receipt`, and payment reclassification triggers exist | Present |

## Remaining migration-lineage work

The applied-only names include:
- `enforce_inactive_product_inventory_rules`
- `preserve_idempotent_inventory_retries`
- `allow_ordered_purchase_receipt_transition`
- `fix_ordered_purchase_receipt_product_columns`
- `post_opening_stock_journal_atomically`
- `require_finance_permission_for_opening_stock`
- `post_inventory_movement_journals_atomically`
- `recover_inventory_journal_workflows_preview`
- `customer_credit_sales_pos_receipts`

Some are represented by later source migrations with different names; the precise historical SQL lineage has not yet been reconstructed. Keep this as a release gate: produce a content/hash mapping and a clean-database replay test before any production migration plan.

## Release rule

Do not modify `schema_migrations` manually, do not mark unapplied migrations as applied, and do not replay unknown migrations. Reconcile from the actual source SQL and verified catalog state first.
