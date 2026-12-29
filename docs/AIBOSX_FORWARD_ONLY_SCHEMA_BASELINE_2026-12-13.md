# AIBOSX Forward-Only Schema Baseline — 2026-12-13

## Status

A forward-only schema checkpoint has been captured from the isolated Supabase preview and restored successfully into a disposable PostgreSQL 17.11 database. This is a reproducible starting point for future incremental migration simulations. It is **not** evidence that the historical migration chain can be replayed from the original pre-migration state.

## Snapshot identity

- Baseline type: forward-only preview checkpoint
- Source repository: `jadookay/ai-merchant-os`
- Integration branch head represented in the captured tree: `d8ada5b228c0269bfcef9179a2768aa59819b6c6`
- Workflow manifest source commit: `9c2edd58a217fb377d7cd1edfcb39911e84d582b` (GitHub synthetic PR merge ref)
- Workflow event branch: `104/merge`
- Source Supabase project: `aibos-feature-preview` (`hicvgrkltwkqhnioakcg`)
- Captured at: `2026-12-13T15:25:39Z`
- Included schemas: `public,private`
- Excluded: business table rows and managed Supabase system schemas
- SQL file size: 395,230 bytes (8,515 lines)
- SHA-256: `1816ed8ce9f97351a6509933f1ea86922c65e9917a0b99742d126b6d04be4c3b`

## Artifact retention

- GitHub Actions run: [49127450416](https://github.com/jadookay/ai-merchant-os/actions/runs/49127450416)
- Artifact ID: `16682090946`
- Artifact name: `aibosx-forward-only-schema-baseline-9c2edd58a217fb377d7cd1edfcb39911e84d582b`
- Artifact digest: `sha256:16f44f01ff3d0a31bbfb99d6b280bc91c79eec5532fdcc5807363b9c7a267686`
- Retention expiry: `2027-03-13T15:24:13Z`

Download the artifact from the run's Artifacts section before the expiry date if a longer-term archive is needed. The artifact contains `preview-schema.sql` and `preview-schema-baseline-manifest.txt`.

## Verification performed

- Preview connection guard confirmed the source project ref is the isolated preview project; no production fallback is permitted.
- Export was schema-only; no `COPY` or `INSERT INTO` row-data statements were present.
- Credential-pattern scan found no URL, password, token, private-key, or API-key literals in the SQL snapshot. References to the Postgres `service_role` are role/grant identifiers, not credentials.
- Snapshot restored successfully in a disposable PostgreSQL 17.11 database.
- Catalog, access-control, and empty-data assertions passed.
- Application-behaviour simulations passed on the same source commit.

## Automated forward-only migration gate

The workflow `.github/workflows/forward-only-migration-replay.yml` restores this exact pinned artifact into disposable PostgreSQL and replays only migration files newly added after the checkpoint source commit `d8ada5b228c0269bfcef9179a2768aa59819b6c6`.

- It verifies the artifact manifest and SQL SHA-256 before restore.
- It refuses to proceed if the checkpoint commit is not an ancestor of the tested source.
- It rejects modification, deletion, or rename of any pre-checkpoint migration.
- It rejects newly added migration timestamps at or before `20261213142741`.
- It applies new migration files in timestamp order to the disposable database only.
- It reruns schema, RLS, financial RPC privilege, empty-business-data, and application-behaviour simulations.
- It does not connect to Supabase, edit `schema_migrations`, or deploy anything.

The baseline artifact is retained for 90 days from its capture. Refresh and repin the baseline before expiry if it remains the active checkpoint.

## Automated forward-only migration gate

The workflow `.github/workflows/forward-only-migration-replay.yml` restores this exact pinned artifact into disposable PostgreSQL and replays only migration files newly added after the checkpoint source commit `d8ada5b228c0269bfcef9179a2768aa59819b6c6`.

- It verifies the artifact manifest and SQL SHA-256 before restore.
- It refuses to proceed if the checkpoint commit is not an ancestor of the tested source.
- It rejects modification, deletion, or rename of any pre-checkpoint migration.
- It rejects newly added migration timestamps at or before `20261213142741`.
- It applies new migration files in timestamp order to the disposable database only.
- It reruns schema, RLS, financial RPC privilege, empty-business-data, and application-behaviour simulations.
- It does not connect to Supabase, edit `schema_migrations`, or deploy anything.

Initial automation verification:
- Push run: [49128288497](https://github.com/jadookay/ai-merchant-os/actions/runs/49128288497) — passed.
- Pull-request run: [49128293945](https://github.com/jadookay/ai-merchant-os/actions/runs/49128293945) — passed.
- Latest smoke-enabled push run: [49128471970](https://github.com/jadookay/ai-merchant-os/actions/runs/49128471970) — passed.
- Latest smoke-enabled pull-request run: [49128477694](https://github.com/jadookay/ai-merchant-os/actions/runs/49128477694) — passed.
- Newly added migrations detected in this validation: 0 (no new migration files had been introduced since the checkpoint).
- Disposable migration-file executor smoke test: passed; created, queried, and removed its isolated test schema.
- Schema/access-control assertions: 40 public tables, all with RLS; required financial RPCs and grants passed; no public business rows.
- Application simulations: 149 passed, 0 failed.

The baseline artifact is retained for 90 days from its capture. Refresh and repin the baseline before expiry if it remains the active checkpoint.

## How to use this checkpoint

1. Restore the artifact into a new disposable PostgreSQL 17.11 database using the checked-in simulation bootstrap for the minimal Supabase roles, auth stubs, and required extensions.
2. Treat the restored schema as the starting state for new migrations created after this checkpoint.
3. Run each future migration against that disposable baseline and run the application regression, accounting, inventory, offline/sync, and authorization simulations.
4. Do not replay the existing historical migration set over this snapshot; the snapshot already contains the preview's current schema state.
5. Do not use this artifact to reset or overwrite the populated preview project or production.

A future Supabase CLI migration-history reconciliation strategy for brand-new environments remains a separate engineering task. This checkpoint does not silently mark historical migrations as applied and does not modify `supabase_migrations.schema_migrations`.

## Safety boundaries

- No migration was applied to the populated preview during capture.
- No production database, function, or deployment was changed.
- The original historical clean replay remains blocked until an authoritative pre-first-migration baseline is recovered.
- This checkpoint does not certify the historical sequence or replace a historical baseline.
