# Shericeri Hybrid Real-Time Voice — Phase 1

## Objective

Add an optional online speech-to-speech path for Shericeri while preserving the existing chained voice pipeline and local/offline voice behavior as the default fallback.

## Phase 1 implementation

- Adds an opt-in **Real-time voice (beta)** control to the existing Shericeri screen and voice hero.
- Uses browser WebRTC for microphone and remote audio transport.
- Starts with the lower-cost `gpt-realtime-2.1-mini` model for budget-conscious evaluation; compare voice quality and measured cost before considering the full model.
- Requests a short-lived Realtime client secret from an authenticated Supabase Edge Function. The standard OpenAI API key is never sent to the browser.
- Uses server-side VAD with interruption enabled.
- Requests browser echo cancellation, noise suppression and automatic gain control.
- Displays the assistant's generated audio transcript separately from the audio stream.
- On an explicitly started Realtime session, the server loads a compact read-only business snapshot for the active merchant using the signed-in user's JWT and existing RLS/merchant permission checks.
- The snapshot includes separate UTC today, rolling 7-day and rolling 30-day sales and expense totals, plus current inventory counts and up to ten low-stock examples. Monetary totals remain exact decimal strings.
- Requests microphone permission directly from the user action before minting a provider credential.
- Cleans up the peer connection, microphone tracks, data channel, disconnect timer and audio element when the user ends the session.
- Handles transient disconnections, sustained connection loss, microphone termination and browser offline transitions without disturbing a newer connection attempt.
- Keeps the current Shericeri voice pipeline intact and available as the offline/fallback route.

## Strict Phase 1 limitations

This is a voice-transport experiment, not yet the complete hybrid business assistant.

- The Realtime session has **no transaction tools** and no write permissions.
- It may use only the server-loaded read-only snapshot and only the business domains marked `allowed`; it must not infer data for a domain marked `not_authorized`.
- The snapshot is generated at session start, uses UTC reporting periods, and may be stale if the device has unsynchronized offline changes.
- It cannot post, edit, approve or delete business records.
- The endpoint bounds request size and upstream authentication/provider timeouts.
- The endpoint requires a server-side OPENAI_API_KEY secret. If it is absent, it returns a clear configuration response and the existing voice path remains available.
- The endpoint is protected by Supabase JWT verification and independently checks the caller's authenticated Supabase user.
- Client secrets expire after 120 seconds; an established session may continue after the client-secret expiry.
- The feature is opt-in and is not automatically selected.

## Next phases

1. Verify the session issuer and browser WebRTC lifecycle in a non-production preview.
2. Benchmark microphone startup, first audible response, interruption stop time and reconnect behavior on desktop Chrome and the Itel A06.
3. Evaluate English, French, Kinyarwanda and Kiswahili voice quality independently. Do not claim equivalent language quality until tested.
4. Evaluate whether a narrow server-side sideband is needed for refreshed, question-specific read queries rather than relying on the session-start snapshot.
5. Add confirmation-gated transaction workflows only after business authorization, audit logging, idempotency and explicit user confirmation are enforced server-side; do not expose writes directly to the Realtime model.
6. Retain and test the local offline voice path for airplane mode and loss of connectivity.

## Release gates

- No production Edge Function deployment or APK build is part of this change.
- Do not enable the Realtime feature for merchants until the OpenAI key, cost controls, four-language quality, privacy notices and device tests have been reviewed.
- Realtime latency targets are measured empirically; no fixed 300–600 ms guarantee is made.
- Passing source tests does not establish microphone, echo-cancellation, voice quality or Android runtime behavior.

## Business-data bridge design gate

The existing `quick-service` Shericeri mode receives a business-context object from the browser. That is useful for the established chained assistant, but it is not an authoritative data source for a Realtime tool call: browser-supplied figures can be stale or altered.

The first read-only bridge is now implemented on the experimental branch:

- `public.shericeri_read_business_context(uuid, integer)` is `SECURITY INVOKER`, uses the existing `private.user_can_access_merchant` checks for dashboard, sales, inventory and expense permissions, and is executable by authenticated users but not `anon`.
- The Edge Function independently validates the Supabase user and forwards the same user JWT to the RPC. It does not use a service-role key.
- The active merchant ID from the signed-in app is treated only as a requested scope; the database verifies access using the existing active device-session and merchant permission model.
- The response contains exact decimal-string totals for UTC today, rolling 7 days and rolling 30 days; current inventory counts; a maximum of ten low-stock examples; source timestamps; and explicit offline-freshness limitations.
- Inventory freshness is represented by the snapshot generation time and current counts; the bridge deliberately does not label product creation timestamps as inventory movement activity or read the cost-restricted movement ledger.
- The Realtime session issuer loads this snapshot server-side and appends it as data-only context. If no merchant is selected, no snapshot is loaded and Shericeri is instructed not to claim access to business records.
- No direct database credentials, service-role key, arbitrary SQL, customer PII or transaction tools are exposed to the Realtime model.

- A disposable PostgreSQL integration test exercises owner access, an inventory-only member's domain-scoped access, rejection of an out-of-membership merchant, anonymous execution denial, and rollback of all synthetic fixtures.

The bridge is applied to the isolated preview database only. It has not been deployed to production. The Realtime beta still requires live browser/device testing and a review of snapshot freshness behavior before release.
