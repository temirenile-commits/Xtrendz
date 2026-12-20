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

function rtcUid(userId: string): number {
  let value = 0;
  for (const char of userId) value = (value * 31 + char.charCodeAt(0)) % 2147483647;
  return value || 1;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const appId = Deno.env.get("AGORA_APP_ID");
  const appCertificate = Deno.env.get("AGORA_APP_CERTIFICATE");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!appId || !appCertificate || !supabaseUrl || !supabaseAnonKey) {
    return json({ error: "agora_server_not_configured" }, 503);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "missing_authorization" }, 401);

  try {
    const body = await request.json();
    const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
    const requestedRole = body.role === "audience" ? "audience" : body.role === "publisher" ? "publisher" : "";
    if (!sessionId || !requestedRole) return json({ error: "invalid_session_or_role" }, 400);

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return json({ error: "invalid_authorization" }, 401);
    const userId = userData.user.id;

    const { data: session, error: sessionError } = await supabase
      .from("rtc_sessions")
      .select("id, owner_id, channel_name, session_type, status")
      .eq("id", sessionId)
      .eq("status", "active")
      .maybeSingle();
    if (sessionError || !session) return json({ error: "rtc_session_not_found" }, 404);

    const isOwner = session.owner_id === userId;
    const { data: membership } = await supabase
      .from("rtc_session_members")
      .select("role, left_at")
      .eq("session_id", session.id)
      .eq("user_id", userId)
      .is("left_at", null)
      .maybeSingle();

    const isPublicAudience = session.session_type === "live" && requestedRole === "audience";
    const derivedRole = isOwner || membership?.role === "publisher" ? "publisher" : "audience";
    if (!isOwner && !membership && !isPublicAudience) return json({ error: "audience_not_authorized" }, 403);
    if (requestedRole === "publisher" && derivedRole !== "publisher") return json({ error: "publisher_not_authorized" }, 403);

    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + 900;
    const agoraRole = requestedRole === "publisher" ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;
    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      appCertificate,
      session.channel_name,
      rtcUid(userId),
      agoraRole,
      expiresAt,
    );

    return json({
      appId,
      channel: session.channel_name,
      uid: rtcUid(userId),
      token,
      role: requestedRole,
      expiresAt,
    });
  } catch {
    return json({ error: "invalid_request" }, 400);
  }
});
