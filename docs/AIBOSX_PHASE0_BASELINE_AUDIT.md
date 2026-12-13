# AIBOSX Phase 0 — Source Baseline Audit

![AIBOSX — Boss Your Business](../preview-live/assets/aibosx-logo.webp)


**Date:** 12 December 2026  
**Audited ref:** `reconcile/isolated-preview-v14-4-93` (isolated preview line)  
**Working branch:** `roadmap/rwanda-competitive-build-2026-12-12`  
**Scope:** read-only source inspection. No production database, secrets, deployment, Edge Function or transaction data changed.

## Confirmed source observations

### 1. Offline storage and queue

The preview's main application contains:
- IndexedDB database `shericeri_offline_v13`, schema version 14.
- Stores for merchants, products, sales, expenses, customers, suppliers, purchases, cash entries, budgets, accounts, journals, invoices, bills, payments, audit records, outbox, conflicts and Shericeri memory.
- A pending-activity panel, manual "Sync now" control and offline diagnostics.
- A durable outbox path with retry count, last error/status, last failure timestamp, next retry time and blocked state.
- Queue ordering and dependency checks for products, suppliers, customers, stock changes, purchases and sales.
- A service-worker background-sync wake-up message that asks an open application client to process the outbox.
- Online, offline, focus and visibility listeners that trigger synchronization/refresh.

### 2. Offline risks to validate before changing the queue
### 2A. Offline application boot dependency (Phase 1 finding)
- Phase 1 increment V14.4.98 also changes the central local write primitives (`sheriPut` and `sheriBulkPut`) to fail closed if IndexedDB is unavailable. The former in-memory fallback could make a business change appear saved even though it would disappear on reload. The new localized error pauses local business writes rather than silently accepting non-durable changes. This is a safety stop-gap, not a replacement for making IndexedDB reliably available on supported devices.

- The main application boot currently loads `@supabase/supabase-js` from jsDelivr with an unpkg fallback. The service worker previously cached same-origin application resources only, so a cold/offline launch could fail before the merchant reached the local IndexedDB-backed workspace if that runtime library was not already available.
- Phase 1 increment V14.4.97 adds service-worker pre-caching for both exact Supabase CDN entry URLs during installation and cache-first handling for those runtime requests. Opaque no-cors script responses are accepted because they are valid cache entries for script loading.
- This removes the recurring internet dependency for that boot-time library **after the updated service worker has installed and cached it while online**. It does not make first-time installation possible without a connection, nor does it prove that all future third-party dependencies are offline-ready.
- Verify on Android: install/update while online, confirm both runtime cache entries, force-close the browser/PWA, enable airplane mode, cold-launch, unlock an existing authenticated session and inspect locally cached business data. Then reconnect and verify safe synchronization.
- Do not claim full offline readiness until that device test and queue/recovery tests pass.


- When IndexedDB is unavailable or blocked, the application can fall back to an in-memory store. That fallback is not durable across a reload and must be clearly reported rather than described as safely persisted offline work.
- The sync processor uses a single-client busy guard. Multi-tab and multi-device coordination still need explicit tests.
- Dependency ordering and retry behaviour exist, but source inspection alone does not prove idempotency across every server RPC, trigger and operation type.
- Authentication/sign-in still requires network access in the inspected sign-in path. Existing authenticated sessions and offline operational use need separate device tests.
- Service-worker background sync wakes an open client; it is not evidence that the worker itself can safely post business transactions in the background.
- A repeated queue-count refresh appears in the successful sync path. This is a small cleanup candidate only after tests confirm it is harmless; do not change it as part of an unrelated rewrite.

### 3. Inventory and expiry

- The product form has one optional `expiry_date` field.
- This represents a product-level date, not separate expiry dates for multiple batches of the same product.
- Product save currently requires whole-number stock and reorder quantities.
- Existing opening-stock and stock-adjustment flows are connected to audited inventory/accounting paths. Batch tracking must extend those paths rather than directly changing aggregate stock or creating a second stock ledger.

### 4. Shericeri intelligence and memory

- The preview has a dedicated Shericeri experience and a long-form AI Business Insight request path.
- The client requests a complete business review using a `business_insight` mode and includes a prepared business context.
- The client has a local transcript/memory path and queues memory records for synchronization.
- Earlier development work describes a permission-scoped business context and multilingual local fallback. Those claims must be checked against the exact deployed Edge Function before relying on them.
- The current memory helper can retain summaries of prior business questions and answers. Structured business preferences, owner review/correction/deletion, retention controls and source attribution need a deliberate design.

