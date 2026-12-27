// Spotify catalogue proxy for Xtrend. Secrets SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET stay server-side.
// Client Credentials flow: public catalogue metadata only. Signed-in users only (verify_jwt = true).
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", ...extra } });

let cached: { token: string; exp: number } | null = null;
async function appToken(id: string, secret: string, force = false) {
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
async function spotify(path: string, id: string, secret: string) {
  const call = async (force: boolean) => fetch("https://api.spotify.com/v1" + path, { headers: { Authorization: "Bearer " + await appToken(id, secret, force) } });
  const r = await call(false);
  return r.status === 401 ? call(true) : r;
}

// deno-lint-ignore no-explicit-any
type Any = any;
const img = (i: Any[] | undefined) => i?.[1]?.url || i?.[0]?.url || null;
const base = (x: Any) => ({ id: x.id, name: x.name, url: x.external_urls?.spotify ?? null });
const map: Record<string, (x: Any) => unknown> = {
  track: (t) => ({ ...base(t), artists: (t.artists || []).map((a: Any) => a.name), album: t.album?.name ?? null, image: img(t.album?.images), durationMs: t.duration_ms ?? 0, previewUrl: t.preview_url ?? null, explicit: !!t.explicit }),
  album: (a) => ({ ...base(a), artists: (a.artists || []).map((x: Any) => x.name), image: img(a.images), releaseDate: a.release_date ?? null, totalTracks: a.total_tracks ?? null }),
  artist: (a) => ({ ...base(a), image: img(a.images), genres: a.genres || [] }),
  playlist: (p) => ({ ...base(p), image: img(p.images), owner: p.owner?.display_name ?? null }),
};

function signedIn(auth: string | null) {
  if (!auth?.startsWith("Bearer ")) return false;
  try {
    const part = auth.slice(7).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const p = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return p.role === "authenticated" && !!p.sub;
  } catch { return false; }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!signedIn(request.headers.get("Authorization"))) return json({ error: "sign_in_required" }, 401);
  const id = Deno.env.get("SPOTIFY_CLIENT_ID"), secret = Deno.env.get("SPOTIFY_CLIENT_SECRET");
  if (!id || !secret) return json({ error: "music_not_configured" }, 503);
  let body: Any;
  try { body = await request.json(); } catch { return json({ error: "invalid_request" }, 400); }

  const limit = Math.min(10, Math.max(1, Math.floor(Number(body?.limit) || 10)));
  const offset = Math.min(990, Math.max(0, Math.floor(Number(body?.offset) || 0)));
  const market = /^[A-Z]{2}$/.test(body?.market) ? body.market : "US";
  const type = Object.hasOwn(map, body?.type) ? body.type as string : "track";
  let path: string;
  if (body?.action === "search") {
    const q = typeof body.q === "string" ? body.q.trim().slice(0, 100) : "";
    if (q.length < 2) return json({ error: "query_too_short" }, 400);
    path = `/search?type=${type}&limit=${limit}&offset=${offset}&market=${market}&q=${encodeURIComponent(q)}`;
  } else if (body?.action === "track") {
    if (!/^[A-Za-z0-9]{22}$/.test(body.id)) return json({ error: "invalid_id" }, 400);
    path = `/tracks/${body.id}?market=${market}`;
  } else if (body?.action === "newReleases") {
    path = `/browse/new-releases?limit=${limit}&country=${market}`;
  } else return json({ error: "unknown_action" }, 400);

  try {
    const r = await spotify(path, id, secret);
    if (r.status === 429) return json({ error: "rate_limited" }, 429, { "Retry-After": r.headers.get("Retry-After") || "5" });
    if (r.status === 404) return json({ error: "not_found" }, 404);
    if (!r.ok) return json({ error: "music_unavailable" }, 502);
    const d = await r.json();
    if (body.action === "track") return json({ track: map.track(d) });
    if (body.action === "newReleases") return json({ albums: (d.albums?.items || []).filter(Boolean).map(map.album) });
    const page = d[type + "s"];
    const items = (page?.items || []).filter(Boolean).map(map[type]);
    // "tracks" is kept so the existing song search keeps working.
    return json({ items, more: !!page?.next, ...(type === "track" ? { tracks: items } : {}) });
  } catch {
    return json({ error: "music_unavailable" }, 502);
  }
});
