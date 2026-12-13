# AIBOSX Atomic Localization Release Matrix

**Release line:** V14.5.0-rc.6  
**Rule:** a non-English locale is either complete and active across the product, or unavailable. Partial activation and silent English fallback are prohibited.

## Current implementation status

| Locale | Dictionary/source status | Product activation | Shericeri text/voice | Release status |
|---|---|---|---|---|
| English (en) | Source language | Enabled | Existing English routes | Available |
| Kinyarwanda (rw) | 1,265-key versioned draft pack; 148 new dynamic drafts plus 102 existing translations reconciled | Disabled by fail-closed gate | Exception fallbacks traced; native/voice review pending | Blocked pending sign-off and runtime validation |
| French (fr) | 1,265-key versioned draft pack; key/placeholder parity checks pass | Disabled by fail-closed gate | Exception fallbacks traced; native/voice review pending | Blocked pending sign-off and runtime validation |
| Kiswahili (sw) | 1,265-key versioned draft pack; key/placeholder parity checks pass | Disabled by fail-closed gate | Full STT/TTS and native voice review pending | Blocked pending sign-off and runtime validation |

The fail-closed guard is a safety measure, not completion of localization. It prevents users from activating a partially translated interface while the language packs are being built and reviewed. Existing partial translations are retained in source for further work, but must not be represented as release-ready.

## Atomic locale bundle contract (validator and versioned offline cache implemented; runtime/device validation pending)

A language pack must be versioned and contain every required namespace. The application validates the complete pack before changing the active locale. If validation fails, the current locale remains active, the attempted locale is not persisted, and the user receives a clear message.

**Implementation status:** the V3 runtime now has a versioned manifest/pack loader that will load and validate all three locale packs before activation once a manifest is approved, preflights UI mutations, and writes pack data plus the active manifest in one IndexedDB read/write transaction. It retains a previous-manifest pointer and has a rollback transaction for activation failure. Static regression tests cover the transaction and rollback contract. Browser-level offline failure injection, cache quota/process-termination testing and physical-device verification remain outstanding. The current RC6 manifest and packs remain draft/incomplete, so rw/fr/sw cannot activate.

A successful locale switch is one coordinated change to:
- UI text, headings, navigation, labels, buttons, tooltips, placeholders and accessibility labels.
- Validation messages, confirmations, errors, toasts, loading and empty states.
- POS, inventory, suppliers, purchases, customers, expenses, payroll, contractors and team access.
- Accounting, financial statements, trial balance, cash-flow classifications, audit trails and date/time formatting.
- Receipts, invoices, statements, reports, PDFs, exports and print layouts.
- Offline status, durable-storage warnings, pending outbox, retries, conflict resolution and sync recovery.
- AI Advisor prompts, Shericeri responses, deterministic fast lanes, greetings, acknowledgements and memory-facing messages.
- Speech recognition locale, transcription status, speech synthesis locale/provider, voice diagnostics and offline voice availability.
- Number, currency, date, time, plural and locale-sensitive formatting.

## Required namespace inventory

| Namespace | Minimum coverage |
|---|---|
| core | App shell, navigation, settings, common actions |
| auth | Sign-in, onboarding, owner and staff access, validation |
| pos | Sell, cart, payment methods, credit, receipts, voids |
| inventory | Products, stock, restock, movements, adjustments, expiry |
| parties | Customers, suppliers, contacts, receivables, payables |
| purchases | Purchase entry, supplier bills, payment matching |
| finance | Cash, bank, mobile money, expenses, tax |
| accounting | Chart of accounts, journals, reversals, integrity notices |
| reports | Income statement, balance sheet, cash flow, trial balance |
| people | Team, permissions, payroll, contractors |
| offline | Storage health, queue, retry, conflict and reconnect |
| documents | Receipts, invoices, PDFs, exports and print |
| advisor | AI Advisor, insights, prompts, fallbacks |
| shericeri | Chat, memory, deterministic answers, voice and diagnostics |
| accessibility | Accessible names, labels, status announcements |
| formatting | Dates, times, numbers, currency and plural rules |

## Validation gates

