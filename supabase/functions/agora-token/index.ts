import { RtcRole, RtcTokenBuilder } from "npm:agora-access-token@2.0.4";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const appId = Deno.env.get("AGORA_APP_ID");
  const appCertificate = Deno.env.get("AGORA_APP_CERTIFICATE");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!appId || !appCertificate || !supabaseUrl || !supabaseAnonKey) return json({ error: "agora_server_not_configured" }, 503);

  try {
    const body = await request.json();
    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const requestedChannel = typeof body.channel === "string" ? body.channel.trim() : "";
    if (!sessionId && !requestedChannel) return json({ error: "invalid_channel_or_uid" }, 400);
    const role = body.role === "audience" ? RtcRole.SUBSCRIBER : RtcRole.PUBLISHER;
    const requestedTtl = Number(body.ttlSeconds);
    const ttlSeconds = Math.min(Math.max(Number.isFinite(requestedTtl) ? requestedTtl : 3600, 60), 3600);

    const authorization = request.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "missing_authorization" }, 401);
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return json({ error: "invalid_authorization" }, 401);

    const query = supabase.from("rtc_sessions")
      .select("id, owner_id, session_type, status, channel_name")
      .eq("status", "active");
    const { data: session } = await (sessionId ? query.eq("id", sessionId) : query.eq("channel_name", requestedChannel)).maybeSingle();
    if (!session) return json({ error: "rtc_session_not_found" }, 404);
    const channel = session.channel_name;

    // The uid always comes from the signed-in user. Any uid sent by the caller is ignored.
    const uid = parseInt(userData.user.id.replace(/-/g, "").slice(0, 8), 16) % 2147483646 + 1;

    const isOwner = session.owner_id === userData.user.id;
    const { data: membership } = await supabase.from("rtc_session_members")
      .select("role, left_at").eq("session_id", session.id).eq("user_id", userData.user.id).maybeSingle();
    // Someone who left must rejoin (join_rtc_session) before getting another token.
    if (!isOwner && membership?.left_at) return json({ error: "session_left" }, 403);
    const canPublish = isOwner || membership?.role === "publisher";
    const isLiveAudience = body.role === "audience" && session.session_type === "live";
    if (role === RtcRole.PUBLISHER && !canPublish) return json({ error: "publisher_not_authorized" }, 403);
    if (role === RtcRole.SUBSCRIBER && !canPublish && !membership && !isLiveAudience) return json({ error: "audience_not_authorized" }, 403);

    const now = Math.floor(Date.now() / 1000);
    const token = RtcTokenBuilder.buildTokenWithUid(appId, appCertificate, channel, uid, role, now + ttlSeconds);
    return json({ appId, channel, uid, role: body.role === "audience" ? "audience" : "publisher", token, expiresAt: now + ttlSeconds });
  } catch {
    return json({ error: "invalid_request" }, 400);
  }
});
