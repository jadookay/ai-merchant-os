# AIBOSX Preview Release Index — V14.5.0-rc.1

**Release line:** `release/aibosx-preview-v14-5-0-rc1`  
**Parent:** PR #96 isolated preview line, with PR #97 release index integrated  
**Environment:** isolated preview only; no production merge, deployment, database migration, or secret change.  
**Purpose:** one navigation point for integration status, release evidence, and remaining work.

> This is an integration ledger, not a statement that every open PR has been merged or every feature is release-ready. The preview is a candidate for controlled testing only.

## 1. Release navigation

| Area | Source of truth |
|---|---|
| Product direction and scope | [AIBOSX Master Product Roadmap](AIBOSX_MASTER_PRODUCT_ROADMAP.md) |
| Current source findings | [Phase 0 Baseline Audit](AIBOSX_PHASE0_BASELINE_AUDIT.md) |
| Required quality gates | [Industry Release Gates](AIBOSX_INDUSTRY_RELEASE_GATES.md) |
| Language coverage and enablement evidence | [Atomic Localization Matrix](AIBOSX_ATOMIC_LOCALIZATION_MATRIX.md) |
| Isolated backend status, migration drift and security findings | [Preview Backend Audit](AIBOSX_PREVIEW_BACKEND_AUDIT.md) |
| PR consolidation decisions | This document, section 2 |
| Real-device evidence | To be added under `docs/release-evidence/` |
| Translation completeness evidence | Required before any locale is marked complete |

## 2. Pull-request integration ledger

The working release line inherits PR #90's isolated preview baseline through PR #96. Other open PRs are candidates, not automatically safe merge units.

| PR | Subject | Current disposition | Reason / next action |
|---|---|---|---|
| #96 | Rwanda-first roadmap, AIBOSX brand, offline reliability | **Included as parent** | Current working source; draft PR; CI previously passed 277 tests. Synthetic tests are not device or live-DB proof. |
| #90 | Isolated V14.4.94 preview reconciliation | **Included as ancestor** | Deployed isolated preview baseline. PR #96 is based on its branch. |
| #61 | Classified cash flow and translations | **Present in isolated preview source** | `preview-live/index.html` already contains operating/investing/financing/unclassified cash-flow logic and locale labels. Added numeric regression fixtures to the consolidated preview test suite. Root `index.html` is not synchronized; no wholesale merge needed for this preview. |
| #48 | Income Statement / other income / stock write-offs | **Present in isolated preview source** | `preview-live/index.html` already separates sales and other income and handles inventory write-off reversals by report date. Added regression assertions and an as-of-date reversal fixture. Root `index.html` remains separate. |
| #49 | Offline accounting snapshot, tax rates, sync ordering, business insight | **Partially integrated into preview source** | Preview already has offline accounting snapshot restoration, tax-rate deduplication and ledger integrity checks. Ported the source-deletion/reversal ordering guard into `preview-live/index.html` and the complete `business_insight` handler into the Edge Function source, with regression assertions. Edge Function deployment to the isolated Supabase project and remaining PR changes/migrations are not done; do not treat this as live backend verification. |
| #51 | Decimal quantities, timestamps, multilingual layout | **Blocked pending schema proof** | Existing quantity columns include integers. Do not expose fractional quantities until the complete DB, RPC, inventory, sale, purchase, and report path is numeric-safe. |
| #37 | Staff access and atomic transaction accounting | **Partially present; DB work blocked** | Preview includes staff-access UI/base team-access migration, but the PR's atomic sale-audit, expense-posting/void and journal-sync migrations are absent from this release branch. Review migration order, grants and RLS before porting; do not treat UI presence as DB completion. |
| #8 | Sale void/accounting authorization | **Not yet integrated** | Stacked on a separate team-controls base; reconcile against the authorization rules already in the preview. |
| #7 | Permissions, PIN throttling, atomic carts | **Not yet integrated** | Stacked historical branch with overlapping migrations and UI; review against current cart-sync implementation. |
| #6 | Permissions and atomic cart sync | **Not yet integrated** | Earlier stacked revision; do not merge alongside #7/#5 without commit-level deduplication. |
| #5 | Security, offline sync, accounting blockers | **Not yet integrated** | Historical stacked release-blocker candidate; migrations need a fresh ordered review against the current schema. |
| #3 | Priority-one prelaunch fixes | **Not yet integrated** | Historical base branch; compare every change with the current preview and avoid duplicating later fixes. |
| #94 | Contractors/consultants production port | **Preview module and migrations already present** | `preview-live/contractors.js` and the three Rwanda contractor/RRA/WHT migrations are already in this isolated branch and covered by preview tests. PR #94 adds the separate root production port; no duplicate copy is needed for this preview. |
| #95 | Privacy/Terms and signup consent | **Not copied into this line** | Legal pages are explicitly review drafts with unresolved placeholders. Consent metadata is not yet an immutable audit record. Keep unpublished until reviewed and properly ported. |
| #11 | Regression coverage documentation | **Not yet integrated** | Documentation-only candidate; reconcile its claims with current actual CI and rollback-only test evidence before adoption. |

