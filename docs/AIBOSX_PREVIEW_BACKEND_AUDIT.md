# AIBOSX Isolated Preview Backend Audit

**Audit date:** 2026-12-12  
**Environment:** Supabase project aibos-feature-preview (`hicvgrkltwkqhnioakcg`) only  
**Method:** read-only project inspection, migration inventory comparison, and Supabase issue/advisor checks. No SQL writes, migrations, Edge Function deployments, Auth configuration changes, or production project access were performed.

## Environment health

- Project status: ACTIVE_HEALTHY.
- Region: eu-central-1.
- PostgreSQL: 17.11.0.019.
- Public tables returned: 40; all 40 have RLS enabled.
- Applied migration records: 34.
- Active Edge Functions: team-access, advisor, quick-service, kinya-tts.
- Deployed quick-service version: 6; its deployed source already includes the complete business_insight mode.
- The isolated project is not empty. It contains existing schema, function deployments and test/business records. Do not reset or reseed it.

## Migration reconciliation — release blocker

The current release branch contains 38 SQL migration files, while the preview project reports 34 applied migration records. Comparing migration names (not timestamps) found:
- 9 applied migration names with no exact same-name file in this branch.
- 13 migration files in this branch with no exact same-name applied record.

Some differences may be legitimate superseding migrations or earlier naming/version changes. These counts are not a safe instruction to apply 13 files or recreate 9 migrations. Before any database deployment:
1. Map every applied migration name to the corresponding SQL effect and current schema object.
2. Identify migrations superseded by later migrations and migrations already applied under a different name.
3. Compare RPC definitions, triggers, constraints, indexes, grants and RLS policies with the exact release source.
4. Build an ordered, idempotent preview-only migration plan with a rollback/recovery procedure.
5. Apply only the reconciled delta, one migration at a time, then verify schema and application flows.

The GitHub Supabase Preview check is skipped because this branch is not associated with a Supabase Branch. That does not mean the standalone preview project is empty or unavailable.

## Supabase security/performance findings

The latest issue checks completed. No critical-severity issues were returned. Warnings include:

| Finding | Affected count |
|---|---:|
| SECURITY DEFINER functions executable by anon | 18 |
| SECURITY DEFINER functions executable by authenticated | 34 |
| Mutable function search_path | 4 |
| Multiple permissive RLS policies | 65 |
| Auth RLS initialization-plan opportunities | 62 |
| Leaked-password protection disabled | 1 |

A read-only review of sampled functions found internal checks in several sensitive paths, including merchant-permission helper checks, authenticated-session checks, and service-role-only guards. This reduces the likelihood that the linter warning alone represents an exploitable path, but it does not replace a complete function-by-function grant review.

Do not blanket-revoke EXECUTE or change RLS policies. Some RPCs are used by authenticated POS, inventory, accounting, staff-session or service-role flows. First classify each function by caller and authorization contract, then test both authorized and unauthorized calls in the isolated project.

## Edge Function status

The preview project already has active Edge Functions. The deployed quick-service function (version 6) includes business_insight. The release branch now carries the corresponding handler source and tests, but no Edge Function was redeployed during this audit because the deployed function contains other code that must be reconciled before replacing it wholesale.

## Required follow-up

- [ ] Reconcile all 34 applied migrations with the 38 branch files.
- [ ] Review the 18 anon-executable SECURITY DEFINER grants individually.
- [ ] Review the 34 authenticated-executable SECURITY DEFINER functions and permission checks.
- [ ] Resolve the 4 mutable search_path findings.
- [ ] Review overlapping permissive RLS policies for redundant or unintended access.
- [ ] Enable and verify leaked-password protection after checking the signup/login impact.
- [ ] Compare deployed Edge Function source with branch source before any redeployment.
- [ ] Run preview-only Auth/RLS, sale concurrency, journal, offline retry and device tests after reconciliation.

**Status:** preview backend is active and usable for controlled testing, but backend release verification is not complete. No production database or configuration was changed.
