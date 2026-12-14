# AIBOSX Industry Release Gates

**Scope:** isolated preview only. This document defines evidence required before AIBOSX can be described as production-ready. Passing repository tests is not a certification.

- **Kiswahili is not implemented as a production locale.** The V14.5.0-rc.6 Kiswahili pack is a draft available only for isolated preview review; it is not approved for production use.

## Standards baseline (engineering alignment, not certification)

- **ISO/IEC 25010:2023** product quality model: functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability and flexibility.
- **WCAG 2.2 AA** accessibility target for web/PWA user journeys.
- **OWASP ASVS 5.0** security verification baseline for authentication, session handling, access control, input validation, data protection, logging and API boundaries.
- **OWASP MASVS** additional mobile-app security baseline when native Android packaging and device storage are introduced.
- **IFRS-based accounting integrity**: accounting outputs must reconcile to the underlying posted records and preserve traceability; local statutory tax/EBM compliance must be verified separately against current RRA requirements.
- **Privacy-by-design**: data minimization, purpose limitation, retention/deletion controls, access/export controls, incident response and documented processing obligations under applicable Rwanda data-protection law.

These are engineering targets. No ISO, WCAG, OWASP, IFRS, RRA, payment-provider or privacy certification is claimed by this document.

## Release gates

| Gate | Required evidence | Current disposition |
|---|---|---|
| Transaction integrity | Automated regression plus isolated Supabase tests for duplicate requests, lost responses, concurrency, stock conflicts, payment allocation and balanced journal posting | Partial: static tests and in-memory simulations exist; live DB concurrency/failure injection remains open |
| Offline durability | Browser reload/process termination, storage quota, unavailable IndexedDB, airplane mode, reconnect, conflict resolution and idempotent replay on supported devices | Partial: browser-level IndexedDB outbox restart/lost-response retry and localization offline/storage-failure tests pass in APK10 CI; physical-device airplane mode, process termination, quota and full replay remain open |
| Access control | Role/merchant/branch isolation tests at UI, API/RPC and database RLS layers; negative tests for cross-tenant access | Partial: runtime owner/admin/manager/staff permission tests and server-side manager-delegation checks pass; live RLS/Auth cross-tenant negative tests remain open |\n| Staff workflow | Combined responsibility presets, least-privilege access, task assignment/tracking, completion review and auditable approvals | Partial: descriptive duty presets and permission boundaries are tested; operational task assignment, tracking and staff approval workflow are not yet implemented/verified |
| Accounting | Reconciliation of trial balance, balance sheet, income statement, cash flow, subledgers and source records; decimal precision and period boundaries | Partial: customer partial repayment, overpayment rejection, offline guard and same-ID lost-response retry simulations pass; live DB concurrency and full statement/subledger reconciliation remain open |
| Localization | Complete visible-string/attribute/dialog/report/receipt/export/error/offline/voice coverage; native-language review; no silent English fallback | Preview review only: RC6 has three aligned 1,276-key draft packs, 148 dynamic translation drafts, 102 existing callsites verified and 106 exception paths traced. PR #104 CI passed the browser atomic-cache/offline failure-injection suite. Human/voice review, rendered-document verification and real-device offline recovery remain open; production enablement remains false |
| Voice | Per-locale real-device STT/TTS tests; first-text and first-audio p50/p95; playback failure, interruption, stale-turn, permission and offline tests | Blocked: synthetic timing simulation only; no measured device/provider benchmark |
| Accessibility | Keyboard-only and screen-reader journeys, focus order, labels, contrast, zoom/reflow and WCAG 2.2 AA audit | Not verified |
| Security/privacy | ASVS/MASVS control mapping, dependency review, secrets scan, threat model, data lifecycle and incident response evidence | Not verified end-to-end |
| Documents and printing | Real statement/invoice/receipt/bill exports, 58 mm/80 mm receipts and physical printer verification | Partial: browser-generated PDF/Word/Excel/CSV and both thermal receipt widths pass; physical printer output remains open |\n| Performance | Measured cold start, navigation, popup, print/save, sync and voice latency on target devices | Partial: Chromium desktop cold sign-in surface 251 ms; staff/sign-in tab changes 44.5/37.7 ms; Android and full-workflow p50/p95 remain open |\n| Compatibility | Real Android Chrome/PWA, Windows Chrome/Edge and iOS Safari matrix, including narrow screens and supported OS versions | Partial: logical nine-client simulation plus APK lint/build; Android 14 emulator and low-memory device matrix are pending; physical Itel/Windows/iOS checks remain open |
| Observability/recovery | Actionable sync/voice errors, correlation IDs, privacy-safe logs, backup/restore and support diagnostics | Partial |
| External integrations | Provider sandbox evidence, reconciliation, webhook signature/replay protection, settlement/refund handling and written provider approval | Not verified; do not claim live integration certification |
| Release operations | Reproducible build, dependency lock/audit, backup/restore rehearsal, rollback plan, release notes and explicit owner approval | Not verified |

