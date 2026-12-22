// Spotify catalogue proxy for Xtrend. The Spotify client secret stays server-side as an Edge Function secret
// (SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET) and is never sent to the browser.
// Uses the Client Credentials flow: public catalogue metadata only (search, track, new releases).
// Requires a signed-in user (verify_jwt = true, and the JWT must be an `authenticated` one, not the anon key).

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", ...extra } });

let cached: { token: string; exp: number } | null = null;

async function appToken(id: string, secret: string, force = false): Promise<string> {
  if (!force && cached && cached.exp > Date.now() + 30_000) return cached.token;
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(`${id}:${secret}`), "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!r.ok) throw new Error("spotify_token_" + r.status);
  const d = await r.json();
  cached = { token: d.access_token, exp: Date.now() + Number(d.expires_in || 3600) * 1000 };
  return cached.token;
}

async function spotify(path: string, id: string, secret: string): Promise<Response> {
  let token = await appToken(id, secret);
  let r = await fetch("https://api.spotify.com/v1" + path, { headers: { Authorization: "Bearer " + token } });
  if (r.status === 401) {
    token = await appToken(id, secret, true);
    r = await fetch("https://api.spotify.com/v1" + path, { headers: { Authorization: "Bearer " + token } });
  }
  return r;
}

// deno-lint-ignore no-explicit-any
const img = (images: any[] | undefined) => (images?.[1]?.url || images?.[0]?.url || null) as string | null;
// deno-lint-ignore no-explicit-any
export const mapTrack = (t: any) => ({
  id: t.id,
  name: t.name,
  // deno-lint-ignore no-explicit-any
  artists: (t.artists || []).map((a: any) => a.name),
  album: t.album?.name ?? null,
  image: img(t.album?.images),
  durationMs: t.duration_ms ?? 0,
  previewUrl: t.preview_url ?? null,
  url: t.external_urls?.spotify ?? null,
  explicit: !!t.explicit,
});
// deno-lint-ignore no-explicit-any
export const mapAlbum = (a: any) => ({
  id: a.id,
  name: a.name,
  // deno-lint-ignore no-explicit-any
  artists: (a.artists || []).map((x: any) => x.name),
  image: img(a.images),
  url: a.external_urls?.spotify ?? null,
  releaseDate: a.release_date ?? null,
});

export function callerIsSignedIn(authorization: string | null): boolean {
  if (!authorization?.startsWith("Bearer ")) return false;
  try {
    const part = authorization.slice(7).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const p = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return p.role === "authenticated" && typeof p.sub === "string" && p.sub.length > 0;
  } catch {
    return false;
  }
}

export async function handle(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!callerIsSignedIn(request.headers.get("Authorization"))) return json({ error: "sign_in_required" }, 401);

  const id = Deno.env.get("SPOTIFY_CLIENT_ID");
  const secret = Deno.env.get("SPOTIFY_CLIENT_SECRET");
  if (!id || !secret) return json({ error: "music_not_configured" }, 503);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: "invalid_request" }, 400); }
  const limit = Math.min(30, Math.max(1, Math.floor(Number(body.limit) || 20)));
  const market = typeof body.market === "string" && /^[A-Z]{2}$/.test(body.market) ? body.market : "US";

  try {
    let r: Response;
    if (body.action === "search") {
      const q = typeof body.q === "string" ? body.q.trim().slice(0, 100) : "";
      if (q.length < 2) return json({ error: "query_too_short" }, 400);
      r = await spotify(`/search?type=track&limit=${limit}&market=${market}&q=${encodeURIComponent(q)}`, id, secret);
    } else if (body.action === "track") {
      const tid = typeof body.id === "string" ? body.id : "";
      if (!/^[A-Za-z0-9]{22}$/.test(tid)) return json({ error: "invalid_id" }, 400);
      r = await spotify(`/tracks/${tid}?market=${market}`, id, secret);
    } else if (body.action === "newReleases") {
      r = await spotify(`/browse/new-releases?limit=${limit}&country=${market}`, id, secret);
    } else {
      return json({ error: "unknown_action" }, 400);
    }
    if (r.status === 429) return json({ error: "rate_limited" }, 429, { "Retry-After": r.headers.get("Retry-After") || "5" });
    if (r.status === 404) return json({ error: "not_found" }, 404);
    if (!r.ok) return json({ error: "music_unavailable" }, 502);
    const d = await r.json();
    if (body.action === "search") return json({ tracks: (d.tracks?.items || []).filter(Boolean).map(mapTrack) });
    if (body.action === "track") return json({ track: mapTrack(d) });
    return json({ albums: (d.albums?.items || []).filter(Boolean).map(mapAlbum) });
  } catch {
    return json({ error: "music_unavailable" }, 502);
  }
}

if (typeof Deno !== "undefined" && Deno.serve) Deno.serve(handle);
