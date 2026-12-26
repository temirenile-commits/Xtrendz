-- Group settings (calls, stickers, anonymous posts) and group voice/video calls.
alter table public.communities
  add column if not exists calls_by text not null default 'members' check (calls_by in ('members','admins')),
  add column if not exists stickers_on boolean not null default true,
  add column if not exists anon_by text not null default 'off' check (anon_by in ('off','admins','members'));

create or replace function private.group_member(c uuid, u uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists(select 1 from public.community_members m join public.profiles p on p.id = m.user_id
    where m.community_id = c and m.user_id = u and m.status = 'active' and p.account_status = 'active') $$;
create or replace function private.group_admin(c uuid, u uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select private.group_member(c,u) and exists(select 1 from public.community_members
    where community_id = c and user_id = u and role in ('owner','admin')) $$;

create or replace function public.group_options(p_conversation uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare me uuid := auth.uid(); g public.communities;
begin
  select * into g from public.communities where conversation_id = p_conversation;
  if not private.group_member(g.id, me) then raise exception 'You are not in this group' using errcode = '42501'; end if;
  return jsonb_build_object('id', g.id, 'name', g.name, 'admin', private.group_admin(g.id, me),
    'calls_by', g.calls_by, 'stickers_on', g.stickers_on, 'anon_by', g.anon_by,
    'call', (select jsonb_build_object('session', s.id, 'video', s.topic = 'video') from public.rtc_sessions s
      where s.title = 'group:' || g.id and s.session_type = 'group_video' and s.status = 'active' and s.created_at > now() - interval '4 hours'
        and exists(select 1 from public.rtc_session_members m where m.session_id = s.id and m.left_at is null)
      order by s.created_at desc limit 1));
end $$;

create or replace function public.group_set_option(c uuid, p_key text, p_value text) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if not private.group_admin(c, me) then raise exception 'Only admins can change this' using errcode = '42501'; end if;
  if p_key = 'calls_by' then update public.communities set calls_by = p_value where id = c;
  elsif p_key = 'stickers_on' then update public.communities set stickers_on = p_value::boolean where id = c;
  elsif p_key = 'anon_by' then update public.communities set anon_by = p_value where id = c;
  else raise exception 'Unknown setting'; end if;
end $$;

-- starts a call, or joins the one already running in the group
create or replace function public.group_call_join(p_conversation uuid, p_video boolean) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); g public.communities; s public.rtc_sessions;
begin
  select * into g from public.communities where conversation_id = p_conversation and archived_at is null for no key update;
  if not private.group_member(g.id, me) then raise exception 'You are not in this group' using errcode = '42501'; end if;
  select * into s from public.rtc_sessions x where x.title = 'group:' || g.id and x.session_type = 'group_video' and x.status = 'active' and x.created_at > now() - interval '4 hours'
    and exists(select 1 from public.rtc_session_members m where m.session_id = x.id and m.left_at is null)
    order by x.created_at desc limit 1;
  if s.id is null then
    if g.calls_by = 'admins' and not private.group_admin(g.id, me) then
      raise exception 'Only admins can start calls in this group' using errcode = '42501'; end if;
    insert into public.rtc_sessions(owner_id, channel_name, session_type, status, title, topic)
    values (me, 'xtrendz-' || replace(gen_random_uuid()::text, '-', ''), 'group_video', 'active', 'group:' || g.id,
            case when p_video then 'video' else 'voice' end) returning * into s;
    insert into public.notifications(recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
    select m.user_id, me, 'group_call', 'rtc_session', s.id,
      jsonb_build_object('conversation_id', g.conversation_id, 'group', g.name, 'video', p_video)
    from public.community_members m where m.community_id = g.id and m.status = 'active' and m.user_id <> me
      and not private.users_blocked(me, m.user_id);
  end if;
  insert into public.rtc_session_members(session_id, user_id, role) values (s.id, me, 'publisher')
    on conflict (session_id, user_id) do update set left_at = null, joined_at = now(), role = 'publisher';
  return jsonb_build_object('id', s.id, 'video', s.topic = 'video', 'session_type', s.session_type);
end $$;

create or replace function public.group_call_leave(p_session uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  update public.rtc_session_members set left_at = now() where session_id = p_session and user_id = me and left_at is null;
  if not found then return; end if;
  update public.rtc_sessions s set status = 'ended', ended_at = now()
    where s.id = p_session and s.title like 'group:%' and s.status = 'active'
      and not exists(select 1 from public.rtc_session_members m where m.session_id = s.id and m.left_at is null);
end $$;

revoke all on function public.group_options(uuid), public.group_set_option(uuid,text,text),
  public.group_call_join(uuid,boolean), public.group_call_leave(uuid) from public, anon;
grant execute on function public.group_options(uuid), public.group_set_option(uuid,text,text),
  public.group_call_join(uuid,boolean), public.group_call_leave(uuid) to authenticated;
