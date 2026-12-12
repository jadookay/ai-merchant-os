# AIBOSX Atomic Localization Release Matrix

**Release line:** V14.5.0-rc.1  
**Rule:** a non-English locale is either complete and active across the product, or unavailable. Partial activation and silent English fallback are prohibited.

## Current implementation status

| Locale | Dictionary/source status | Product activation | Shericeri text/voice | Release status |
|---|---|---|---|---|
| English (en) | Source language | Enabled | Existing English routes | Available |
| Kinyarwanda (rw) | Partial dictionary and dedicated voice paths; full surface audit incomplete | Disabled by fail-closed gate | Existing partial STT/TTS; full parity not proven | Blocked |
| French (fr) | Partial dictionary; full surface audit incomplete | Disabled by fail-closed gate | Existing partial routes; full parity not proven | Blocked |
| Kiswahili (sw) | Product dictionary and complete voice routes not implemented | Disabled by fail-closed gate | Not implemented end-to-end | Blocked |

The fail-closed guard is a safety measure, not completion of localization. It prevents users from activating a partially translated interface while the language packs are being built and reviewed. Existing partial translations are retained in source for further work, but must not be represented as release-ready.

## Target atomic locale contract (full validator still to be built)

A language pack must be versioned and contain every required namespace. The application validates the complete pack before changing the active locale. If validation fails, the current locale remains active, the attempted locale is not persisted, and the user receives a clear message.\n\n**Implementation limitation:** the current V2 runtime is a hard fail-closed gate driven by explicit incomplete status flags. It does not yet load and validate a full versioned namespace bundle or compare every required key against a canonical inventory. Because rw/fr/sw are all marked incomplete, none can activate. A complete bundle validator, namespace/key inventory and offline bundle-version checks remain engineering work before any non-English locale can be enabled.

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

The current preview translator previously returned original English text when no exact translation or phrase substitution was found. The current V2 safeguard now:
- Enables only the complete English source locale.
- Rejects incomplete Kinyarwanda, French and Kiswahili locale activation.
- Retains the active language if an incomplete language is requested.
- Throws a validation error rather than silently returning English for an incomplete or missing non-English key.
- Exposes locale status through window.AIBOS_I18N.getLocaleStatus().

This is deliberately restrictive until complete bundles are available. It does not mean the three non-English packs are implemented, reviewed or ready.
