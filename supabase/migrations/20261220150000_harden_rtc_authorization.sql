-- Xtrend Stage 1, Prompt 1.2.
-- Prepared for review; do not apply to production without approval.
-- Move RTC session and membership mutations behind caller-bound RPCs.

revoke all on table public.rtc_sessions, public.rtc_session_members from anon, authenticated;
grant select on table public.rtc_sessions, public.rtc_session_members to authenticated;

create or replace function private.rtc_can_view_session(p_session_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.rtc_sessions s
    where s.id = p_session_id
      and (
        s.owner_id = p_user_id
        or (s.session_type = 'live' and s.status = 'active')
        or exists (
          select 1 from public.rtc_session_members m
          where m.session_id = s.id and m.user_id = p_user_id and m.left_at is null
        )
      )
  )
$$;

create or replace function private.rtc_is_session_owner(p_session_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.rtc_sessions s
    where s.id = p_session_id and s.owner_id = p_user_id
  )
$$;

revoke all on function private.rtc_can_view_session(uuid, uuid) from public, anon;
revoke all on function private.rtc_is_session_owner(uuid, uuid) from public, anon;
grant execute on function private.rtc_can_view_session(uuid, uuid) to authenticated;
grant execute on function private.rtc_is_session_owner(uuid, uuid) to authenticated;

drop policy if exists "rtc owners create sessions" on public.rtc_sessions;
drop policy if exists "rtc owners update sessions" on public.rtc_sessions;
drop policy if exists "rtc sessions readable by members or live audiences" on public.rtc_sessions;
drop policy if exists "rtc members readable" on public.rtc_session_members;
drop policy if exists "users join sessions" on public.rtc_session_members;
drop policy if exists "users leave sessions" on public.rtc_session_members;

create policy rtc_sessions_read_authorized
on public.rtc_sessions for select to authenticated
using (
  (select private.rtc_can_view_session(id, (select auth.uid())))
);

create policy rtc_members_read_authorized
on public.rtc_session_members for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.rtc_is_session_owner(session_id, (select auth.uid())))
);

create or replace function public.create_rtc_session(
  p_session_type text,
  p_target_user_id uuid default null
)
returns setof public.rtc_sessions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_session public.rtc_sessions;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_session_type not in ('voice_1to1','video_1to1','group_video','live') then
    raise exception 'invalid RTC session type';
  end if;
  if p_session_type in ('voice_1to1','video_1to1') and (p_target_user_id is null or p_target_user_id = v_actor) then
    raise exception 'one-to-one sessions require another user';
  end if;
  if p_session_type not in ('voice_1to1','video_1to1') and p_target_user_id is not null then
    raise exception 'target user is only valid for one-to-one sessions';
  end if;
  if p_target_user_id is not null and not exists (
    select 1 from public.profiles p where p.id = p_target_user_id and p.account_status = 'active'
  ) then raise exception 'target user is not available'; end if;

  insert into public.rtc_sessions (owner_id, channel_name, session_type, status)
  values (v_actor, 'xtrendz-' || replace(gen_random_uuid()::text, '-', ''), p_session_type, 'active')
  returning * into v_session;

  insert into public.rtc_session_members (session_id, user_id, role)
  values (v_session.id, v_actor, 'publisher');
  if p_target_user_id is not null then
    insert into public.rtc_session_members (session_id, user_id, role)
    values (v_session.id, p_target_user_id, 'audience');
  end if;
  return next v_session;
end;
$$;

create or replace function public.join_rtc_session(p_session_id uuid)
returns setof public.rtc_session_members
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_session public.rtc_sessions;
  v_member public.rtc_session_members;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select * into v_session from public.rtc_sessions where id = p_session_id and status = 'active';
  if not found then raise exception 'active RTC session not found'; end if;
  if v_session.session_type <> 'live' and not exists (
    select 1 from public.rtc_session_members m
    where m.session_id = p_session_id and m.user_id = v_actor
      and m.left_at is null
  ) then raise exception 'RTC session access denied'; end if;

  insert into public.rtc_session_members (session_id, user_id, role, joined_at, left_at)
  values (p_session_id, v_actor, 'audience', now(), null)
  on conflict (session_id, user_id) do update
    set left_at = null, joined_at = now()
  returning * into v_member;
  return next v_member;
end;
$$;

create or replace function public.authorize_rtc_member(
  p_session_id uuid,
  p_user_id uuid
)
returns setof public.rtc_session_members
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_member public.rtc_session_members;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if not exists (
    select 1 from public.rtc_sessions s
    where s.id = p_session_id and s.owner_id = v_actor and s.status = 'active'
  ) then raise exception 'only the active session owner may authorize members'; end if;
  if p_user_id = v_actor then raise exception 'owner membership is implicit'; end if;

  insert into public.rtc_session_members (session_id, user_id, role, joined_at, left_at)
  values (p_session_id, p_user_id, 'audience', now(), null)
  on conflict (session_id, user_id) do update
    set role = 'audience', joined_at = now(), left_at = null
  returning * into v_member;
  return next v_member;
end;
$$;

create or replace function public.leave_rtc_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := (select auth.uid());
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.rtc_session_members
     set left_at = coalesce(left_at, now())
   where session_id = p_session_id and user_id = v_actor;
  return found;
end;
$$;

create or replace function public.grant_rtc_publisher(
  p_session_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := (select auth.uid());
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if not exists (
    select 1 from public.rtc_sessions s
    where s.id = p_session_id and s.owner_id = v_actor and s.status = 'active'
  ) then raise exception 'only the active session owner may grant publisher access'; end if;
  update public.rtc_session_members
     set role = 'publisher', left_at = null
   where session_id = p_session_id and user_id = p_user_id and left_at is null;
  if not found then raise exception 'active session member not found'; end if;
  return true;
end;
$$;

create or replace function public.end_rtc_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := (select auth.uid());
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.rtc_sessions
     set status = 'ended', ended_at = coalesce(ended_at, now())
   where id = p_session_id and owner_id = v_actor and status = 'active';
  return found;
end;
$$;

revoke all on function public.create_rtc_session(text, uuid) from public, anon;
revoke all on function public.join_rtc_session(uuid) from public, anon;
revoke all on function public.authorize_rtc_member(uuid, uuid) from public, anon;
revoke all on function public.leave_rtc_session(uuid) from public, anon;
revoke all on function public.grant_rtc_publisher(uuid, uuid) from public, anon;
revoke all on function public.end_rtc_session(uuid) from public, anon;
grant execute on function public.create_rtc_session(text, uuid) to authenticated;
grant execute on function public.join_rtc_session(uuid) to authenticated;
grant execute on function public.authorize_rtc_member(uuid, uuid) to authenticated;
grant execute on function public.leave_rtc_session(uuid) to authenticated;
grant execute on function public.grant_rtc_publisher(uuid, uuid) to authenticated;
grant execute on function public.end_rtc_session(uuid) to authenticated;
