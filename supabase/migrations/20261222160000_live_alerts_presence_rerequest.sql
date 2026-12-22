-- APPLIED to the live database on 2026-12-22 with owner approval (name: live_alerts_presence_rerequest).

-- 1. Tell followers when someone goes live.
create or replace function private.notify_followers_live() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.session_type = 'live' then
    insert into public.notifications (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
    select f.follower_id, new.owner_id, 'live', 'rtc_session', new.id, jsonb_build_object('label', 'is live now')
    from public.follows f
    where f.following_id = new.owner_id and not private.users_blocked(f.follower_id, new.owner_id);
  end if;
  return new;
end $$;
drop trigger if exists rtc_sessions_notify_live on public.rtc_sessions;
create trigger rtc_sessions_notify_live after insert on public.rtc_sessions
  for each row execute function private.notify_followers_live();

-- 2. Online status and last seen. No direct table access; only through the two functions.
create table if not exists public.user_presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
alter table public.user_presence enable row level security;
revoke all on public.user_presence from anon, authenticated;

create or replace function public.touch_presence() returns void
language sql security definer set search_path = '' as $$
  insert into public.user_presence (user_id, last_seen_at)
  select auth.uid(), now() where auth.uid() is not null
  on conflict (user_id) do update set last_seen_at = now();
$$;

create or replace function public.get_presence()
returns table (user_id uuid, username text, display_name text, last_seen_at timestamptz, online boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name, u.last_seen_at, u.last_seen_at > now() - interval '60 seconds'
  from public.user_presence u join public.profiles p on p.id = u.user_id
  where p.id <> auth.uid() and p.account_status = 'active'
    and not private.users_blocked(auth.uid(), p.id)
    and (
      exists (select 1 from public.conversation_members a join public.conversation_members b using (conversation_id)
              where a.user_id = auth.uid() and b.user_id = p.id and a.left_at is null and b.left_at is null)
      or exists (select 1 from public.friend_requests r where r.status = 'accepted'
              and ((r.sender_id = auth.uid() and r.recipient_id = p.id) or (r.sender_id = p.id and r.recipient_id = auth.uid())))
    );
$$;
revoke execute on function public.touch_presence(), public.get_presence() from public, anon;
grant execute on function public.touch_presence(), public.get_presence() to authenticated;

-- 3. Allow a new request after an earlier one was cancelled (or, for friends, declined).
--    The unique (sender_id, recipient_id) key otherwise blocks it forever.
create or replace function private.clear_stale_request() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.sender_id = auth.uid() then
    if tg_table_name = 'friend_requests' then
      delete from public.friend_requests where sender_id = new.sender_id and recipient_id = new.recipient_id
        and status in ('declined', 'cancelled');
    else
      delete from public.message_requests where sender_id = new.sender_id and recipient_id = new.recipient_id
        and status = 'cancelled';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists friend_requests_clear_stale on public.friend_requests;
create trigger friend_requests_clear_stale before insert on public.friend_requests
  for each row execute function private.clear_stale_request();
drop trigger if exists message_requests_clear_stale on public.message_requests;
create trigger message_requests_clear_stale before insert on public.message_requests
  for each row execute function private.clear_stale_request();
