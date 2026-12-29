import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const authorization = request.headers.get("Authorization") || "";
    const match = authorization.match(/^Bearer\s+(\S+)$/i);
    if (!match) return json({ error: "A signed-in AIBOSX session is required." }, 401);

    const contentLength = Number(request.headers.get("content-length") || "0");
    if (contentLength > 2048) return json({ error: "Invalid business-context request." }, 413);
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 2048) {
      return json({ error: "Invalid business-context request." }, 413);
    }

    let body: Record<string, unknown>;
    try {
      const parsed = rawBody ? JSON.parse(rawBody) : {};
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid business-context request." }, 400);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid business-context request." }, 400);
    }

    const merchantId = body.merchantId;
    if (typeof merchantId !== "string" || !UUID.test(merchantId)) {
      return json({ error: "A valid active merchant ID is required." }, 400);
    }
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
    if (!supabaseUrl || !supabaseAnonKey) {
      return json({ error: "Business-context access is not configured." }, 503);
    }

    // Validate the user's JWT, then forward that same JWT to PostgREST.
    // No service-role key is used: the SQL function runs as the signed-in user
    // and applies the existing merchant/device-session permission checks.
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: userData, error: userError } = await supabase.auth.getUser(match[1]);
    if (userError || !userData?.user?.id) {
      return json({ error: "Your AIBOSX session is invalid or expired. Please sign in again." }, 401);
    }

    const { data, error } = await supabase.rpc("shericeri_read_business_context", {
      p_merchant_id: merchantId,
      p_window_days: 30,
    });

    if (error) {
      if (error.code === "42501" || /not authorized|unavailable to this session/i.test(error.message || "")) {
        return json({ error: "You do not have permission to view this merchant's business context." }, 403);
      }
      if (error.code === "28000") {
        return json({ error: "A signed-in AIBOSX session is required." }, 401);
      }
      console.error("Shericeri business-context query failed:", error.code || "unknown");
      return json({ error: "Business context could not be retrieved safely. Existing Shericeri remains available." }, 502);
    }

    if (!data || typeof data !== "object" || data.read_only !== true) {
      return json({ error: "The business-context response failed its read-only safety check." }, 502);
    }
    const serializedContext = JSON.stringify(data);
    if (new TextEncoder().encode(serializedContext).byteLength > 12000) {
      return json({ error: "Business context exceeded the safe response size." }, 502);
    }

    return json({
      context: data,
      source: "aibosx_authorized_read_only_snapshot",
      generated_at: data.generated_at || new Date().toISOString(),
    });
  } catch (error) {
    console.error("Shericeri business-context endpoint error:", error);
    return json({ error: "Unable to retrieve Shericeri business context." }, 500);
  }
});