## 3. Non-negotiable integration rules

1. Keep this release line isolated from `main`, production Netlify, and production Supabase.
2. Never bulk-merge stacked or overlapping PRs. Port one bounded change at a time after comparing its base, head, migrations, and changed files.
3. Preserve sale creation, payment allocation, inventory deduction, journal posting, accounting formulas, audit history, and sync/idempotency behaviour.
4. Apply database migrations only to the dedicated preview database after checking its migration history and backup/rollback plan. No production migration is authorized.
5. Use synthetic merchant, staff, customer, product, and transaction records for tests.
6. A passing static or simulated test is not evidence of a real device, provider, or concurrent PostgreSQL test.

## 4. Atomic localization requirement

Supported product locales are **English (en), Kinyarwanda (rw), French (fr), and Kiswahili (sw)**. The three non-English locales must not be described as complete until the following atomic locale contract is implemented and verified:

- A locale is loaded and validated as a complete versioned bundle before it becomes active.
- If any required namespace, key, plural rule, or formatting resource is missing, reject the switch and retain the previous complete locale. Do not partially apply a locale.
- Do not silently fall back to English for a missing translation in a selected non-English locale. Surface a visible, actionable translation-integrity error and log only privacy-safe key/namespace diagnostics.
- All UI surfaces use the same locale source: authentication, onboarding, navigation, forms, labels, placeholders, validation, dialogs, toasts, errors, tables, reports, receipts, exports/PDFs, offline states, outbox/sync/conflicts, payroll, contractors, settings, AI Advisor, Shericeri text, voice prompts, STT/TTS status, and accessibility labels.
- Locale changes must update text, number/currency/date/time formatting, pluralization, voice locale/provider routing, offline deterministic responses, and generated documents as one transaction.
- Offline startup must use the last known complete cached bundle for that locale. If it is unavailable or invalid, retain the previous locale and explain the limitation; never silently mix languages.
- CI must test every locale against the same canonical key/namespace inventory and fail on missing keys, unresolved English fallbacks, duplicate keys, invalid placeholders, malformed plural rules, or missing RTL/Unicode-safe handling where relevant.
- Add runtime coverage counters for missing keys and fallback attempts, but do not treat counters alone as proof of natural, correct translation.
- Require human language review by fluent Kinyarwanda, French, and Kiswahili reviewers for business, accounting, legal, and voice terminology.

**Current known gap:** the current app localization/Shericeri paths are not yet atomic and Kiswahili is not fully wired. Existing locale simulations and exact-fallback counters do not satisfy this gate. This remains a release blocker.

**Current preview safeguard (V2):** English is the only enabled locale. French, Kinyarwanda and Kiswahili are visible but disabled until their complete packs pass validation. The runtime rejects incomplete locale activation, retains the previous active language, and throws on missing non-English keys rather than silently displaying English. This prevents mixed-language activation; it does not complete translation. See the Atomic Localization Matrix for exact status and evidence gates.

## 5. Release gates before device testing

- [ ] Confirm the consolidated branch includes only reviewed, compatible changes.
- [ ] Run the complete repository test suite on the final head.
- [ ] Verify all SQL migrations in timestamp order against the isolated preview schema, with no production references.
- [ ] Verify Supabase RLS, RPC grants, Edge Function authorization, and tenant isolation using test identities.
- [ ] Verify offline persistence (not memory-only fallback), outbox replay, conflict handling, and duplicate-request idempotency.
- [ ] Run accounting reconciliation fixtures for sales, voids, refunds, purchases, expenses, cash flow, balance sheet, and trial balance.
- [ ] Complete atomic localization gates for rw/fr/sw and verify English remains intact.
- [ ] Deploy the exact release candidate to an isolated Netlify preview and record its commit SHA and deployment URL.
- [ ] Perform real-device testing and attach evidence; synthetic device profiles are not physical-device tests.
- [ ] Confirm the production Supabase project and production deployment are unchanged.

## 6. Isolated preview backend status

The standalone Supabase preview project is active and contains 40 public tables (all RLS-enabled), 34 applied migrations and four active Edge Functions. It is not empty. A read-only comparison found migration-name drift between the 34 applied records and 38 SQL files in the release branch. Supabase reported no critical-severity issues, but several security/performance warnings remain, including SECURITY DEFINER grants and disabled leaked-password protection. No DB migration, grant change, Auth setting or Edge Function deployment was made. See [Preview Backend Audit](AIBOSX_PREVIEW_BACKEND_AUDIT.md) before any backend changes.

## 7. Current release identity

The parent application source still identifies itself as V14.4.100 with service-worker release V14.4.101. **Do not relabel the running application as V14.5.0 until the integrated candidate is built, tested, and deployed.** V14.5.0-rc.1 is the name of this integration workstream only.