## Localization release rule

A locale is **supported** only when all user-visible application and Shericeri paths are covered and reviewed. A fixture in a simulation, a language picker option, or a machine-generated translation is not proof of support. Until coverage and review are complete, the app must not advertise Kiswahili as production-supported. Kiswahili may be selected only in the isolated preview review mode for translation feedback. Missing translations must be measurable and visible in development/QA diagnostics; they must not be counted as successful translations.

## Voice and latency measurement rule

Record independent timestamps for microphone-ready, first user speech, recording stop, transcript-ready, first response text, TTS queue, first audio ready and first audible playback. Report p50/p95 by locale, OS/browser, device class, network condition and provider. Synthetic timings are contract tests only and must never be reported as measured latency.

## Release decision

A gate can be marked **passed** only with a reproducible test result or review artifact linked to the exact commit and environment. **Not tested**, **simulated**, **partial**, and **blocked** are not passes. Any unresolved P0 issue blocks production release. This release-gate document does not authorize merging, production deployment, migrations or production data changes.


## QA instrumentation note — localization fallback measurement
The preview localization runtime exposes `window.AIBOS_I18N.getCoverageReport()` for QA. It reports, per currently implemented non-English locale, the number of unique source strings observed, exact untranslated English fallbacks, and an exact-match coverage percentage. `resetCoverageReport()` resets the counters for a controlled QA pass. The diagnostic stores aggregate counts only and does not retain merchant text. This is a measurement aid, not a declaration of complete translation coverage: phrase-fragment substitutions may still leave mixed-language strings and must be reviewed separately.


## Atomic localization release gate

A non-English locale is not production-ready merely because a language selector or partial dictionary exists. The release candidate must include a versioned source inventory and locale pack, zero missing required keys, placeholder parity, non-empty required namespaces, matching pack/inventory versions, signed human review and signed voice review. Offline startup must use only a previously validated compatible pack. Runtime activation must validate the entire pack before mutating the active UI, voice selector or persisted preference. A failed validation must leave the current locale unchanged.

The initial V14.5.0-rc.2 inventory and draft packs are engineering baselines only. Dynamic JavaScript/server-generated strings, generated documents, full Shericeri responses and real-device voice coverage remain open. Kinyarwanda, French and Kiswahili remain blocked for production use until the full locale release gate passes. The explicit aibos_locale_review=1 flag permits draft selection only on isolated preview hosts.


## RC6 localization evidence update (13 Dec 2026 — historical snapshot)

The 1,276-key count and PR #104 references below this heading in earlier review records describe the 13 Dec snapshot only. They are superseded by the 14 Dec PR #106 evidence recorded immediately below. The release audit remains releaseReady: false: human terminology approval, voice approval, physical-device validation and remaining release gates are still open.


## RC6 release-candidate evidence update (14 Dec 2026 — PR #106)

**Validated app code head:** `86059738681ef76446bc566e6ccf77853444c63c`. **Validated Android wrapper head:** `cb23d9a8fcf95fbc237785f2a81541a14eccc6c2`. This update supersedes the 13 Dec snapshot above; it does not change the release criteria or authorize production use.

