// Called by a database webhook on new rows in public.messages. Deploy without JWT verification.
// Secrets: FIREBASE_SERVICE_ACCOUNT (the whole JSON), PUSH_WEBHOOK_SECRET
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { JWT } from 'npm:google-auth-library@9.14.2';

Deno.serve(async (req) => {
  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('Forbidden', { status: 403 });
  try {
    const { record } = await req.json();
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: members } = await db.from('conversation_members').select('user_id,muted_until')
      .eq('conversation_id', record.conversation_id).is('left_at', null).neq('user_id', record.sender_id);
    const ids = (members ?? []).filter((m) => !m.muted_until || new Date(m.muted_until) < new Date()).map((m) => m.user_id);
    if (!ids.length) return new Response('ok');
    const { data: devices } = await db.from('device_tokens').select('token').in('user_id', ids);
    if (!devices?.length) return new Response('ok');

    const account = JSON.parse(Deno.env.get('FIREBASE_SERVICE_ACCOUNT')!);
    const auth = new JWT({ email: account.client_email, key: account.private_key, scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
    const { access_token } = await auth.authorize();
    await Promise.all(devices.map(async ({ token }) => {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token, notification: { title: 'Xtrendz', body: 'You have a new message' }, android: { priority: 'HIGH' } } }),
      });
      if (res.status === 404) await db.from('device_tokens').delete().eq('token', token);
      else if (!res.ok) console.error('FCM', res.status, await res.text());
    }));
    return new Response('ok');
  } catch (e) {
    console.error(e);
    return new Response('Failed', { status: 500 });
  }
});
