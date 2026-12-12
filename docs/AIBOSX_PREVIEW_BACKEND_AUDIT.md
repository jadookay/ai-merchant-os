# AIBOSX Isolated Preview Backend Audit

**Audit date:** 2026-12-12 (latest read-only checks approximately 18:29 local time)  
**Environment:** Supabase project aibos-feature-preview (`hicvgrkltwkqhnioakcg`) only  
**Method:** read-only project inspection, live schema/RLS/function inspection, migration-history comparison, GitHub source inspection, and current Supabase issue/advisor checks. No SQL writes, migrations, Edge Function deployments, Auth configuration changes, or production project access were performed in this audit.

## Environment health

- Project status: `ACTIVE_HEALTHY`.
- Region: `eu-central-1`.
- PostgreSQL: `17.11.0.019`.
- Public tables: 40; all 40 have RLS enabled (none currently use FORCE ROW LEVEL SECURITY).
- Applied migration records: 36.
- Active Edge Functions: `team-access` v6, `advisor` v5, `quick-service` v6, and `kinya-tts` v5.
- The isolated project is not empty. It contains schema, migration history, Edge Functions and test/business records. Do not reset or reseed it.
- The frontend preview remains connected to this isolated project, not the production project.

## Migration reconciliation

The current release branch contains 38 SQL migration files. The preview database reports 36 applied migration records.

A normalized migration-name comparison currently finds:
- 25 branch migration names with an exact corresponding applied migration name.
- 13 branch migration files with no exact same-name applied record.
- 11 applied database migration names that do not exist as files in the current branch.

The 11 database-only names divide into:
1. **Nine older migration names** that appear to be represented or superseded by later branch migrations, including the older inactive-product, retry-idempotency, ordered-purchase, opening-stock, inventory-journal recovery and customer-credit migrations. This is not yet a complete one-to-one SQL equivalence proof.
2. **Two preview-only security migrations** that are not present in the current branch source:
   - `20261212182544_harden_security_definer_anon_rpc_grants`
   - `20261212182614_pin_trigger_function_search_paths`

The SQL statements for both security migrations were recovered from the preview database's `supabase_migrations.schema_migrations` history. Their live effects were independently checked:
- The anonymous EXECUTE grants were removed from the reviewed public SECURITY DEFINER RPC surface.
- The four trigger functions flagged for mutable search paths now have `search_path = ''`.

These two migrations are present in the database history, but this audit did not apply them. Their source files still need to be added to the repository so that a future environment can be reproduced. The local Supabase CLI is not installed in the current execution environment, so I did not fabricate migration filenames or create replacement migration files outside the required `supabase migration new` workflow.

The 13 branch files without exact migration-name matches include the team-access foundation, sale-void guard, six-digit business ID rules, authorized Realtime/device access, opening-stock controls, supplier-bill/purchase linkage, inventory-journal recovery/integrity and customer-credit receipt work. Live schema checks confirm representative effects are already present under alternate migration names or newer applied migrations:
- Sales transaction/void/stock-applied fields; product favorite; audit actor/reason fields; and purchase stock-applied field exist.
- Team members, login attempts, device sessions and inventory movements exist.
- The merchant `shericeri_id` has a six-digit check constraint.
- Realtime publication includes merchant members, device sessions and inventory movements.
- Supplier bills have a unique purchase-link index.
- Inventory movement and journal source uniqueness indexes and deferred integrity triggers exist.
- Customer receipt RPC and credit-sale fields/index exist.
- Anonymous EXECUTE on `shericeri_adjust_product_stock_v2` is false.

These checks establish that the project is not missing the entire feature set simply because migration names differ. They do not replace a full SQL-effect map for every migration. Do not apply the 13 unmatched files blindly, and do not recreate the nine older migrations by name.

## Current security and performance findings

The latest Supabase issue check returned no critical-severity findings. Current warnings are:

| Finding | Current count | Interpretation |
|---|---:|---|
| SECURITY DEFINER callable by `anon` | 0 | Resolved in the live preview database |
| SECURITY DEFINER callable by `authenticated` | 30 | Expected for application RPCs only if internal authorization checks remain valid |
| Mutable function search path | 0 | Four previously flagged trigger functions now have an empty search path |
| Multiple permissive RLS policies | 65 | Policy overlap needs table-by-table access review |
| Auth RLS initialization-plan opportunities | 62 | Performance optimization opportunity |
| Leaked-password protection disabled | 1 | Remaining Auth security warning |
| Unindexed foreign keys | 13 | Informational performance findings |

The public schema currently has 158 RLS policies across 39 tables. All 40 public tables have RLS enabled. There are 53 table/command combinations with more than one permissive policy; the Supabase advisor reports 65 affected policy findings. Many overlaps combine owner policies with team-permission policies, so blanket policy deletion would be unsafe.

### SECURITY DEFINER review

