# Shericeri Hybrid Real-Time Voice — Phase 1

## Objective

Add an optional online speech-to-speech path for Shericeri while preserving the existing chained voice pipeline and local/offline voice behavior as the default fallback.

## Phase 1 implementation

- Adds an opt-in **Real-time voice (beta)** control to the existing Shericeri screen and voice hero.
- Uses browser WebRTC for microphone and remote audio transport.\n- Starts with the lower-cost `gpt-realtime-2.1-mini` model for budget-conscious evaluation; compare voice quality and measured cost before considering the full model.
- Requests a short-lived Realtime client secret from an authenticated Supabase Edge Function. The standard OpenAI API key is never sent to the browser.
- Uses server-side VAD with interruption enabled.
- Requests browser echo cancellation, noise suppression and automatic gain control.
- Displays the assistant's generated audio transcript separately from the audio stream.
- Requests microphone permission directly from the user action before minting a provider credential.\n- Cleans up the peer connection, microphone tracks, data channel, disconnect timer and audio element when the user ends the session.\n- Handles transient disconnections, sustained connection loss, microphone termination and browser offline transitions without disturbing a newer connection attempt.
- Keeps the current Shericeri voice pipeline intact and available as the offline/fallback route.

## Strict Phase 1 limitations

This is a voice-transport experiment, not yet the complete hybrid business assistant.

- The Realtime session has **no AIBOSX business-data tools** and no transaction permissions.
- It must not quote merchant-specific balances, sales, stock or financial reports because those records are not connected to this session.
- It cannot post, edit, approve or delete business records.
- The endpoint bounds request size and upstream authentication/provider timeouts.\n- The endpoint requires a server-side OPENAI_API_KEY secret. If it is absent, it returns a clear configuration response and the existing voice path remains available.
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
