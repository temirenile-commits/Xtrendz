create or replace function public.create_rtc_session(p_session_type text, p_target_user_id uuid default null)
returns setof public.rtc_sessions language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor uuid := (select auth.uid());
  v_session public.rtc_sessions;
  v_name text;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_session_type not in ('voice_1to1','video_1to1','group_video','live') then raise exception 'invalid RTC session type'; end if;
  if p_session_type in ('voice_1to1','video_1to1') and (p_target_user_id is null or p_target_user_id = v_actor) then
    raise exception 'one-to-one sessions require another user'; end if;
  if p_session_type not in ('voice_1to1','video_1to1') and p_target_user_id is not null then
    raise exception 'target user is only valid for one-to-one sessions'; end if;
  if p_target_user_id is not null and (
    not exists (select 1 from public.profiles p where p.id = p_target_user_id and p.account_status = 'active')
    or exists (select 1 from public.blocks b where (b.blocker_id = p_target_user_id and b.blocked_id = v_actor)
                                              or (b.blocker_id = v_actor and b.blocked_id = p_target_user_id))
  ) then raise exception 'target user is not available'; end if;

  insert into public.rtc_sessions (owner_id, channel_name, session_type, status)
  values (v_actor, 'xtrendz-' || replace(gen_random_uuid()::text, '-', ''), p_session_type, 'active')
  returning * into v_session;
  insert into public.rtc_session_members (session_id, user_id, role) values (v_session.id, v_actor, 'publisher');

  if p_target_user_id is not null then
    insert into public.rtc_session_members (session_id, user_id, role) values (v_session.id, p_target_user_id, 'publisher');
    select display_name into v_name from public.profiles where id = v_actor;
    insert into public.notifications (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
    values (p_target_user_id, v_actor, 'call', 'rtc_session', v_session.id,
            jsonb_build_object('session_type', p_session_type, 'caller_display_name', v_name));
  end if;
  return next v_session;
end;
$$;
