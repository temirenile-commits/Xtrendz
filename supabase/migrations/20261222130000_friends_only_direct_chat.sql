-- HELD BACK: apply only after social.js is live, or chat with non-friends breaks in the current app.
create or replace function public.create_direct_conversation(p_target_user_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := auth.uid(); v_id uuid;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_target_user_id is null or p_target_user_id = v_actor then raise exception 'a direct conversation requires another user'; end if;
  if private.users_blocked(v_actor, p_target_user_id) then raise exception 'blocked users cannot start conversations'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(v_actor, p_target_user_id)::text || greatest(v_actor, p_target_user_id)::text, 0));
  v_id := private.find_direct_conversation(v_actor, p_target_user_id);
  if v_id is not null then return v_id; end if;
  if not private.users_are_friends(v_actor, p_target_user_id) then
    raise exception 'send a message request first'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_target_user_id and p.account_status = 'active') then
    raise exception 'target user is not available'; end if;
  insert into public.conversations (conversation_type, created_by) values ('direct', v_actor) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, member_role)
    values (v_id, v_actor, 'owner'), (v_id, p_target_user_id, 'member');
  return v_id;
end $$;