1. One canonical key inventory per release, including dynamic strings and server-generated user-facing messages.
2. Build-time validation fails for missing keys, duplicate keys, unresolved placeholders, malformed plural rules, or incomplete namespace versions.
3. Runtime activation validates the complete locale bundle before changing the active locale, document language, any UI node, Shericeri selector, or persisted preference.
4. No English fallback for a selected non-English locale. Missing keys are validation errors, not translation output.
5. Offline startup uses a previously validated, version-compatible cached pack. An unavailable or invalid pack cannot be activated.
6. CI tests every namespace in rw, fr and sw, including generated content and dynamic error paths.
7. Fluent human reviewers validate Rwanda-specific commercial, accounting, tax, legal and voice terminology.
8. Real-device checks verify language switch, reload persistence, offline startup, generated PDFs, voice route and reconnect behaviour on supported Android, Windows and iOS browsers.

## Evidence required before enabling a locale

- [ ] Complete namespace inventory and key parity.
- [ ] All tests pass with zero missing required keys and zero silent fallbacks.
- [ ] Kinyarwanda/French/Kiswahili native review signed off.
- [ ] All app modules and Shericeri use the same locale source.
- [ ] Online and offline text, voice, documents and recovery flows verified.
- [ ] Locale preference survives reload without partial activation.
- [ ] Real-device evidence recorded against the exact release commit.
- [ ] Rollback to the last complete locale pack tested.

## Implementation note

The preview localization runtime uses the V3 fail-closed bundle gate. It now:
- Enables only the complete English source locale.
- Rejects incomplete Kinyarwanda, French and Kiswahili locale activation.
- Retains the active language if an incomplete language is requested.
- Validates the complete versioned bundle and rejects missing/extra keys or version mismatch before activation.
- Exposes locale status and coverage diagnostics through window.AIBOS_I18N.getLocaleStatus() and getCoverageReport().

This is deliberately restrictive until complete bundles are available. It does not mean the three non-English packs are implemented, reviewed or ready.


## V14.5.0-rc.2 engineering progress (12 Dec 2026)

The first reproducible source inventory and draft locale packs are now committed on the isolated localization branch.

| Workstream | Current evidence | Status |
|---|---|---|
| Static UI source inventory | 514 normalized static text/attribute candidates, including accessibility labels | Baseline captured |
| Existing runtime dictionary inventory | 1,009 distinct rw/fr source keys; combined inventory contains 1,088 required keys | Baseline captured; dynamic JS/server-generated strings still need a full call-site audit |
| Kinyarwanda draft pack | 1,088 inventory keys represented | Draft coverage complete against this baseline; not human-approved |
| French draft pack | 1,090 translation entries; covers the 1,088-key baseline | Draft coverage complete against this baseline; not human-approved |
| Kiswahili draft pack | 357 draft entries total, of which 354 cover baseline keys; 734 baseline keys remain missing | In progress; draft only |
| Automated release validator | Node-based inventory parity, missing-key, placeholder parity, namespace and reviewer gates | Implemented; CI integration added |
| Runtime atomic activation | Existing V2 fail-closed gate remains active | External versioned pack loading and full pre-activation validation still pending |
| Offline pack lifecycle | No complete version-compatible locale cache/rollback implementation yet | Pending |
| Shericeri voice parity | Existing English/French and partial Kinyarwanda paths remain | Per-device language, STT/TTS and voice review pending |

**Important interpretation:** zero missing keys in the current Kinyarwanda/French draft packs means only that the draft covers this v1 inventory. It is not proof that every dynamic JavaScript message, backend-generated response, PDF/print string, AI response or voice interaction has been localized. The packs remain status draft and complete false; human and voice review are not approved. The product language selector remains fail-closed for rw/fr/sw.

### Work plan 1–6

1. **Canonical inventory:** initial versioned inventory committed. Next audit expands coverage to dynamic JavaScript, Supabase/server responses, generated documents and Shericeri prompts/fast lanes.
2. **Complete language packs:** Kinyarwanda and French draft coverage completed against the initial inventory; Kiswahili draft batch two is complete. Translation terminology and missing dynamic surfaces remain.
3. **Atomic validator:** deterministic CI validator now checks inventory coverage, missing translations, placeholders, namespace coverage, pack version and separate human/voice approval. Runtime integration is still pending.
4. **Offline packs:** design and implementation remain pending; must cache only a previously validated pack and reject version mismatch without changing the active language.
5. **Cross-product testing:** static CI coverage is being added. POS, inventory, accounting, reports, documents, offline recovery, AI Advisor and Shericeri still require per-locale test evidence.
6. **Enablement:** no non-English language is enabled by this branch. A locale can be enabled only after all source surfaces, human review, voice review, offline behaviour and device checks pass together.

