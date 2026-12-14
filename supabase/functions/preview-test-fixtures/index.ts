import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://deploy-preview-98--heartfelt-medovik-3587a8.netlify.app",
  "https://jadookay.github.io",
]);
const cors = {
  // This endpoint uses explicit bearer-token authorization and a server-side
  // origin allowlist below; no cookie credentials are accepted.
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});
const randomPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, "0")).join("");
const TEST_DOMAIN = "aibosx-test.invalid";
const TEST_MARKER = "aibosx_preview_fixture_v1";

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...cors, "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "null" } });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed" }, 403);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Preview fixture service is not configured." }, 503);

  const bearer = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return json({ error: "Sign in as the preview business owner first." }, 401);

  const caller = createClient(url, anonKey, { global: { headers: { Authorization: "Bearer " + bearer } }, auth: { persistSession: false, autoRefreshToken: false } });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const { data: authData, error: authError } = await caller.auth.getUser(bearer);
    if (authError || !authData.user) return json({ error: "Preview owner session is invalid." }, 401);
    const { data: ownerMerchant, error: ownerError } = await admin.from("merchants").select("id,user_id").eq("user_id", authData.user.id).maybeSingle();
    if (ownerError) throw ownerError;
    if (!ownerMerchant) return json({ error: "Only an existing preview merchant owner can manage test fixtures." }, 403);

    const body = await req.json();
    const action = String(body?.action || "");

    if (action === "create_owner") {
      const email = "owner-" + crypto.randomUUID() + "@" + TEST_DOMAIN;
      const password = randomPassword();
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name: "AIBOSX Preview Owner", [TEST_MARKER]: true, fixture_type: "owner", fixture_created_at: new Date().toISOString() },
      });
      if (createError || !created.user) throw createError || new Error("Test owner creation failed.");
      const { data: merchant, error: merchantError } = await admin.from("merchants").insert({
        user_id: created.user.id,
        name: "AIBOSX TEST ONLY",
        category: "Test Fixture",
        country: "RW",
        currency: "RWF",
      }).select("id,shericeri_id").single();
      if (merchantError || !merchant) {
        await admin.auth.admin.deleteUser(created.user.id);
        throw merchantError || new Error("Test merchant creation failed.");
      }
      return json({ ok: true, fixture: "owner", user_id: created.user.id, merchant_id: merchant.id, business_id: merchant.shericeri_id, email, password });
    }

    if (action === "create_staff") {
      const ownerId = String(body?.owner_user_id || "");
      const merchantId = String(body?.merchant_id || "");
      const fullName = "AIBOSX Test Staff";
      const pin = String(body?.pin || "");
      if (!/^[0-9]{6,8}$/.test(pin)) return json({ error: "Use a 6–8 digit test PIN." }, 400);
      if (ownerId !== authData.user.id) {
        return json({ error: "Sign in as the synthetic test owner before creating its staff account." }, 403);
      }
      const { data: fixtureOwner, error: fixtureOwnerError } = await admin.auth.admin.getUserById(ownerId);
      if (fixtureOwnerError || !fixtureOwner.user || fixtureOwner.user.user_metadata?.[TEST_MARKER] !== true || fixtureOwner.user.user_metadata?.fixture_type !== "owner" || fixtureOwner.user.email?.split("@")[1] !== TEST_DOMAIN) {
        return json({ error: "The supplied owner is not a registered synthetic fixture." }, 403);
      }
      const { data: fixtureMerchant, error: fixtureMerchantError } = await admin.from("merchants").select("id,user_id").eq("id", merchantId).eq("user_id", ownerId).maybeSingle();
      if (fixtureMerchantError) throw fixtureMerchantError;
      if (!fixtureMerchant) return json({ error: "Test merchant does not belong to the supplied test owner." }, 403);
      const email = "staff-" + crypto.randomUUID() + "@" + TEST_DOMAIN;
      const password = randomPassword();
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name: "AIBOSX Preview Staff", [TEST_MARKER]: true, fixture_type: "staff", fixture_owner_id: ownerId },
      });
      if (createError || !created.user) throw createError || new Error("Test staff creation failed.");
      const { data: member, error: memberError } = await admin.from("merchant_members").insert({
        merchant_id: merchantId, user_id: created.user.id, full_name: fullName,
        email, role: "cashier", permissions: { view_sales: true, create_sale: true },
        created_by: ownerId,
      }).select("id,merchant_id,user_id,role,status").single();
      if (memberError || !member) {
        await admin.auth.admin.deleteUser(created.user.id);
        throw memberError || new Error("Test staff membership creation failed.");
      }
      const { error: pinError } = await admin.rpc("set_merchant_member_pin", { p_member_id: member.id, p_pin: pin });
      if (pinError) {
        await admin.from("merchant_members").delete().eq("id", member.id);
        await admin.auth.admin.deleteUser(created.user.id);
        throw pinError;
      }
      return json({ ok: true, fixture: "staff", user_id: created.user.id, member_id: member.id, email, password, pin, role: "cashier" });
    }

    if (action === "cleanup_owner") {
      const ownerId = String(body?.owner_user_id || "");
      const { data: fixtureOwner, error: fixtureOwnerError } = await admin.auth.admin.getUserById(ownerId);
      if (fixtureOwnerError || !fixtureOwner.user || fixtureOwner.user.user_metadata?.[TEST_MARKER] !== true || fixtureOwner.user.user_metadata?.fixture_type !== "owner" || fixtureOwner.user.email?.split("@")[1] !== TEST_DOMAIN) {
        return json({ error: "Cleanup refused: account is not a registered synthetic test owner." }, 403);
      }
      const { data: merchant, error: merchantError } = await admin.from("merchants").select("id").eq("user_id", ownerId).maybeSingle();
      if (merchantError) throw merchantError;
      if (merchant) {
        const { data: members, error: membersError } = await admin.from("merchant_members").select("user_id").eq("merchant_id", merchant.id);
        if (membersError) throw membersError;
        const staffIds = (members || []).map((m: { user_id: string }) => m.user_id).filter((id: string) => id !== ownerId);
        const { error: merchantDeleteError } = await admin.from("merchants").delete().eq("id", merchant.id).eq("user_id", ownerId);
        if (merchantDeleteError) throw merchantDeleteError;
        for (const staffId of staffIds) {
          const { data: staff, error: staffError } = await admin.auth.admin.getUserById(staffId);
          if (staffError) throw staffError;
          if (staff.user?.user_metadata?.[TEST_MARKER] === true && staff.user.user_metadata?.fixture_type === "staff" && staff.user.email?.split("@")[1] === TEST_DOMAIN) {
            const { error } = await admin.auth.admin.deleteUser(staffId);
            if (error) throw error;
          }
        }
      }
      const { error: deleteError } = await admin.auth.admin.deleteUser(ownerId);
      if (deleteError) throw deleteError;
      const { data: stillThere, error: verifyError } = await admin.auth.admin.getUserById(ownerId);
      if (!verifyError && stillThere?.user) return json({ error: "Cleanup verification failed: owner still exists." }, 500);
      if (verifyError && Number((verifyError as { status?: number }).status) !== 404) throw verifyError;
      return json({ ok: true, cleaned: true, owner_user_id: ownerId, merchant_removed: !!merchant });
    }

    return json({ error: "Unsupported fixture action." }, 400);
  } catch (error) {
    console.error("preview fixture operation failed", error);
    return json({ error: "Preview fixture operation failed. Check the preview Edge Function logs." }, 500);
  }
});
