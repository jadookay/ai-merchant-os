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
- Requests microphone permission directly from the user action before minting a provider credential.
- Cleans up the peer connection, microphone tracks, data channel, disconnect timer and audio element when the user ends the session.
- Handles transient disconnections, sustained connection loss, microphone termination and browser offline transitions without disturbing a newer connection attempt.
- Keeps the current Shericeri voice pipeline intact and available as the offline/fallback route.

## Strict Phase 1 limitations

This is a voice-transport experiment, not yet the complete hybrid business assistant.

- The Realtime session has **no AIBOSX business-data tools** and no transaction permissions.
- It must not quote merchant-specific balances, sales, stock or financial reports because those records are not connected to this session.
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
4. Add a server-controlled sideband for authorized AIBOSX business queries. The backend must retrieve and validate real business records before Shericeri speaks figures.
5. Add confirmation-gated transaction tools only after business authorization, audit logging, idempotency and user confirmation are enforced server-side.
6. Retain and test the local offline voice path for airplane mode and loss of connectivity.

## Release gates

- No production Edge Function deployment or APK build is part of this change.
- Do not enable the Realtime feature for merchants until the OpenAI key, cost controls, four-language quality, privacy notices and device tests have been reviewed.
- Realtime latency targets are measured empirically; no fixed 300–600 ms guarantee is made.
- Passing source tests does not establish microphone, echo-cancellation, voice quality or Android runtime behavior.

## Business-data bridge design gate

The existing `quick-service` Shericeri mode receives a business-context object from the browser. That is useful for the established chained assistant, but it is not an authoritative data source for a Realtime tool call: browser-supplied figures can be stale or altered.

The next phase must therefore:

- Add a separate read-only business-context endpoint that validates the signed-in Supabase user and queries records using that user's JWT, so existing row-level security and per-domain merchant permissions remain in force.
- Treat the client-supplied merchant ID only as a requested scope; confirm access through RLS before returning any data.
- Derive financial facts from the authorized accounting ledger/reporting sources, not from figures invented by the voice model or copied from an untrusted client context.
- Return explicit data coverage and freshness information, and distinguish unavailable permissions, missing records, stale offline data and zero-valued results.
- Expose only narrow, typed read tools first. Do not give the Realtime model direct database credentials, a service-role key, or unrestricted SQL.
- Keep all writes out of the Realtime tool surface. Any future write operation must use the existing authorized business workflow, audit trail, idempotency and explicit user confirmation.

Until this bridge is implemented and tested, the Realtime voice beta remains a conversational transport experiment and must not answer merchant-specific financial or inventory questions as though it has live business access.
