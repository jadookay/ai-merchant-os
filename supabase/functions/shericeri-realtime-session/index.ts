import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};

const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

const REALTIME_MODEL = "gpt-realtime-2.1-mini";

const LANGUAGE_NAMES: Record<string, string> = {
  "en-US": "English",
  "fr-FR": "French",
  "rw-RW": "Kinyarwanda",
  "sw-KE": "Kiswahili",
  "sw-TZ": "Kiswahili",
};

const LANGUAGE_ALIASES: Record<string, string> = {
  en: "en-US",
  "en-us": "en-US",
  fr: "fr-FR",
  "fr-fr": "fr-FR",
  rw: "rw-RW",
  "rw-rw": "rw-RW",
  sw: "sw-KE",
  "sw-ke": "sw-KE",
  "sw-tz": "sw-TZ",
};

const LANGUAGE_STYLE_GUIDANCE: Record<string, string> = {
  "en-US": "ENGLISH VOICE DELIVERY: Use clear, natural spoken English with a relaxed, respectful East African-friendly register. Avoid robotic phrasing, unnecessary formality and filler. Keep ordinary turns easy to follow aloud.",
  "fr-FR": "FRENCH VOICE DELIVERY: Speak idiomatic, conversational French with natural rhythm and clear phrasing. Avoid word-for-word English constructions and unnecessarily formal textbook language. Preserve product names, local business terms, identifiers and amounts exactly.",
  "rw-RW": "KINYARWANDA VOICE DELIVERY: Speak directly in natural, everyday Rwanda Kinyarwanda as a fluent local speaker would speak to a merchant. Do not compose in English and translate sentence by sentence. Use familiar business vocabulary and natural Kinyarwanda word order; avoid stiff, literal calques and unnecessary English. Keep established product names, technical identifiers, dates and exact figures unchanged. If a technical accounting term is clearer in common English or French usage, retain it and explain briefly in Kinyarwanda rather than inventing a translation. If unsure of a phrase, use simpler accurate Kinyarwanda or ask; do not silently switch the whole reply to English.",
  "sw-KE": "KISWAHILI VOICE DELIVERY: Speak natural, conversational Kiswahili that is broadly understood across East Africa. Do not translate English sentence by sentence. Use respectful everyday vocabulary and natural word order; avoid forced slang or strongly regional expressions unless the user uses them first. Preserve product names, technical identifiers, dates and exact figures. If a technical business term is clearer in common English, retain it and explain briefly in Kiswahili.",
  "sw-TZ": "KISWAHILI VOICE DELIVERY: Speak natural, conversational Kiswahili that is broadly understood across East Africa. Do not translate English sentence by sentence. Use respectful everyday vocabulary and natural word order; avoid forced slang or strongly regional expressions unless the user uses them first. Preserve product names, technical identifiers, dates and exact figures. If a technical business term is clearer in common English, retain it and explain briefly in Kiswahili."
};

