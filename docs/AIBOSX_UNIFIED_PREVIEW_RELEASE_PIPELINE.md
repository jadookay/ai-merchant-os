# AIBOSX unified preview release and synchronization policy

## Single source of truth

The isolated release candidate is maintained in the main repository on the integration branch and, after acceptance, the roadmap preview branch. Do not make untracked edits only in the Netlify dashboard. Every code/configuration change must first be committed to GitHub.

## Two preview hosts

1. **Netlify Deploy Previews** are produced by the existing GitHub integration for the pull request. The two connected Netlify sites must both report a successful Deploy Preview status for the same source commit.
2. **GitHub Pages fallback** is maintained in `jadookay/ai-merchant-os-locale-preview`. Its scheduled workflow checks the unified source branch every five minutes, mirrors the application, locale packs and release evidence, and deploys Pages only when tracked content changes.

Netlify is a build/deployment target, not a second Git repository. The source commit SHA is the common release identity. The fallback mirror commit is a synchronization commit and records the exact upstream source SHA in `SOURCE_SNAPSHOT.md`.

## Required release sequence

1. Commit changes to the isolated integration/release branch.
2. Run the AIBOS regression, localization release, document-render and offline browser-failure tests.
3. Wait for both Netlify Deploy Preview status checks to succeed on that exact commit.
4. Wait for the fallback synchronization workflow to mirror that source SHA and for its GitHub Pages deployment to succeed.
5. Compare the active application and locale-pack files across the source branch and fallback before calling the preview synchronized.
6. Only then mark the preview release verified. Do not merge the preview branch into production `main` or run production deployment as part of this process.

## Safety

- The current PR98/PR100 work is preview-only. No production merge, deployment, or production Supabase migration is authorized by this policy.
- The preview uses the dedicated preview Supabase project. Production credentials and customer data must never be mirrored to GitHub Pages.
- Supabase migrations and Edge Function source retained in the fallback repository are reference-only; GitHub Pages does not deploy or apply them.
- Financial transaction recording, payment allocation, inventory posting, journal posting, accounting formulas, offline outbox, synchronization and idempotency are protected regression areas.
- French, Kinyarwanda and Kiswahili remain draft-only and can be selected solely through the isolated preview review flag until all release gates are passed.

## Operational limitation

The fallback workflow polls on a five-minute schedule, so the mirror is near-real-time rather than instantaneous. Netlify Deploy Previews are triggered by GitHub commits through the existing connected sites. If either Netlify status is missing or fails, or the fallback does not mirror the same upstream source SHA, the release is not considered synchronized.
