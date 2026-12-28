# AIBOSX APK15 — Offline-first engineering audit

**Release principle:** Internet connectivity is optional for core business operations. The app must not require a live server to record or inspect the business's locally available data.

## 1. Current architecture found in the APK15 source

### Local application and storage
- Android loads the bundled WebView asset at `appassets.androidplatform.net/assets/preview-live/index.html`; the first app surface is not fetched from a remote web host.
- The browser service worker caches the application shell and first-party modules and falls back to the cached shell for offline navigation.
- IndexedDB is the operational local store. It includes merchant, product, sales, expense, customer, supplier, purchase, batch, cash, accounting, invoice, bill, payment, audit, outbox and conflict stores.
- `sheriSaveSnapshot` and `sheriSaveAccountingSnapshot` persist operational and accounting snapshots. `sheriLoadLocalSnapshot` restores both before offline workspace use.
- `sheriQueue` applies/persists local changes and writes a durable outbox item before attempting any synchronization.
- Reconnect synchronization uses retry state, idempotent operations, dependency ordering and conflict records. Browser tabs use an exclusive lock to avoid duplicate sync passes.

### Offline access and security
- Previously authorized Android devices use the device-bound offline PIN path.
- Android stores the protected offline PIN/session material using the native device security bridge.
- Browser offline vault protection is origin/profile-bound WebCrypto AES-GCM with a strong passphrase; it is not equivalent to Android hardware-backed Keystore.
- Explicit sign-out requires the separate offline unlock flow; an unverified new device cannot obtain offline access merely by copying a cache.

### Accounting and reports
- The local snapshot includes chart of accounts, journal entries, journal lines, invoices, bills, payments, bank accounts, tax rates, recurring transactions, settings and audit history.
- Financial report calculations operate on the local state. Server refresh is a separate synchronization process.
- A complete cached ledger is necessary for trial balance, general ledger and audit reporting. When the ledger snapshot is incomplete, the UI must disclose the limitation rather than invent balances.
- APK15 now provisions the standard chart locally for authorized owners using stable account codes; server sync reconciles locally generated account IDs by merchant + account code.

## 2. External services — optional boundaries

| Service | Online use | Offline behaviour required |
|---|---|---|
| Supabase | Authentication, authorization revalidation, cloud records and synchronization | Previously authorized workspace and local records remain usable; queue writes for later sync |
| MTN/Airtel / eKash | Provider payment confirmation and settlement | Record pending/unverified status; never claim provider confirmation without provider response |
| Pindo / cloud speech services | Voice synthesis or recognition | Local voice bridge/device speech when installed; otherwise clearly identify unavailable voice capability |
| Cloud AI edge functions | Shericeri advanced AI, image/import extraction | Local deterministic business answers and local records remain available; cloud-only AI is an enhancement |
| CDN PDF/XLSX/PDF.js libraries | Rich document export and PDF import | Cached libraries when available; HTML/CSV and native system-print fallback must remain available offline |
| ZXing CDN | Browser barcode scanning fallback | Manual barcode entry and locally available scanner remain available |
| Cloud image generation | Product image generation | Existing images and product records remain usable; generation may wait for connectivity |
| Cloudflare Turnstile / OAuth | Anti-abuse and identity providers | No bypass of identity checks; offline unlock is limited to previously authorized devices |

## 3. Known gaps and release risks

1. First-time online account identity verification and provider-side payment confirmation cannot be performed without their respective networks. These are external trust boundaries, not local transaction dependencies.
2. The previous implementation required a synchronized chart before an offline owner could post accounting entries. This revision removes that prerequisite by seeding the standard chart locally and reconciling by account code on reconnect; automated and device validation are still required.
3. Shericeri's full generative response and cloud speech services remain network-dependent. The local business-answer path must be clearly separated from cloud AI.
4. Bank statement feeds, provider confirmations, cloud backups and cross-device server state cannot be authoritative while disconnected. Local records must be marked pending/unverified where appropriate.
5. Multi-device offline edits require conflict-aware reconciliation. No last-write-wins shortcut is acceptable for money, stock, journals or payment records.
6. The PDF/XLSX/PDF.js assets are CDN-delivered and cached for offline reuse. The document viewer should render the first PDF page for preview and defer full-page rendering until print. HTML/native print and CSV fallbacks must work when libraries are unavailable.

## 4. Four implementation and certification phases

### Phase 1 — Dependency audit
- Map every network call to a local capability or explicit online-only boundary.
- Identify startup, authentication, data, reporting, document, voice, payment and device dependencies.
- Add regression contracts so core operations cannot silently acquire new network gates.

### Phase 2 — Local-first completion
- Provision required accounting structures locally for authorized owners.
- Ensure all operational mutations commit locally before outbox synchronization.
- Ensure reports and search read local snapshots and clearly distinguish pending/unverified values.
- Keep all four languages and local assets available offline.

### Phase 3 — Performance and resilience
- Avoid remote library fallback delays when a matching library is already cached.
- Reuse library-load promises and defer multi-page PDF rendering until printing.
- Optimize IndexedDB reads/writes and avoid unnecessary startup prefetch work.
- Test repeated exports, app restarts, low-memory devices and reconnection retries.

### Phase 4 — Certification and release
- Test airplane mode after normal sign-in and after explicit sign-out/offline PIN unlock.
- Test sales, purchases, stock, customer credit, supplier balances, accounting and every financial report.
- Test receipts, PDF/CSV/XLSX fallback, print/reprint and downloads offline.
- Test app process death, device restart, encrypted backup/restore, and multi-device conflict handling.
- Verify idempotent synchronization and account-code reconciliation after reconnection.
- Release only after Android build, automated tests, emulator tests and real-device evidence pass.

## 5. Non-negotiable release rules
- No core transaction waits for a network response before being saved locally.
- No local transaction disappears because synchronization fails.
- No financial value is fabricated to make a report appear complete.
- No payment is marked provider-confirmed without provider evidence.
- No conflicting financial or stock records are silently overwritten.
- Offline mode must be visibly usable, not merely a cached login screen.