No production code, database, transaction logic, journal posting, formulas or synchronization behaviour was changed by this localization branch.


### Dynamic source-surface discovery (V14.5.0-rc.2)

A separate heuristic scan of inline JavaScript UI sinks has now identified **357 unique candidate strings** for human classification before they are promoted into the canonical key inventory:
- 104 dialog/confirmation candidates.
- 125 toast/status candidates.
- 21 DOM text/HTML assignment candidates.
- 1 dynamic accessibility-attribute candidate.
- 106 exception/error-message candidates.

The candidate set is stored in locales/dynamic-surface-audit.v14.5.0-rc.2.json and is intentionally marked review-required. The scan is heuristic: it can include duplicates, HTML fragments and technical exceptions, and it does not yet discover every backend-generated string, template-built response, PDF/print output or Shericeri prompt. Do not treat 357 as the total number of remaining strings. A reviewer must classify and normalize these candidates before they become required translation keys.


### Dynamic candidate triage (12 Dec 2026)

Added `locales/dynamic-surface-triage.v14.5.0-rc.2.json` as a structured companion to the heuristic scan. It accounts for all 357 discovered candidates without prematurely treating them as approved translation keys:
- 251 candidates from dialog, toast/status, DOM assignment or accessibility surfaces are retained as user-facing review candidates.
- 106 exception-message candidates require call-site/propagation review to determine whether they can reach a user or are internal diagnostics.
- All 357 remain namespace-unassigned, call-site review pending and translation-not-started. A new regression assertion prevents candidate loss or accidental promotion to reviewed/translated status.

This is an inventory-governance improvement, not a translation-completion claim. The next required step is call-site classification and namespace assignment, followed by translation and human review. Backend/RPC, generated-document and Shericeri source discovery remain separate gaps.


### Source call-site audit and Kiswahili batch 3 (12 Dec 2026)

The dynamic candidate set has now been traced against the actual `preview-live/index.html` source (10,835 lines) and assigned provisional namespaces:

- 357/357 candidates have a provisional namespace assignment across the 16 canonical namespaces.
- 351 candidates have one or more normalized literal source-line matches; 6 still require manual source tracing.
- The audit records source line references and confidence. These are evidence pointers, not a claim that full call graphs, catch/propagation behaviour or every dynamic construction have been manually reviewed.
- Exception/error candidates remain propagation-review-required. Internal diagnostics must not be added to merchant-facing packs unless a user-visible path is established.
- New evidence is stored in `locales/dynamic-callsite-audit.v14.5.0-rc.2.json` and the structured triage file. The test suite now guards candidate accounting, namespace assignment, source-line bounds and the unresolved-review status.

Kiswahili draft batch 3 adds 109 translations, taking the pack from 248 to **354/1,088** baseline keys (357 entries total, including 3 entries outside the current inventory). The pack remains `status: draft`, `complete: false`; 731 baseline keys remain untranslated and human/voice review has not started. The language remains disabled.

**Still outside this audit:** Supabase/RPC-generated messages, backend error payloads, server-side AI responses, receipt/PDF/print templates, notification providers and Shericeri prompt/voice content require separate source tracing. Provisional namespace assignment is not human approval or translation sign-off.


### Dynamic exception propagation and Kiswahili batch 4 (12 Dec 2026)

The six literal-match gaps were investigated against nearby source context:
- `confirm`: sale confirmation, import confirmation and blocked-sync retry confirmation contexts.
- `email:` and `phone:`: customer/supplier edit prompt sequences.
- `product qty unit price total`: dynamically generated sales-cart table headings.
- `remove`: cart removal action and customer-removal permission flow.
- `retry`: blocked-sync confirmation and retry-success feedback.

These fragments now have contextual source evidence, but remain unresolved as standalone translation keys until their exact UI composition is reviewed.

