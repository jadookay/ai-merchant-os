# APK15 — Offline-First AI Business Advisor Agent

## Product requirement

AI Advisor is a first-class, offline-first business agent, not a cloud chat box with a small regex fallback. It must answer business questions from the merchant's locally available AIBOSX records while disconnected, across every module the signed-in user is authorized to view. The same business-intelligence core should serve the text AI Advisor and Shericeri voice interface.

"Whole system access" means broad, current access to the local business workspace, bounded by the same role and permission checks used by the application. It does not mean bypassing staff permissions or exposing another merchant's data.

## Required architecture

1. **Local business data layer**
   - Read only from the hydrated local application state and IndexedDB snapshots/outbox.
   - Cover sales/returns, products/stock/batches/expiry/adjustments, customers/credit, suppliers/purchases/bills, expenses, cash/mobile money/bank, payments, invoices, chart of accounts, journals, reports, budgets, recurring transactions, payroll/statutory records, staff/roles/audit, and business settings wherever those records exist in the app.
   - Show local data coverage, last successful sync, pending local changes, and any unavailable module. Never silently treat an unhydrated store as empty.

2. **Permission-aware tool registry**
   - Implement read-only tools for each business domain, using existing business calculations and accounting ledger functions as the source of truth.
   - Check permissions before every tool call and before returning fields. Financial costs, payroll, customer details, staff information and audit history remain permission-gated.
   - No direct database writes from natural-language requests. Any proposed mutation (record payment, adjust stock, create bill, send reminder, etc.) must be presented as a structured draft, previewed and explicitly confirmed through the existing app workflow.

3. **Local agent / planner**
   - Parse a user's question into one or more typed tool calls, execute them against local data, and compose an evidence-based answer.
   - Support English, Kinyarwanda, French and Kiswahili, preserving product/customer names and currency values.
   - Multi-step questions should combine relevant modules (e.g. sales + COGS + expenses + ledger; customer credit + receipts + AR; purchase orders + supplier bills + AP; sales velocity + stock + expiry).
   - Return exact figures from source records, state formulas and date ranges, distinguish ledger-backed figures from operational estimates, and identify missing/unlinked/incomplete records.

4. **Optional online reasoning**
   - Local tools and basic business answers run first and remain available in airplane mode.
   - When connected, the cloud model may improve language understanding, explanation and market research, but it must receive only permission-filtered evidence and must not replace or silently alter locally calculated figures.
   - Web/market research, provider status, cloud model, cloud backup and cross-device sync are explicitly online-only. Their unavailability must never block local answers.

5. **Truth, freshness and auditability**
   - Every substantive answer identifies its data basis (device snapshot), period/as-of date, and pending-sync caveat when relevant.
   - Do not invent balances, margins, dates, customer allocations, tax treatment, supplier confirmations, forecasts or missing records.
   - If a local store is absent, stale or incomplete, say so and explain what is needed. A zero is only valid when the data source is known complete and the true result is zero.
   - No fabricated confidence scores. Keep a compact, inspectable trace of the tool names and data sources used for the answer.

6. **Device model**
   - The first implementation is a deterministic, explainable local business agent using app-resident calculations and typed tools. It must not depend on downloading a model at question time.
   - A compact on-device language model may be evaluated as an optional enhancement after measuring APK size, RAM, CPU latency, battery use, supported Android devices and all four languages. Do not promise unrestricted generative reasoning offline until an actual local model is bundled and validated.
   - Low-cost Android devices and the browser PWA must retain a fast deterministic path. The browser must not be described as having Android Keystore or native voice capabilities.

## Release acceptance tests

- Airplane mode: ask questions across each populated module and receive local answers without any Supabase, Groq, Pindo, web-search or other network request.
- Cross-domain questions: reconcile values from multiple modules and show formulas/source coverage.
- Permissions: a staff account cannot retrieve financial, payroll, cost, customer, staff or audit data outside its grants, even by rephrasing the question.
- Missing data: absent or stale local stores produce an explicit limitation, never a fabricated zero or complete answer.
- Pending outbox: local unsynced transactions are included in device-local answers and visibly marked pending synchronization.
- Multi-device: the agent identifies unresolved conflicts and does not treat a conflicted operation as confirmed.
- Actions: no mutation, payment confirmation, stock adjustment, message sending or deletion occurs without explicit confirmation through existing workflows.
- Language: all Advisor status, answer templates, errors and controls work in English, Kinyarwanda, French and Kiswahili.
- Performance: common queries return immediately from local indexed data; large historical analysis runs in bounded chunks and never freezes transaction entry.
- Parity: browser and Android use the same local business-answer contracts, with platform-specific capabilities labelled honestly.

## Known gap in the current implementation

The current AI Advisor is cloud-first: it pings and invokes the `quick-service` Edge Function before falling back. Its offline `offlineAnswer` recognizes only a few broad sales/profit/restock questions. The existing `sheriAiSystemSnapshot` is permission-filtered and useful as a starting point, but it is not yet a complete multi-domain local agent with typed tools, coverage metadata, multi-step reasoning or comprehensive offline language support. This work must replace that limited fallback rather than relabel it as complete.