### 5. Kinyarwanda voice

- The app contains a cross-platform `SHERICERI_VOICE_BRIDGE` contract for local STT/TTS.
- Online Kinyarwanda transcription routes to the authenticated `advisor` Edge Function using the `kinya_transcribe` mode.
- The inspected advisor function calls Pindo's Kinyarwanda STT endpoint.
- Offline Kinyarwanda input attempts to use the local bridge. If the native local STT engine is absent or fails, the user receives an unavailable message.
- The advisor function also exposes a Kinyarwanda TTS mode. This is an online provider path, not proof of a natural, low-latency offline voice on target Android devices.
- A real Kinyarwanda speech test corpus and physical-device evaluation are required before claiming accuracy or offline availability.

### 6. Payments

- The isolated preview includes POS controls for cash, MoMo and on-credit transactions.
- Provider statement import, transaction matching, duplicate statement detection, fee/reversal handling and settlement reconciliation are not established by the inspected code. Treat these as a new workstream.
- Direct MTN MoMo and Airtel Money API integration requires official credentials, provider terms and technical access.

## First implementation decisions

1. Do not replace the existing outbox or rewrite the sync worker wholesale.
2. Add tests around the current queue first: durable persistence, reload recovery, retry idempotency, dependency ordering, blocked operations, expired sessions, multi-tab and two-device conflicts.
3. Make the application explicitly distinguish durable IndexedDB persistence from memory-only fallback. Do not silently tell a merchant that an in-memory operation is safely queued.
4. Add a capability/health view for local storage and synchronization, with actionable recovery instructions.
5. For batch expiry, design a batch/lot ledger linked to the existing product and inventory movement model; confirm the actual database schema and migration history before writing migrations.
6. For payment reconciliation, begin with statement import and a review/matching ledger; never auto-create a sale from an unmatched provider row.
7. For Shericeri, establish a deterministic permission-scoped metrics layer before adding more generative features.
8. For Kinyarwanda voice, measure STT, intent extraction and TTS independently; never execute sensitive commands from an unconfirmed transcript.

## Verification still outstanding

This was a source-level audit only. It did not establish:
- Real airplane-mode / reconnect behaviour on Android.
- Persistence across browser process termination or device restart.
- Multi-tab or multi-device consistency.
- Database/RPC/trigger idempotency under repeated requests.
- Batch/expiry data integrity.
- Live MoMo/Airtel statement matching.
- Live Shericeri answer correctness against merchant records.
- Pindo STT/TTS quality, latency or current commercial terms.
- Offline local Kinyarwanda STT/TTS availability on the user's target device.

## Next task

Implement Phase 1 in small preview-only increments, starting with automated tests and durable-storage health reporting. Preserve the existing sale, payment, inventory, journal and audit paths.


## Phase 1.2 — preview database/RPC idempotency audit (2026-12-12)

Read-only inspection was performed against the isolated Supabase preview project configured in this branch (`hicvgrkltwkqhnioakcg`). No SQL writes, migrations, Edge Function deployments or production database access were performed.

### Confirmed protections

- `shericeri_sync_sale_cart` validates a single merchant/transaction/invoice identity, checks complete line identity, locks all product rows in deterministic product-ID order, checks server stock, then updates stock and inserts sale rows within one database transaction.
- Replaying an already fully recorded cart with the same line IDs returns `already_recorded=true`. A partial server invoice is rejected for reconciliation rather than silently completed.
- Inventory movement rows have a unique partial index on `(merchant_id, product_id, movement_type, source_id)` when `source_id` is not null.
- Journal headers have a unique partial source index on `(merchant_id, source_type, source_id)` for active, non-voided entries.
- `shericeri_sync_journal_batch` takes a transaction-scoped advisory lock per merchant/source, verifies existing headers and line content, and inserts only missing lines. Its behavior is materially stronger than the older `shericeri_post_journal_entry` function, which performs a read-before-insert without the same explicit race recovery.
- `shericeri_record_customer_receipt` takes an advisory transaction lock per merchant/credit-sale transaction and recognizes retries when the same payment UUID is reused.