- **Canonical inventory:** 1,375 required keys. French, Kinyarwanda and Kiswahili draft packs each contain the exact 1,375-key set, with no missing, extra, empty or placeholder-mismatched entries.
- **Visible and dynamic coverage:** 531 visible static keys checked with zero missing; 276 merchant-facing dynamic candidates reconciled (173 new draft translations, 102 existing translations, one composite excluded, zero unresolved).
- **Exception paths:** 107 statically traced; zero raw merchant-facing message exposures found.
- **Rendered documents:** Chromium PDF, Word-compatible HTML `.doc`, Excel, CSV, and 58 mm/80 mm receipt-PDF simulations passed in CI. This does not establish physical-printer output or visual acceptance on physical desktop/Android devices. The Word-compatible export is HTML-based `.doc`, not `.docx`.
- **Offline behavior:** eight browser cache/offline failure-injection scenarios passed; the real app IndexedDB outbox survived browser offline reload/restart simulation. Physical-device airplane-mode, process-termination, storage-quota and full supported-device recovery remain open.
- **Review status:** the review workbook build passed. The workbench is review-only and browser-local; reviewers should export their feedback before changing browser/device. Product-owner review is not native-language sign-off. All three non-English packs remain `draft`, incomplete, and production-disabled; native terminology, in-context UI and Shericeri voice/pronunciation reviews remain pending.
- **Android preview wrapper:** `MainActivity` loads the isolated GitHub Pages fallback at `https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/`, not the stale Netlify URL. The Android build now identifies itself as version code `6`, version name `14.5.0-rc.6-preview`; Android lint and debug APK build passed on wrapper head `cb23d9a8fcf95fbc237785f2a81541a14eccc6c2`. Artifact [AIBOSX-Preview-Android-API36-Test-APK](https://github.com/jadookay/ai-merchant-os/actions/runs/49270721684) (artifact ID `16741828435`) is available until 28 Dec 2026; archive SHA-256 is `e090d14a7951f22f4c1ebbd323b2e0baa1a8871e44ec7ae9e774d9727ae2b9d1`. This is a preview-only debug APK, not a Play Store build or physical-device certification.
- **Fallback synchronization:** latest mirror run [49270791458](https://github.com/jadookay/ai-merchant-os-locale-preview/actions/runs/49270791458) succeeded. The fallback `SOURCE_COMMIT.txt` records canonical Android wrapper head `cb23d9a8fcf95fbc237785f2a81541a14eccc6c2`; the canonical and fallback `preview-live/index.html` blob SHA both equal `031e1098c972a96ce2014d174a0442287869814e`. GitHub Pages deployment [49270838269](https://github.com/jadookay/ai-merchant-os-locale-preview/actions/runs/49270838269) succeeded.
- **Preview backend:** `preview-test-fixtures` Edge Function version 4 was deployed only to isolated Supabase project `hicvgrkltwkqhnioakcg`; JWT verification remains enabled. The function now allows the GitHub Pages origin for browser preflight while retaining the old Netlify preview origin. No production Supabase project was changed.
- **CI evidence on the validated application code head:** Localization Release Gate [49270185523](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185523), review workbook [49270185822](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185822), AIBOS regression [49270185515](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185515), unified preview release gates [49270185776](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185776), application behavior simulation [49270185518](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185518), forward-only migration replay [49270185359](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185359), historical migration baseline safety [49270185505](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185505), and Android test APK [49270185519](https://github.com/jadookay/ai-merchant-os/actions/runs/49270185519) completed successfully. The schema-snapshot job in the application-behavior workflow was skipped, not passed. Cross-browser auth smoke was still running when this evidence was refreshed; its Windows Chromium job had passed.
- **Safety boundary:** PR #106 remains open, draft and unmerged. No production database, production branch or production deployment was changed. No hosted database migration was applied. Only the isolated preview Edge Function and GitHub Pages fallback preview were updated.

## Current verification gaps — APK 10 preview (14 Dec 2026)

The automated browser suite now covers browser-level offline outbox restart/lost-response retry, locale cache failure injection, and generated document/thermal receipt output. Those results do not replace the following open checks: **live DB concurrency/failure injection remains open; real browser/device recovery remains open for physical-device process termination, storage pressure and reconnect; live RLS/Auth negative tests required; no measured device/provider benchmark; logical client simulations only.** The Android emulator boot failure seen in CI was caused by the hosted runner launching QEMU with acceleration disabled without the required TCG opt-in; it is an infrastructure configuration failure, not an application sign-in result. Re-run the emulator gate after correcting the job-level environment, then collect the three device-profile artifacts before marking Android compatibility passed.


Android matrix note: the current CI matrix uses AOSP Android 14 x86_64 with 2 GB compact, 3 GB large, and 1 GB low-memory profiles. Hosted-runner software emulation is allowed up to 15 minutes to boot. Passing the matrix validates startup and recovery surfaces only, not physical-device latency or audio output.
