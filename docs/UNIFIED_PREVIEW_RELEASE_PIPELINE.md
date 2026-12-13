# Unified AIBOSX Preview and Release Pipeline

## One source of truth

The canonical source remains `jadookay/ai-merchant-os`. The active isolated preview candidate is the PR #98 head branch:

`roadmap/rwanda-competitive-build-2026-12-12`

All application changes, localization packs, tests and release evidence must be committed to this source branch first. Netlify Deploy Preview #98 is a build/deployment of that Git revision; Netlify is not a second source-control repository and must not receive hand-edited files that are absent from Git.

## Preview destinations

1. **Netlify Deploy Preview #98** — automatically follows commits pushed to the PR #98 head branch while Netlify Deploy Previews and deploy credits are available.
2. **GitHub Pages fallback** — the fallback repository polls the same canonical branch every five minutes and on manual dispatch. It mirrors the app, locale packs, tests and release docs, records the exact upstream commit SHA, and publishes the mirror through Pages.

The mirror commit SHA is different from the source commit SHA because the fallback repository has its own Git history and landing page. The `SOURCE_COMMIT.txt` file records the canonical source SHA so the deployed content can be traced precisely.

## Release gates

- Existing accounting, transaction, inventory, offline outbox, synchronization, idempotency, backup-restore and security regression tests.
- Localization inventory, call-site, exception-path, document-output and placeholder checks.
- Browser failure-injection tests for atomic locale caching and offline rollback.
- Preview-only draft-language activation requires the explicit review URL flag and manifest preview policy. Production enablement remains false until human, voice, document and full release gates are approved.
- Staff phone/email PIN sign-in must preserve the existing server-side identifier verification contract.
- Cash movements retain the audited void/reversal path. A cash record must never be hard-deleted.

## Netlify credit pause

When Netlify deploy credits are exhausted, GitHub commits remain the durable source of truth and the GitHub Pages fallback can still publish. Netlify cannot be forced to deploy while its account has paused production deploys/Agent Runners. When Netlify deploy capability resumes, it should build from the latest source commit, not from manually edited dashboard files.

## Operating rule

Do not edit deployed files directly in Netlify. Make the change in the canonical Git branch, run the release gates, push the commit, then verify the Netlify deploy's source commit and the fallback's `SOURCE_COMMIT.txt` before calling the release synchronized.