### Gaps and risk findings

- The `sales` table has a primary key on row ID and lookup indexes for transaction ID, but no unique constraint on `(merchant_id, transaction_id)`. This is intentional for multi-line invoices, so a blanket unique constraint on transaction ID would be incorrect. The RPC currently protects normal same-product concurrency through row locks and stock preconditions; concurrent duplicate attempts with stale stock may return a stock conflict rather than an idempotent success.
- The `payments` table has a primary key on payment ID but no unique source index, which is necessary because an invoice can receive multiple partial receipts. The client receipt handler previously generated a fresh payment UUID on each click. If the server committed but the response was lost, a second click could send a new UUID and be interpreted as a new partial receipt. The existing RPC's idempotency depends on reusing the same payment UUID.
- The older `shericeri_post_journal_entry` function checks for an existing source and then inserts without advisory locking or a unique-violation recovery handler. The active offline queue uses `shericeri_sync_journal_batch`, not this older function, but remaining call sites and permissions should be reviewed before deprecation.
- `shericeri_record_customer_receipt` is online-only in the current UI; it is not part of the offline outbox. It should not be represented as an offline-capable operation until deliberately redesigned.

### Phase 1.2 client-side fix

- The customer-receipt UI now writes a pending receipt record to durable IndexedDB before calling the RPC.
- A retry for the same credit-sale invoice reuses the same payment UUID and original date/amount/method. The pending record is removed only after the server confirms success.
- If a pending receipt exists with different amount or method, the UI blocks a second receipt attempt and asks the operator to retry the original details first. This avoids creating a second payment while the first result remains unknown.
- This client change uses the existing RPC contract; no database schema, journal, payment allocation or stock logic was changed.

### Required next tests

1. Simulate a committed receipt with a lost client response, then retry using the persisted payment UUID and verify one payment and one receipt journal only.
2. Simulate a pre-commit network failure, retry with the same UUID, and verify exactly one payment and journal.
3. Attempt a different amount/method while a pending receipt exists; verify the client blocks it until the original outcome is resolved.
4. Run two-device sale tests with overlapping and non-overlapping products, same transaction identity, stale stock and interrupted responses.
5. Verify journal batch replay after partial line persistence, and ensure exact line multiset comparison remains intact.
6. Review/deprecate the legacy journal-post RPC only after checking every client, trigger and external call site.



## Phase 1.3 — two-device concurrency validation preparation (2026-12-12)

### Fresh read-only preview RPC review

The isolated preview database function `shericeri_sync_sale_cart` was re-read. Its current implementation:

1. Validates all sale lines share one merchant, transaction UUID and invoice number, and rejects duplicate line IDs.
2. Checks for an already complete invoice replay; returns `already_recorded=true` only when the existing line count and submitted line IDs match.
3. Rejects a partially existing invoice rather than filling it in silently.
4. Requires exactly one stock-check row per distinct product and verifies requested quantities match the cart lines.
5. Locks each product row with `FOR UPDATE`, in ascending product UUID order.
6. Compares the locked current server stock with the client expected stock. If stale, returns a stock conflict before changing stock.
7. Updates all checked product stocks and inserts all sale lines within the same database function transaction.

The RPC adapter in the preview UI submits the whole cart and its stock checks in one call. A returned stock conflict is written to the local conflict store rather than silently overwritten.

### Important distinction

This is a source-level audit of the current preview database function and frontend adapter. It is not a real two-device concurrency test. No test sales were inserted and no live stock was changed during this review. GitHub static regression tests cannot prove PostgreSQL lock scheduling, transaction rollback under connection loss, or behavior across two authenticated Android sessions.

### Required two-device test protocol

Use a dedicated test merchant and disposable test products only. Do not use real merchant accounts, production records or actual payment rails. Record the starting server stock and preserve screenshots/logs with test IDs.

