# AIBOSX clean migration replay — baseline blocker

**Date:** 13 December 2026  
**Scope:** isolated source and preview-history inspection only. No production access, database writes, migration execution, or merchant-row export.

## Finding

A complete clean replay of the historical migration directory is **not currently reproducible from this repository alone**. The repository has incremental migrations, but it does not contain the base application schema that existed before the first tracked migration.

This is a hard release gate. Do not manufacture a baseline from the current schema and then replay all historical migrations over it.

## Evidence checked

1. The current integration tree contains **52** SQL files under `supabase/migrations/`.
2. The earliest tracked migration is `20261112180000_aibos_sales_favorites_audit.sql`. Its first statements are `ALTER TABLE public.sales`, `ALTER TABLE public.products`, `ALTER TABLE public.audit_log`, and `ALTER TABLE public.purchases`. It assumes those four tables already exist; it does not create the base tables.
3. That migration's first tracked Git commit is `76e11bf3faeeae697bd7455eef94b260bc5697fd` (14 November 2026). The associated backend introduction commit `27c4d263729b05e3e01d99b2f090eecd6866781f` adds the team-access/inventory migration and Edge Function source, but no base schema SQL.
4. The backup repository `jadookay/ai-merchant-os-backups` currently contains the production app HTML and Edge Function source archive; its inspected tree has no SQL schema baseline or database dump.
5. The isolated preview reports **48** applied migration records. Its earliest recorded version is `20261121195408`, later than the first tracked source migration timestamp. The applied records therefore do not provide a complete, one-to-one record of the original schema creation.
6. The current source-to-history reconciliation gives 39 logical-name matches, 24 timestamp mismatches among those matches, 13 source-only names and 9 applied-only names. These counts describe naming correspondence, not proof that historical SQL bytes match.
7. A current preview schema-only export was successfully loaded into disposable PostgreSQL and passed the catalog/access-control assertions in Actions run [49125779266](https://github.com/jadookay/ai-merchant-os/actions/runs/49125779266). That is a **current-state schema snapshot test**, not a pre-migration baseline and not a replay of the 52 migrations.

## Why replaying now would be unsafe or misleading

The first migration fails on an empty database because the assumed base tables do not exist. Conversely, applying the historical migrations on top of the current preview schema would be invalid: many of their changes already exist, and this would test duplicate application rather than clean replay.

The previous schema-restore workflow is not a valid substitute. It reads a production-named secret, refers to an expired artifact, expects an empty preview, and asserts an obsolete 27-table schema. It remains unused.

## Required authoritative baseline

The missing input is a schema-only export of the actual application schema **immediately before the first tracked migration was applied**, or an authoritative source-controlled base schema that can be proven to represent that state.

Acceptable evidence must include:
- The source project/ref and capture timestamp.
- The exact schema list and PostgreSQL version.
- A SHA-256 checksum.
- DDL only; no merchant/business rows, Auth users, secrets, or credentials.
- A review of required extensions, roles, Auth references and platform-managed objects.
- A disposable replay showing the baseline loads before applying the historical migrations.

Do not use a present-day preview or production schema dump as if it were this historical baseline. Do not use a production secret, reset the populated preview, edit `schema_migrations`, or mark unknown migrations as applied.

## Safe path forward

1. Recover the pre-migration schema-only baseline from an authoritative backup/export or source-control artifact.
2. Review and checksum it; retain it as a clearly named baseline artifact.
3. Load it into disposable PostgreSQL with documented Supabase-compatible platform stubs.
4. Apply each of the 52 source migrations in timestamp order, one at a time, recording the first failing migration and its exact error.
5. Reconcile every applied-only/source-only migration and timestamp mismatch against the historical SQL or database audit trail. Do not map by similar names alone.
6. Compare the final replayed catalog to the isolated preview's schema snapshot: tables, columns, constraints, indexes, policies, functions, triggers, grants, and extensions.
7. Run the existing accounting, inventory, two-device, backup-safety, auth and offline simulations against the replayed disposable schema.

If the historical baseline cannot be recovered, document the limitation and establish a **new forward-only baseline checkpoint** from a reviewed current preview schema snapshot. That would make future migrations reproducible from the checkpoint onward, but it would not retroactively prove the historical 52-migration replay.

## Current status

- Current preview schema snapshot restore: **PASS**.
- Application behaviour simulations: **PASS**.
- Full historical clean migration replay: **BLOCKED — authoritative pre-migration baseline missing**.
- Production and populated preview: **unchanged by this audit**.
