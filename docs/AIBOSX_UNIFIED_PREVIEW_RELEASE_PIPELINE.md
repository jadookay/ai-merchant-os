# AIBOSX unified preview release and synchronization policy

## Single source of truth

The canonical application source is jadookay/ai-merchant-os, on the isolated PR #106 isolated preview branch (`feature/rendered-document-validation-ci-2026-12-14`) until it is accepted into the roadmap preview branch. Every application, localization, test and configuration change must be committed to this GitHub source before deployment. Do not hand-edit deployed Netlify files.

## Preview destinations

1. **Netlify Deploy Preview(s)** are deployment outputs of the canonical Git commit through the configured Netlify-GitHub integration. Every connected Netlify site expected to serve this app must report a successful Deploy Preview for the same source commit. Netlify is not a second Git repository; there is no separate Netlify commit.
2. **GitHub Pages fallback** is maintained in jadookay/ai-merchant-os-locale-preview. Its scheduled workflow checks the canonical isolated preview branch every five minutes, requires the source CI gates to pass, validates exact app/manifest/inventory/pack alignment, mirrors the application and release evidence, and triggers Pages deployment when content changes.

The canonical source commit SHA is the release identity. The fallback has its own Git history, so its mirror commit SHA differs; SOURCE_COMMIT.txt records the exact upstream source commit, tree and application blob SHA.

## Required release sequence

1. Commit changes to the isolated integration/release branch.
2. Require successful AIBOS regression, localization release, review-workbook, document-render, cross-browser and offline atomic-cache tests on that exact source commit.
3. Verify successful Netlify Deploy Preview status from every connected Netlify site expected to serve the app. If a status is absent, the Netlify deployment is unverified—not assumed successful.
4. Wait for the fallback workflow to mirror that same source commit and for the GitHub Pages deployment to succeed.
5. Compare the application and locale-pack blob SHAs between canonical source and fallback.
6. Only then mark the two-host preview release synchronized. Do not merge the preview branch into production main or run production deployment as part of this process.

## Safety

- PR #106 is preview-only. No production merge, deployment, or production Supabase migration is authorized by this policy.
- The preview app references the dedicated preview Supabase project, not production. Production credentials, service-role keys and customer data must never be mirrored to GitHub Pages.
- Supabase migrations and Edge Function source retained in the fallback repository are reference-only; GitHub Pages does not deploy or apply them.
- Financial transaction recording, payment allocation, inventory posting, journal posting, accounting formulas, offline outbox, synchronization, idempotency and backup-restore safeguards are protected regression areas.
- French and Kinyarwanda are selectable only in the isolated preview/Android review build through the explicit `aibos_locale_review=1` flag, and remain review-only drafts. Kiswahili remains disabled in this APK pending approval. Production enablement remains false until human, voice, document and full release gates are approved.

## Operational limitations

- The fallback polls every five minutes, so it is near-real-time rather than instantaneous. It mirrors only after required source CI checks pass.
- Netlify Deploy Previews depend on the connected Netlify Git integration and available deploy capacity. If Netlify credits pause deployment, GitHub Pages remains the free fallback; the release must not be described as synchronized on Netlify until its deployment is verified.
- A Netlify deployment is a build of a Git commit, not a second commit. If an emergency dashboard-only change is made, export and commit that change to the canonical repository before the next release.

## Android preview candidate — 14 December 2026

- Package identity: `rw.jadookay.aibos.preview` (separate from the production Play Store package).
- Candidate version: `14.5.0-rc.6-preview.3`, Android version code `8`.
- Launch target: the GitHub Pages isolated preview with the explicit `aibos_locale_review=1` flag.
- Enabled review languages: English, French and Kinyarwanda. Kiswahili remains disabled in this APK pending approval.
- Authentication boundary: this APK remains connected to the isolated preview Supabase project. Native Supabase phone-provider login is disabled there; the app uses phone/password preview accounts. Existing production trial accounts and entitlements are not copied into this environment.
- Evidence required before wider distribution: successful Android lint/build, regression and offline simulations, browser authentication checks, and a real-device sign-in plus close/reopen test. CI simulations do not substitute for physical Android verification.