| Scenario | Device A | Device B | Required result |
|---|---|---|---|
| Competing last unit | Queue sale for final unit while offline | Queue sale for same final unit while offline | Exactly one accepted sale; other device receives explicit stock conflict; stock never negative |
| Competing multi-unit sale | Queue 2 units from stock 3 | Queue 2 units from stock 3 | One accepted; other conflicts; final stock 1 |
| Overlapping carts | Cart includes products P1 and P2 | Cart includes P2 and P1 in reverse order | No deadlock; one or both commit only when stock preconditions remain valid |
| Same transaction replay | Submit same invoice/line UUIDs twice | Replay same outbox item after simulated lost response | One invoice only; retry returns already-recorded success |
| Different transaction IDs | Submit two distinct invoices against same product and stale stock | Submit concurrently | Row lock serializes stock checks; stale caller conflicts; no oversell |
| Partial/ambiguous response | Interrupt network after server commit | Retry unchanged outbox item | Server recognizes full replay; no duplicate sales or second stock deduction |
| Journal replay | Re-submit the same source journal batch | Re-submit from second session | One source journal; balanced lines; exact content accepted, mismatch rejected |

### Evidence to capture

- Both devices' outbox item IDs, sale transaction IDs, line IDs and stock-check payloads.
- Server sales line count grouped by transaction ID.
- Product stock before and after.
- Inventory movement count for the transaction source.
- Journal entry count and debit/credit totals for the sale source.
- Conflict records and exact user-visible messages.
- Confirmation that no test transaction reached a real payment provider.

### Release gate

Do not claim multi-device offline reliability or deploy this feature to production until every applicable scenario above passes on the isolated preview environment with two separate authenticated sessions. A failed or ambiguous test is a stop condition; reconcile records before retrying. The next engineering change should be driven by observed failures, not by adding speculative uniqueness constraints that could break legitimate multi-line invoices or partial payments.



## Phase 1.4 — simulated two-device concurrency run (2026-12-12)

Because two physical Android devices were not available, a deterministic in-memory concurrency simulator was added at `tests/two-device-sale-simulation.test.mjs`. It models the documented sale RPC contract: per-product locks acquired in sorted order, expected-stock checks under lock, atomic cart application, stable transaction/line identity for replay, and rejection of mismatched replays. It does not call Supabase and does not mutate any database records.

### Simulation results

- Competing last-unit sales: exactly one simulated commit; the other receives a stock conflict; stock remains zero, never negative.
- Competing multi-unit sales (two units each from stock three): exactly one simulated commit; the other conflicts; stock remains one.
- Reverse-order overlapping carts: deterministic lock order avoids lock-order inversion; one cart commits and the stale cart conflicts.
- Lost-response retry with same transaction and line IDs: retry returns already-recorded success; stock is deducted only once.
- Partial/mismatched replay: rejected without further stock deduction.

