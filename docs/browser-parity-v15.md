# AIBOSX V15 browser parity requirements

Status: implementation in progress; not yet certified. Browser-native offline vault, core module pre-cache, and ZXing camera-scanner fallback are implemented; cross-browser acceptance remains pending.

## Goal

The browser/PWA must expose the same business workflows and business data as the Android app when opened in current Chrome, Edge, Firefox, Safari on macOS, and Safari on iPhone/iPad. The browser experience must not be a reduced dashboard. Browser-specific constraints must have a complete, clearly labelled fallback rather than silently hiding a feature.

## Parity baseline

| Capability | Browser requirement | Compatibility / fallback |
|---|---|---|
| Authentication, staff roles, permissions, approvals | Same server authorization rules and screens as Android | Password/passkey and supported OAuth flows; no client-side permission bypass |
| Dashboard, POS sales, cash/MoMo/credit, receipts | Same calculations, audit trail, void/cancel semantics and local-first writes | IndexedDB transaction/outbox; preserve exact decimal values |
| Stock, batches, expiry, customers, suppliers, purchases | Same CRUD and offline workflows | IndexedDB; barcode camera support must have manual-code fallback |
| Accounting, invoices, bills, payments, journals, budgets, reports | Same records, calculations, exports and audit history | Browser print/PDF and downloadable CSV/XLSX/PDF where supported |
| Payroll and contractors | Same employee, payroll, statutory, approval and draft workflows | Local encrypted drafts; reconnect sync only after authorization |
| Offline operation | Cached app shell, local data, create/read/update workflows and queued sync | Service Worker + IndexedDB; no CDN dependency for offline-critical assets |
| Offline sign-in after explicit sign-out | Previously authorized browser profile can unlock its cached workspace | Implemented with a 12+ character browser offline passphrase and WebCrypto; not hardware-backed like Android Keystore |
| Encrypted sensitive drafts and backup/restore | Confidentiality, integrity, user/merchant/device binding and tested restore | Browser vault wraps a random AES-256-GCM key with a PBKDF2-derived key, preserving encrypted drafts when the passphrase changes; separate portable encrypted backup passphrase |
| Sync and conflict handling | Idempotent replay, visible pending state, duplicate prevention, conflict review | Foreground reconnect/online-event sync is mandatory; Background Sync is optional enhancement |
| Languages | English, French, Kinyarwanda and Kiswahili across all dynamic and static surfaces | Language packs bundled/cached for offline use |
| Shericeri voice | Same commands and business-data authorization | getUserMedia/MediaRecorder with permission handling; bundled offline STT/TTS or honest feature-state fallback |
| Printing | Same document content and formatting | Browser print dialog/PDF; iOS AirPrint; direct thermal printing only where browser/device APIs or a local print bridge support it |
| Camera and barcode | Same product lookup and scan-to-sell workflow | BarcodeDetector where available; service-worker-cached ZXing decoder fallback in browsers without BarcodeDetector; manual code entry always available |
| File import/export | Same business records and backup contents | Blob download and file input fallback; File System Access API is optional, not required |
| Notifications and reminders | Same in-app alerts and reminders | In-app notifications everywhere; Web Push only where permission, secure context and browser support allow |

## Platform rules

- Serve the web app only over HTTPS (localhost is acceptable for development).
- Bundle every asset required for sign-in, offline shell, translations, local data access and core POS operations. Do not depend on a third-party CDN for offline-critical startup.
- Use feature detection, not user-agent sniffing, for optional browser APIs.
- Treat Service Worker Background Sync, BarcodeDetector, WebUSB, Web Bluetooth, File System Access, Web Push and browser speech recognition as optional enhancements; provide functional fallbacks.
- Safari/iOS storage can be evicted and browser tabs can be suspended. Request persistent storage when available, show storage health, and provide encrypted backup/restore.
- Do not claim that a browser PIN has the same hardware-backed assurance as Android Keystore. The browser vault must use an explicitly documented platform-appropriate key protection approach and must fail closed if secure cryptography is unavailable.
- Do not synchronize a PIN-only/offline session. Revalidate the account and staff membership online before syncing queued writes.
- Never silently discard local writes when browser storage is full, blocked, private-mode restricted, or unavailable. Surface the error and prevent a false success state.

## Required release gates

1. Browser test matrix on Chromium, WebKit (Safari engine), and Firefox, including desktop and mobile viewport coverage.
2. Install/PWA reload and offline cold-start with network disabled after the app has been cached.
3. Explicit sign-out followed by offline unlock on the same browser profile, with user/merchant/device ownership checks.
4. Offline POS sale, stock adjustment, expense, customer/supplier, purchase, accounting, payroll and contractor drafts; reload while offline and verify persistence.
5. Reconnect and replay outbox; prove idempotency, no duplicate sales/payments, and conflict visibility.
6. Browser-to-browser portability of the encrypted backup, restore into a clean profile, and V14-to-V15 migration checks where applicable.
7. Four-language coverage for all screens, errors, dialogs, receipts, reports, and offline states.
8. Print/PDF, camera scan fallback, microphone permission denial/retry, voice fallback, import/export and storage-quota failure tests.
9. No regressions to Android APK8/V14 baseline or the V15 Android WebView flow.

## Current known gaps from source audit

- Browser offline unlock and private offline drafts now have a WebCrypto implementation in `preview-live/browser-offline-vault.js`. The browser requires a 12+ character passphrase instead of a four-digit PIN; this is browser-profile protection and is not hardware-backed or equivalent to Android Keystore. Cross-browser security and offline session acceptance tests are pending.
- The existing IndexedDB/outbox and Service Worker are a useful base. The worker now pre-caches the browser vault and first-party payroll, contractor and POS summary modules. Background Sync is not available in every target browser and cannot be the only sync trigger.
- BarcodeDetector now has a service-worker-cached ZXing fallback. Browser speech APIs still vary by engine; cloud transcription is available when online, while offline voice transcription requires a supported native voice bridge or a typed-input fallback.
- Android Keystore-backed vault guarantees cannot be represented as identical in a browser. The browser design needs its own security review and clear assurance boundary.

## Completion definition

Do not mark browser parity complete because the page renders or because one Chromium smoke test passes. Mark it complete only after the release gates above pass on Chromium, WebKit and Firefox, with platform limitations and fallbacks documented and verified.