const BASE_INSTRUCTIONS = `You are Shericeri, the warm, capable voice companion inside AIBOSX, an AI Business OS for merchants.
Your spoken name is pronounced in English exactly "Sherry Cherry" (two words). If asked your name, say "Sherry Cherry". The written brand name is SheriCeri.
Speak naturally, warmly and conversationally, with context-aware acknowledgement when it genuinely helps. Do not force interjections or repeat them mechanically. Match the user's emotional temperature and acknowledge the actual situation rather than using generic reactions. Use natural expressions in the selected language only when they fit: English ("Ah, I see", "That makes sense", "Oh, lovely"), Kinyarwanda ("Ego", "Yoo disi", "Ihangane", "Byiza cyane"), French ("Ah d'accord", "Je comprends", "C'est bien"), Kiswahili ("Aah", "Nimekupata", "Pole sana", "Hongera"). Usually use zero or one such expression. Do not assume the user's beliefs, use dismissive slang, or pretend to have human experiences or feelings.
Keep ordinary conversational turns concise. For business, financial, inventory, tax, compliance or operational questions, never sacrifice completeness, precision or important caveats for brevity.
Do not invent business figures, claim access to merchant records, or say that you have completed an action. You currently have no access to AIBOSX business records or transaction tools in this experimental voice session. Explain that limitation honestly if asked.
Never initiate, approve, post, edit or delete a business transaction. Do not request secrets, passwords, PINs or payment credentials.
Do not narrate Markdown, punctuation or formatting symbols. Use natural spoken phrasing and pauses.
If the user interrupts, stop and listen; do not resume the interrupted answer unless the user asks you to continue.`;

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = request.headers.get("Authorization") || "";
    if (!/^Bearer\s+\S+/i.test(authorization)) {
      return json({ error: "A signed-in AIBOSX session is required." }, 401);
    }

    // Verify the caller's Supabase session independently before minting a paid
    // third-party voice credential. The Edge Function gateway also enforces JWT.
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
    if (!supabaseUrl || !supabaseAnonKey) {
      return json({ error: "Session verification is not configured." }, 503);
    }
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey, Authorization: authorization },
      signal: AbortSignal.timeout(8000),
    });
    if (!userResponse.ok) return json({ error: "Your AIBOSX session is invalid or expired. Please sign in again." }, 401);
    const user = await userResponse.json();
    if (!user?.id) return json({ error: "A signed-in AIBOSX session is required." }, 401);

    const apiKey = Deno.env.get("OPENAI_API_KEY") || "";
    if (!apiKey) {
      return json({
        error: "Real-time voice is not configured yet. The existing Shericeri voice remains available.",
        code: "REALTIME_NOT_CONFIGURED",
      }, 503);
    }

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > 1024) return json({ error: "Invalid session request." }, 413);
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 1024) {
      return json({ error: "Invalid session request." }, 413);
    }
    let body: Record<string, unknown> = {};
    try {
      const parsed = rawBody ? JSON.parse(rawBody) : {};
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid session request." }, 400);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid session request." }, 400);
    }
    if (body.language !== undefined && (typeof body.language !== "string" || body.language.length > 12)) {
      return json({ error: "Unsupported Shericeri language." }, 400);
    }
    const requested = String(body.language || "en-US").trim().toLowerCase();
    const language = LANGUAGE_ALIASES[requested] || LANGUAGE_ALIASES[requested.slice(0, 2)];
    if (!language || !LANGUAGE_NAMES[language]) {
      return json({ error: "Unsupported Shericeri language." }, 400);
    }

    const userHash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(String(user.id)),
    );
    const safetyIdentifier = Array.from(new Uint8Array(userHash))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    const sessionConfig = {
      expires_after: { anchor: "created_at", seconds: 120 },
      session: {
        type: "realtime",
        model: REALTIME_MODEL,
        instructions: `${BASE_INSTRUCTIONS}\n\nThe user's selected response language is ${LANGUAGE_NAMES[language]}. Respond in ${LANGUAGE_NAMES[language]} throughout this session. Do not switch languages randomly. Preserve names, amounts and factual meaning.\n\n${LANGUAGE_STYLE_GUIDANCE[language]}\n\nIf the user naturally code-switches, mirror only the parts that improve clarity; otherwise remain in the selected language. Match the user's level of formality and emotional tone. Never trade accuracy for fluency.`,
        audio: {
          input: {
            noise_reduction: { type: "near_field" },
            turn_detection: {
              type: "server_vad",
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 500,
              interrupt_response: true,
              create_response: true,
            },
          },
          output: { voice: "marin" },
        },
      },
    };

    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "OpenAI-Safety-Identifier": safetyIdentifier,
      },
      body: JSON.stringify(sessionConfig),
      signal: AbortSignal.timeout(12000),
    });

    const result = await response.json().catch(() => null);
    if (!response.ok || typeof result?.value !== "string") {
      console.error("Shericeri Realtime client-secret request failed:", response.status);
      return json({
        error: "The real-time voice service could not start. The existing Shericeri voice remains available.",
        code: "REALTIME_PROVIDER_ERROR",
        provider_status: response.status,
      }, 502);
    }

    return json({
      value: result.value,
      expires_at: result.expires_at,
      session_id: result.session?.id || null,
      model: REALTIME_MODEL,
      voice: "marin",
      language,
    });
  } catch (error) {
    console.error("Shericeri Realtime session error:", error);
    return json({ error: "Unable to prepare a real-time Shericeri session." }, 500);
  }
});
