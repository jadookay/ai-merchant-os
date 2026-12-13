# Unified AIBOSX Preview and Release Pipeline

This document is aligned with the current PR #104 integration branch. For the complete release sequence, safety boundaries and two-host verification rules, see AIBOSX_UNIFIED_PREVIEW_RELEASE_PIPELINE.md.

## Canonical source

- Repository: jadookay/ai-merchant-os
- Current isolated integration branch: integration/unified-preview-localization-2026-12-13
- Preview integration PR: https://github.com/jadookay/ai-merchant-os/pull/104
- Netlify target: Deploy Preview #104, when the connected Netlify integration and deploy capacity are available.
- Free fallback: https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/?aibos_locale_review=1

All changes must be committed to the canonical GitHub branch first. Netlify builds that Git revision; it does not hold a separate source commit. The fallback repository mirrors the same branch after the required source CI checks pass and records the upstream SHA in SOURCE_COMMIT.txt.

## Integrated application

The single PR #104 app combines the newer V14.5 preview baseline, the source-aligned atomic localization runtime and draft packs, and staff phone/email PIN sign-in. It preserves the accounting, transaction, inventory, offline outbox, synchronization, idempotency and backup-restore safeguards from the newer preview baseline.

## Release status

- The application and locale packs are source-aligned at 1,276 keys.
- French, Kinyarwanda and Kiswahili remain draft-only for isolated preview review.
- Native terminology/voice review, rendered document checks, live multi-device concurrency, live Supabase RLS/Auth negative tests and real Android recovery still require separate evidence.
- No production merge, production deployment or production database migration is part of PR #104.