GitHub Actions run [48999734277](https://github.com/jadookay/ai-merchant-os/actions/runs/48999734277) passed **153 tests, 0 failures**, including the five new simulation scenarios.

### What this proves — and does not prove

This proves the simulator behaves consistently with the intended concurrency contract and that the source-level adapter checks still pass. It does **not** prove PostgreSQL row-lock scheduling, RLS/auth behavior, real network interruption timing, browser IndexedDB durability across two actual devices, or end-to-end Android behavior. A real preview database concurrency test remains a release gate. No live test sale, stock mutation, schema change or production deployment was performed.


## Phase 2.0 — full merchant lifecycle and cross-device audit baseline (2026-12-12)

### Test suite expansion

The isolated branch regression workflow previously omitted two existing suites. They are now included:
- `tests/prelaunch-static.test.mjs`
- `tests/preview-reconciliation.test.mjs`

The complete configured workflow now runs 11 test files, including baseline integrity, inline JavaScript parsing, payroll, contractors, POS payment summaries, authentication, preview baseline, two-device sale simulation, prelaunch safeguards and transaction reconciliation.

GitHub Actions run [49000849522](https://github.com/jadookay/ai-merchant-os/actions/runs/49000849522) passed **253 tests, 0 failures**.

### Merchant simulation profiles selected

The planned four-client profile set is:
1. Android owner — business setup, products, cash control, reports and Shericeri.
2. Android cashier — POS sales, customer credit, receipts, offline queue and reconnection.
3. Windows manager/accountant — purchases, supplier bills/payments, expenses, payroll/contractors, accounting and audit review.
4. iOS mobile browser — responsive navigation, forms, read-only review and basic merchant workflows.

These are logical test clients/profiles, not four real browser/device instances. Current automated tests are Node.js source/contract tests plus deterministic in-memory simulations; they do not launch Android Chrome, Windows Chrome/Edge or iOS Safari.

### End-to-end merchant journey coverage map

| Merchant journey | Existing automated evidence | Current conclusion |
|---|---|---|
| Owner registration, phone login, legal name | phone-auth and full-legal-name suites | Static contracts pass; real Auth sign-in not exercised |
| Team setup, role and permission boundaries | prelaunch-static and baseline suites | Static permission safeguards pass; live RLS/session revocation not exercised |
| Product creation and opening stock | baseline and prelaunch suites | Audited stock path assertions pass |
| Supplier, purchase order/receipt, bill matching | baseline and reconciliation suites | Source/contract assertions pass; live postings not exercised |
| POS multi-line sales, Cash/MoMo/Credit, receipts | baseline, POS summary and prelaunch suites | Static workflow checks pass; payment provider settlement not exercised |
| Offline outbox, retry, dependency ordering, reconnect | baseline and prelaunch suites | Static contracts pass; actual browser storage/network lifecycle not exercised |
| Two-device competing sales and replay | two-device simulation plus atomic RPC assertions | In-memory simulation passes; PostgreSQL race not exercised |
| Expenses, payable settlement, deletion/void controls | baseline and reconciliation suites | Static accounting assertions pass |
| Payroll and contractors | payroll and contractors suites | Static schema/workflow assertions pass; statutory filings/transfers remain external |
| Reports, ledger, cash flow, audit | baseline and reconciliation suites | Calculation/source-integrity assertions pass; no full live merchant ledger run |
| Shericeri business insight and voice | prelaunch and preview baseline suites | Source contracts pass; live AI provider, device microphone and speech quality not exercised |
| PDF receipts, invoices and supplier bills | baseline and reconciliation suites | Source-level loading/guard checks pass; generated documents not rendered in real browsers |
| Responsive navigation and language switching | baseline and prelaunch suites | Static layout/translation checks pass; real viewport/browser screenshots not captured |

### Cross-platform test matrix (planned profiles)

| Client profile | Browser/runtime assumptions to test | Test status |
|---|---|---|
| Android owner | Chrome Android, installed PWA, IndexedDB, service worker, microphone | Not run on physical device |
| Android cashier | Separate authenticated browser profile, offline/online, pending outbox | Not run on physical device |
| Windows manager | Chrome/Edge desktop, large tables, PDFs, reports, multi-tab | Not run in a browser automation runtime |
| iOS reviewer | Safari iOS, PWA limitations, responsive layout, audio fallback | Not run on physical device |

### Data safety rules for the remaining simulation

- Do not create test transactions in a real merchant account.
- Do not call live MTN MoMo/Airtel Money payment endpoints.
- Do not submit payroll, PAYE, RSSB, RRA or EBM filings.
- Do not run schema migrations or change production Supabase.
- Use synthetic merchant identities and deterministic in-memory records for simulations.
- Any real preview-database test requires a confirmed disposable test merchant and explicit test data cleanup plan.

### Current coverage boundary

The 253 passing tests are not an end-to-end browser/device certification. They combine static source assertions, JavaScript syntax checks and in-memory simulations. The app has not yet been launched in four browser instances, and no full daily merchant lifecycle has been committed to Supabase. The next safe increment is to add deterministic cross-role lifecycle simulations and identify any untested source contracts before attempting live preview database tests.


## Phase 2.2 — Shericeri multilingual voice and latency audit (2026-12-12)

### Source-confirmed existing strengths
- Microphone permission/startup, first detected speech, first audible response, TTS queue delay, provider first-audio readiness and per-language latency summaries already have diagnostic instrumentation.
- Microphone startup warms browser speech synthesis asynchronously rather than waiting for voice enumeration before requesting the microphone.
- Android microphone enumeration is diagnostic/non-blocking; desktop input selection attempts to avoid loopback/virtual devices and verifies the returned input where possible.
- Common greetings, acknowledgements, explicit farewells and common merchant questions use deterministic local fast lanes and can skip an AI round trip.
- Streaming answers use a sentence/audio queue; stale chunks from older conversation turns are rejected.
- Kinyarwanda online TTS uses a dedicated `kinya-tts` function with provider fallback (Pindo public → IjwiLab → authenticated Pindo), and captures first audio readiness and playback start.
- Kinyarwanda speech transcription has a dedicated `kinya_transcribe` mode. English and French use the generic transcription route.
- Kinyarwanda offline TTS requires an installed native voice bridge; the code deliberately does not silently fall back to a mismatched browser voice.

### Confirmed gaps and release blockers
- Shericeri's current language key maps only French, Kinyarwanda and English. Kiswahili is not recognized as a distinct language and is currently treated as English.
- The Shericeri language selector has English, French and Kinyarwanda only; there is no Kiswahili option.
- Greetings, acknowledgements, farewells, deterministic business responses and offline local answers contain explicit English/French/Kinyarwanda branches. Kiswahili coverage is absent.
- The voice STT path routes only Kinyarwanda to the dedicated recognizer; French and English share the generic route. Kiswahili recognition/locale behavior is not implemented or verified.
- Kinyarwanda TTS has a dedicated online provider route; English/French rely on browser speech synthesis. This is not proof of a consistent high-quality female voice across platforms. Voice availability, gender, naturalness and pronunciation vary by device.
- Kinyarwanda offline TTS requires a native bridge. The code reports unavailable when it is absent. Offline STT also depends on a bridge and is not guaranteed on standard browser installs.
- The current TTS speaker queue, local TTS fallback, voice selection and diagnostics need runtime failure-injection coverage for autoplay denial, unavailable language voices, delayed voice lists, provider timeout, malformed/empty audio, playback rejection, interrupted turns, duplicate chunks, and session sleep/resume.
- Current latency metrics are diagnostic instrumentation, not an observed performance result. The historical user-reported measurements (November 2026) included microphone startup around 1.4 s, first speech around 65 s, and response audio around 57.5 s; those reports are not a current benchmark and must not be represented as current measurements.
- The app must separately measure microphone-ready → first speech, recording stop → transcript, transcript → first response text, first text → first audible audio, and total turn → first audible audio. Avoid collapsing all of these into one latency figure.
- Shericeri business insights have complete-looking English/French/Kinyarwanda offline report templates, but missing data labels and some fallback strings are not consistently localized. Kiswahili report generation/fallback is absent.
- Shericeri voice diagnostic labels/status strings are largely English; this is acceptable only if diagnostics are explicitly developer-only, not if shown to merchants.

### Added automated simulation
- Added `tests/shericeri-multiclient-latency-simulation.test.mjs`.
- Exercises 9 logical client profiles × 4 language configurations (36 simulated combinations), distinct first-text and first-audio timing milestones, provider playback failure detection, stale-turn queue rejection, and source contracts for fast lanes, streaming, language routing and existing latency instrumentation.
- The simulation uses synthetic event timings. It does **not** measure real provider latency, microphone capture, speech recognition quality, audio playback, or platform-specific TTS.
- It is a regression harness and coverage map, not evidence of real-device performance or translation quality.

### Shericeri acceptance requirements before release
1. All four locales (English, Kinyarwanda, French, Kiswahili) must be explicit end-to-end voice locales: selector, recognition request, transcript language, fast-lane patterns, AI prompt, memory, response language, TTS provider/voice, offline behavior, farewell detection and diagnostics.
2. If a requested language voice/recognizer is unavailable, report the exact capability gap; never speak a different language while implying success.
3. Keep one stable pleasant female voice per language/platform where a supported voice exists; do not promise gender where the platform/provider cannot guarantee it. Preserve the user's requirement for a warm, natural, professional voice and remove spoken UI punctuation/markup without damaging natural sentence pauses.
4. Measure p50/p95 for microphone startup, first speech, STT, first text, first audio and complete turn, separately by language, OS/browser, provider and network condition. Set product SLOs only after a reproducible baseline.
5. Verify first response is immediate for greetings/acknowledgements and common merchant questions; complex analysis may take longer but must provide a quick acknowledgement/first streamed sentence.
6. Preserve the existing voice bridge, Whisper, VAD, session, AI reasoning, memory, merchant data and business workflows. Voice changes must not alter sales, inventory, accounting, journal posting or formulas.
7. Run automated failure injection and real browser/device acceptance on separate profiles before calling the experience reliable.

### Current status
Shericeri latency instrumentation and some optimization mechanisms exist, but there is no current real-device latency benchmark. The 36-combination simulation validates event ordering and failure handling in a model only. Four-language Shericeri is not complete, and no voice quality, recognition accuracy, first-response SLA or cross-platform playback certification is claimed.
