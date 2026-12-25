// Signs short-lived Backblaze B2 (S3 API) links. Keys stay in function secrets.
// Secrets: B2_ENDPOINT, B2_REGION, B2_BUCKET, B2_KEY_ID, B2_APP_KEY
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { AwsClient } from 'npm:aws4fetch@1.0.20';

const env = (k: string) => Deno.env.get(k)!;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const EXT: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const limit = (type: string) => (type.startsWith('audio/') ? 200 : 10) * 1048576;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') ?? '';
    const user = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } } });
    const { data } = await user.auth.getUser(auth.replace('Bearer ', ''));
    const uid = data.user?.id;
    if (!uid) return reply({ error: 'Sign in first' }, 401);

    const b2 = new AwsClient({ accessKeyId: env('B2_KEY_ID'), secretAccessKey: env('B2_APP_KEY'), region: env('B2_REGION'), service: 's3' });
    const object = (key: string) => `${env('B2_ENDPOINT')}/${env('B2_BUCKET')}/${key}`;
    const sign = async (key: string, method: string, seconds: number, headers?: Record<string, string>) =>
      (await b2.sign(`${object(key)}?X-Amz-Expires=${seconds}`, { method, headers, aws: { signQuery: true, allHeaders: true } })).url;

    const { action, key, type, size } = await req.json();
    if (action === 'upload') {
      if (!EXT[type]) return reply({ error: 'That file type is not supported' }, 400);
      if (!(size > 0 && size <= limit(type))) return reply({ error: 'The file is too large' }, 400);
      const fresh = `${uid}/${crypto.randomUUID()}.${EXT[type]}`;
      return reply({ key: fresh, url: await sign(fresh, 'PUT', 3600, { 'content-type': type }) });
    }

    if (typeof key !== 'string' || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{2,4}$/.test(key)) return reply({ error: 'Bad file key' }, 400);
    const mine = key.startsWith(`${uid}/`);

    if (action === 'confirm') {
      if (!mine) return reply({ error: 'Not your file' }, 403);
      const head = await b2.fetch(object(key), { method: 'HEAD' });
      const bytes = Number(head.headers.get('content-length'));
      const mime = head.headers.get('content-type') ?? '';
      if (!head.ok) return reply({ error: 'The upload did not finish' }, 400);
      if (!EXT[mime] || !(bytes > 0 && bytes <= limit(mime))) {
        await b2.fetch(object(key), { method: 'DELETE' });
        return reply({ error: 'The uploaded file was rejected' }, 400);
      }
      const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
      const { error } = await admin.from('podcast_uploads').upsert({ path: key, owner_id: uid, mime_type: mime, byte_size: bytes });
      if (error) throw error;
      return reply({ ok: true });
    }

    if (action === 'read') {
      let allowed = mine;
      // These queries run as the caller, so row-level security decides what is visible.
      for (const [table, column] of [['podcast_episodes', 'audio_path'], ['podcast_episodes', 'cover_path'], ['podcast_shows', 'cover_path']]) {
        if (allowed) break;
        const { data: rows } = await user.from(table).select('id').eq(column, key).limit(1);
        allowed = !!rows?.length;
      }
      if (!allowed) return reply({ error: 'Not available' }, 403);
      return reply({ url: await sign(key, 'GET', 3600) });
    }
    return reply({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error(e);
    return reply({ error: 'Podcast storage failed' }, 500);
  }
});