Added `locales/dynamic-exception-propagation-audit.v14.5.0-rc.2.json` for all 106 exception candidates. Each has source-line evidence and an explicit propagation checklist. **Propagation remains unverified**: no thrown exception is assumed merchant-visible merely because it contains readable English. The next pass must trace enclosing functions, callers and catch boundaries, then distinguish merchant-facing errors from internal diagnostics.

Kiswahili batch 4 adds 156 draft translations. The pack now has 513 entries total; **510/1,088 canonical keys are covered**, with 578 missing. Three entries are outside the current inventory and are not counted as coverage. Pack status remains draft/incomplete, with human and voice review not started.


### Kiswahili batch 5 (12 Dec 2026)

Added 98 further Kiswahili draft translations, prioritizing finance/tax, stock and inventory operations, accounting controls, staff permissions, authentication/recovery, document imports/exports and date/search labels. The pack now contains **611 entries**, covering **608/1,088** canonical baseline keys; **480 remain missing**. Three entries outside the canonical inventory are not counted as coverage. The pack remains draft/incomplete, with native human and voice review not started.


### Coverage accounting hardening (12 Dec 2026)

The locale release validator now distinguishes total pack entries from canonical inventory coverage. `translatedKeys` is the total entry count; `coveredKeys` counts valid string translations for required keys; `extraCount` reports keys outside the canonical inventory. A pack cannot pass the atomic gate with missing keys, extra keys, non-string values, placeholder mismatches or unapproved reviews. This prevents draft entries outside the controlled inventory from inflating apparent coverage.


### Preview Edge Function source audit (12 Dec 2026)

A read-only source snapshot of the four active preview Supabase Edge Functions (`advisor`, `kinya-tts`, `team-access`, `quick-service`) is now recorded in `locales/edge-function-localization-audit.v14.5.0-rc.2.json`. It captures deployed function versions, source hashes, candidate response/error line references and explicit language-control gaps. The current `advisor` and `quick-service` routes have explicit Kinyarwanda/French instructions but fall back to English for Kiswahili; `kinya-tts` is Kinyarwanda-only; `team-access` returns English server-authored validation/access messages. Candidate lines remain review-required until their client propagation is traced. No Edge Function code or database object was changed.


### Merchant-facing server message propagation and Kiswahili batch 6 (12 Dec 2026)

The preview Edge Function audit now includes client callsite evidence from `preview-live/index.html`. Confirmed merchant-visible paths include product-photo extraction (`quick-service` returns `data.error` directly into status text), AI Advisor/Shericeri generated responses, business insight reports, and team-access server errors (the client surfaces returned `data.error`/response-body error text). Kinyarwanda TTS provider details are written to Shericeri diagnostics in the inspected path, not the ordinary user-facing status. Generic English client failure messages also remain in barcode/import paths. A database RPC error for device-session revocation is another user-visible server-originated message path. Runtime and all catch-path validation remain pending.

Kiswahili draft batch 6 added 141 canonical translations. The pack now contains 752 entries total, covers 749/1,088 canonical keys, has 3 non-canonical extras and 339 missing required keys. The pack remains draft; no locale was enabled.


Kiswahili draft batch 7 added a further 129 canonical entries. Current pack count is 881 total entries, with 878/1,088 canonical keys covered, 3 extra keys and 210 missing. This is draft-only progress and is not human- or voice-approved.


### Print, receipt and generated-document audit (12 Dec 2026)

Added `locales/document-output-audit.v14.5.0-rc.2.json` after inspecting the active POS thermal receipt, invoice PDF, payment receipt PDF, supplier bill PDF, financial statement exports and inventory movement report. The active 58/80 mm receipt template has hard-coded English labels; invoice/payment PDFs also use hard-coded English; supplier bill PDF uses an English/French/Kinyarwanda helper with no Kiswahili branch; report exports and inventory movement output contain additional hard-coded labels. A legacy receipt implementation is separately marked overridden so it is not mistaken for the active template. Rendered output and printer/device validation remain pending.

Kiswahili batch 7 now covers 878/1,088 canonical keys (881 total entries, 3 extras, 210 missing). It remains draft and unapproved.


### Kiswahili baseline coverage reached (12 Dec 2026)