The live database now reports zero public SECURITY DEFINER functions executable by `anon`. The two preview-only security migrations above explain the change. The 30 functions still executable by `authenticated` were statically reviewed for merchant/session/role gates:
- Payroll and contractor workflows check the relevant merchant permissions.
- Sale, purchase, inventory, journal and accounting RPCs use the merchant authorization helper or a private helper that performs the permission check.
- The two stock-adjustment wrappers delegate to the private stock-adjustment implementation, which checks `manage_inventory` and the additional finance permission for opening stock.
- Device-session operations check the authenticated user/session and team-management permissions.
- All reviewed public SECURITY DEFINER functions have an explicit empty search path.

This is static source inspection, not a substitute for dynamic positive and negative authorization tests with separate owner, manager, cashier and unauthorized accounts.

### Edge Function authentication note

The deployed `team-access` v6 function has `verify_jwt=false`. Its protected create/update actions manually validate the bearer token using `auth.getUser`, check active device sessions and verify owner/admin/manager permissions. The PIN-login action is intentionally public and calls service-role-only PIN verification with server-side attempt limiting. This is a deliberate custom-auth pattern, but it needs abuse/rate-limit testing and explicit negative-case verification; the function should not be treated as protected merely because the endpoint exists. The other listed Edge Functions currently require JWT verification.

### Remaining Auth setting

Leaked-password protection is still disabled. The available Supabase actions in this environment do not expose an Auth-configuration update operation. No Auth setting was changed. Enable it in the isolated preview only after checking the existing password policy and testing signup, password reset and sign-in impact.

## High-priority data-integrity finding — direct table writes

The live `sales` table has an owner `ALL` RLS policy. An authenticated merchant owner can therefore directly insert, update or delete their sales rows through the Data API, rather than using only the audited RPC workflow.

The application source has one direct sales insert and one direct sales delete path, both inside backup restoration. The restore path deletes existing sales, expenses and products, then inserts restored sales directly. The database has a sales ledger-posting trigger on INSERT, but no corresponding sales DELETE reversal trigger and no general sales UPDATE ledger-reposting trigger. The separate void guard only watches updates to the `voided` field.

Consequences that must be prevented before real merchant use:
- Deleting existing sales during backup restore can leave their original journal entries behind.
- Re-inserting restored sales can fire the ledger-posting trigger again, potentially duplicating accounting entries.
- Direct edits to sale amounts/quantities can diverge from the posted journal and stock history.
- The owner-level direct-write path can bypass the intended void/reversal workflow.

The source also has owner-level direct write policies on other financial/operational tables. In particular, `journal_entries` permits owner insert/update/delete and `journal_lines` permits owner insert. Deferred balance, inventory-source and accounting-period triggers provide important protection, but they do not by themselves prove that arbitrary direct ledger writes preserve the application's source-to-journal rules. Direct payment deletion/update and audit-log insertion also need explicit review.

**Do not fix this by simply removing all owner policies.** First reconcile every UI/import/backup call site, then move restoration to an atomic, auditable restore workflow or explicitly exclude financial transaction history from backup restore. After that, narrow direct writes on sales, payments and ledger tables to the required controlled RPCs and test the complete owner and staff workflows. Preserve the existing POS sale RPC, stock updates, payment allocation, journal posting and offline retry invariants.

## Edge Function source reconciliation

- The deployed `quick-service` v6 includes `business_insight`.
- The branch contains the corresponding handler source and tests, but the deployed function has other code differences. Do not redeploy the branch file wholesale until the entire deployed source has been reconciled.
- No Edge Function was redeployed during this audit.

## Release blockers and next actions

1. **P0 — Backup restore and ledger integrity:** redesign or disable the unsafe direct transaction restore path; prevent direct sale update/delete from bypassing void and reversal logic; add regression tests that reconcile sales, stock movements, payments and journals before/after restore.
2. **P0 — Preserve preview security migrations in source:** use the Supabase CLI's `supabase migration new` workflow to add the two already-applied security migrations to the branch; do not reapply them to the database.
3. **P0 — Authorization verification:** run authenticated and unauthorized negative-case tests for all 30 remaining SECURITY DEFINER RPCs, including owner/admin/manager/cashier boundaries and revoked device sessions.
4. **P1 — RLS policy review:** classify the 65 multiple-permissive-policy findings; preserve intended owner/team access while removing unintended bypasses.
5. **P1 — RLS performance:** optimize the 62 auth initialization-plan findings in small batches, with query-plan and role regression checks.
6. **P1 — Index review:** assess the 13 unindexed foreign keys and add only indexes justified by expected query patterns and write overhead.
7. **P1 — Auth hardening:** enable leaked-password protection in preview after signup/login impact tests.
8. **P1 — Migration/Edge Function parity:** complete the exact SQL-effect map for all 38 branch files and 36 applied records; reconcile the deployed `quick-service` v6 source before any redeployment.
9. **P1 — Live end-to-end validation:** test Auth/RLS, sale concurrency, journals, credit receipts, offline retries and device revocation against synthetic preview data.

**Status:** the isolated backend is active, the anonymous SECURITY DEFINER exposure and four mutable trigger search paths are now resolved in the live preview database, but source migration parity, direct-write ledger integrity and live end-to-end verification remain release blockers. No production database or configuration was accessed or changed.
