-- Social fixes. NOT YET APPLIED to Supabase.
begin;

-- 1. Reverse-pending checks compared r with itself, so they never matched.
create or replace function private.has_pending_friend_request(p_from uuid, p_to uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select (p_to = auth.uid()) and exists (select 1 from public.friend_requests r
    where r.sender_id = p_from and r.recipient_id = p_to and r.status = 'pending') $$;
create or replace function private.has_pending_message_request(p_from uuid, p_to uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select (p_to = auth.uid()) and exists (select 1 from public.message_requests r
    where r.sender_id = p_from and r.recipient_id = p_to and r.status = 'pending') $$;
revoke all on function private.has_pending_friend_request(uuid,uuid), private.has_pending_message_request(uuid,uuid) from public, anon;
grant execute on function private.has_pending_friend_request(uuid,uuid), private.has_pending_message_request(uuid,uuid) to authenticated;

drop policy if exists requests_no_reverse_pending on public.friend_requests;
create policy requests_no_reverse_pending on public.friend_requests as restrictive for insert to authenticated
  with check (not private.has_pending_friend_request(recipient_id, sender_id));
drop policy if exists message_requests_no_reverse_pending on public.message_requests;
create policy message_requests_no_reverse_pending on public.message_requests as restrictive for insert to authenticated
  with check (not private.has_pending_message_request(recipient_id, sender_id));

-- 2. Unfriend (there was no way to remove a friendship).
create or replace function public.remove_friend(p_other uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  delete from public.friend_requests where status = 'accepted'
    and ((sender_id = auth.uid() and recipient_id = p_other) or (sender_id = p_other and recipient_id = auth.uid()));
  return found;
end $$;

-- 3. One direct conversation per pair.
create or replace function private.find_direct_conversation(p_a uuid, p_b uuid)
returns uuid language sql stable security definer set search_path = public, pg_temp as $$
  select c.id from public.conversations c
  join public.conversation_members a on a.conversation_id = c.id and a.user_id = p_a and a.left_at is null
  join public.conversation_members b on b.conversation_id = c.id and b.user_id = p_b and b.left_at is null
  where c.conversation_type = 'direct'
  order by c.last_message_at desc nulls last, c.created_at limit 1 $$;
revoke all on function private.find_direct_conversation(uuid,uuid) from public, anon, authenticated;

create or replace function public.create_direct_conversation(p_target_user_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_allow boolean;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_target_user_id is null or p_target_user_id = v_actor then raise exception 'a direct conversation requires another user'; end if;
  if private.users_blocked(v_actor, p_target_user_id) then raise exception 'blocked users cannot start conversations'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(v_actor, p_target_user_id)::text || greatest(v_actor, p_target_user_id)::text, 0));
  v_id := private.find_direct_conversation(v_actor, p_target_user_id);
  if v_id is not null then return v_id; end if;
  select s.allow_message_requests into v_allow from public.profile_settings s where s.user_id = p_target_user_id;
  if not coalesce(v_allow, false) and not private.users_are_friends(v_actor, p_target_user_id) then
    raise exception 'this user does not accept message requests'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_target_user_id and p.account_status = 'active') then
    raise exception 'target user is not available'; end if;
  insert into public.conversations (conversation_type, created_by) values ('direct', v_actor) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, member_role)
    values (v_id, v_actor, 'owner'), (v_id, p_target_user_id, 'member');
  return v_id;
end $$;

create or replace function public.accept_message_request(p_request_id uuid)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_actor uuid := auth.uid(); r public.message_requests%rowtype; v_id uuid;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select * into r from public.message_requests where id = p_request_id for update;
  if not found then raise exception 'message request not found'; end if;
  if r.recipient_id <> v_actor then raise exception 'only the intended recipient may accept'; end if;
  if private.users_blocked(r.sender_id, r.recipient_id) then raise exception 'blocked users cannot accept message requests'; end if;
  if r.status = 'accepted' and r.conversation_id is not null then return r.conversation_id; end if;
  if r.status <> 'pending' then raise exception 'message request is no longer pending'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(v_actor, r.sender_id)::text || greatest(v_actor, r.sender_id)::text, 0));
  v_id := private.find_direct_conversation(v_actor, r.sender_id);
  if v_id is null then
    insert into public.conversations (conversation_type, created_by) values ('direct', v_actor) returning id into v_id;
    insert into public.conversation_members (conversation_id, user_id, member_role)
      values (v_id, v_actor, 'owner'), (v_id, r.sender_id, 'member');
  end if;
  update public.message_requests set status = 'accepted', conversation_id = v_id, responded_at = now() where id = r.id;
  return v_id;
end $$;

revoke all on function public.remove_friend(uuid) from public, anon;
grant execute on function public.remove_friend(uuid) to authenticated;
commit;