Kiswahili draft batch 9 plus the final exact-key correction now covers all 1,088 keys in the current v1 canonical inventory. The pack contains 1,091 entries total, including 3 non-canonical extras; canonical missing-key count is zero. This is inventory coverage only: the pack remains `status: draft`, `complete: false`, and has no human terminology or voice approval. The 1,088-key inventory itself is still a baseline and is not exhaustive: active POS receipt, PDF, report-output, backend error and other dynamic surfaces are separately inventoried and must be incorporated after contextual review.


### Preview database exception inventory (12 Dec 2026)

A read-only catalog scan of the isolated preview database found 59 functions containing `RAISE EXCEPTION` (38 public, 21 private) and 304 occurrences (221 public, 83 private). The client directly invokes 16 unique database RPC functions. The sync error helper preserves raw `err.message` and the outbox connectivity summary can display it; four immediate error paths also append raw database messages to toasts/status text. This means both actionable validation and internal integrity/reconciliation messages are potential localization surfaces. The new `locales/database-message-audit.v14.5.0-rc.2.json` records the catalog counts, RPC callsites, propagation sinks and representative categories. Internal integrity exceptions must remain diagnostic and must not be blindly translated or exposed as user instructions. No database or application runtime code was changed.


## V14.5.0-rc.6 progress reconciliation (13 Dec 2026)

This section supersedes earlier RC1–RC4 estimates above where they describe work as still pending.

| Workstream | RC6 evidence | Current status |
|---|---|---|
| Canonical inventory | 1,265 keys across the same three versioned packs; all packs have matching key sets and placeholder parity | Static coverage passes; machine-assisted drafts only |
| Dynamic strings | 251 user-facing candidates reconciled: 148 newly drafted strings plus 102 pre-existing translations; 250 unique user-facing candidates covered and one non-callsite composite excluded | Zero unresolved user-facing candidates; native semantic review pending |
| Existing callsites | 102 entries checked against source evidence; 101 exact source-callsite matches and one contextual-only candidate; all three locale values match the packs | Source-presence check complete; contextual/native review pending |
| Exception paths | 106 candidates traced through same-function/caller catches or safe localized fallbacks; zero raw merchant-facing exception exposures in the static trace | Static trace complete; runtime failure injection pending |
| Generated documents | Six active output surfaces, 75 label occurrences, 29 additional canonical keys; receipts, invoice/payment/supplier PDFs, statements and inventory movement report localized in source | Rendered PDF, thermal-printer, DOC/XLSX/CSV round-trip and native terminology checks pending |
| Offline bundle | Versioned manifest/packs, single IndexedDB read/write commit, versioned cache keys and previous-manifest rollback | Static CI contract tests pass; browser offline failure injection and device tests pending |
| Enablement | English remains the only enabled locale; all three non-English options remain disabled | Correct fail-closed state; do not enable yet |

CI evidence on the RC6 source commit: 29/29 localization release-gate tests passed and 313/313 repository regression tests passed. The static release audit reports zero missing static strings and zero missing required pack keys, but releaseReady remains false because human language review, voice review and runtime/device validation are not approved.

Safety boundary: this increment changes localized presentation strings, document labels and release metadata only. Transaction recording, payment allocation, inventory posting, journal posting, accounting formulas and outbox/sync idempotency were not changed.

## Unified application integration — 13 Dec 2026

The RC6 V3 atomic locale runtime and locale-aware document output helpers have been integrated into the newer V14.5.0 PR98 application baseline on the isolated integration branch. The integration preserves the PR98 application outside the localization/document-presentation blocks, including its financial reporting, ledger safeguards, backup-restore gate, security changes and offline synchronization code.

The locale manifest and packs remain `draft` and `complete: false`. They are selectable only on isolated preview URLs carrying `aibos_locale_review=1`; the normal app remains English-only. This is review functionality, not production language enablement.

**Source-evidence qualification:** the RC6 inventory, callsite and exception-path audits were originally captured against PR100 app blob `2501b99bc90ef4e3fed7e57559b768ee94d16ce5`. The integrated app has a different source blob. Those historical hashes are preserved, and the manifest records the integrated app hash separately. A fresh static-string, callsite and dynamic-surface reconciliation against the unified app is required before any production language enablement. Native language review, Shericeri voice review, rendered PDF/thermal receipt validation and real-device offline failure testing remain release gates.

The document output helpers intentionally read the **application UI locale**, not Shericeri's independent voice-language selector. This avoids changing voice preferences when a merchant changes the app display language.
