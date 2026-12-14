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
| Offline durability | Browser reload/process termination, storage quota, unavailable IndexedDB, airplane mode, reconnect, conflict resolution and idempotent replay on supported devices | Partial: PR #104 browser atomic-cache/offline failure-injection CI passes; real browser/device recovery remains open, including real-device recovery, storage-quota/process-termination and full outbox replay tests |
| Access control | Role/merchant/branch isolation tests at UI, API/RPC and database RLS layers; negative tests for cross-tenant access | Not certified: live RLS/Auth negative tests required |
| Accounting | Reconciliation of trial balance, balance sheet, income statement, cash flow, subledgers and source records; decimal precision and period boundaries | Partial: existing regression coverage; independent accounting review and broader fixture reconciliation required |
| Localization | Complete visible-string/attribute/dialog/report/receipt/export/error/offline/voice coverage; native-language review; no silent English fallback | Preview review only: RC6 has three aligned 1,276-key draft packs, 148 dynamic translation drafts, 102 existing callsites verified and 106 exception paths traced. PR #104 CI passed the browser atomic-cache/offline failure-injection suite. Human/voice review, rendered-document verification and real-device offline recovery remain open; production enablement remains false |
| Voice | Per-locale real-device STT/TTS tests; first-text and first-audio p50/p95; playback failure, interruption, stale-turn, permission and offline tests | Blocked: synthetic timing simulation only; no measured device/provider benchmark |
| Accessibility | Keyboard-only and screen-reader journeys, focus order, labels, contrast, zoom/reflow and WCAG 2.2 AA audit | Not verified |
| Security/privacy | ASVS/MASVS control mapping, dependency review, secrets scan, threat model, data lifecycle and incident response evidence | Not verified end-to-end |
| Compatibility | Real Android Chrome/PWA, Windows Chrome/Edge and iOS Safari matrix, including narrow screens and supported OS versions | Partial: logical client simulations only |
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


## RC6 localization evidence update (13 Dec 2026)

The unified PR #104 integration now has a source-aligned 1,276-key canonical inventory and matching Kinyarwanda, French and Kiswahili draft packs. On the current PR #104 head, regression, localization release, review-workbook, static, browser offline/atomic-cache, browser smoke and Windows Chromium checks passed. The release audit still returns releaseReady: false by design: human terminology approval, voice approval, rendered-document verification and real-device offline recovery remain open. The three non-English packs are selectable only through the isolated preview review flag; production enablement remains false. See locales/dynamic-surface-reconciliation.v14.5.0-rc.6.json and locales/manifest.v14.5.0-rc.6.json for the exact evidence and remaining gates.
