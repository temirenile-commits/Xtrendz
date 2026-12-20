-- XTREND Stage 1, Prompt 1.4.
-- Prepared for review only; do not apply to production without isolated staging approval.
-- Secure request lifecycle, follow/block checks, message-request transitions, and
-- direct-conversation creation without rewriting previously applied migrations.

create or replace function private.users_blocked(p_user_a uuid, p_user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_user_a is not null
     and p_user_b is not null
     and exists (
       select 1
         from public.blocks b
        where (b.blocker_id = p_user_a and b.blocked_id = p_user_b)
           or (b.blocker_id = p_user_b and b.blocked_id = p_user_a)
     )
$$;

create or replace function private.users_are_friends(p_user_a uuid, p_user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_user_a is not null
     and p_user_b is not null
     and exists (
       select 1
         from public.friend_requests r
        where r.status = 'accepted'
          and ((r.sender_id = p_user_a and r.recipient_id = p_user_b)
            or (r.sender_id = p_user_b and r.recipient_id = p_user_a))
     )
$$;

revoke all on function private.users_blocked(uuid, uuid) from public, anon;
revoke all on function private.users_are_friends(uuid, uuid) from public, anon;
grant execute on function private.users_blocked(uuid, uuid) to authenticated;
grant execute on function private.users_are_friends(uuid, uuid) to authenticated;

-- Friend requests: participants may read only while neither side is blocked.
drop policy if exists requests_participant_read on public.friend_requests;
create policy requests_participant_read
on public.friend_requests for select to authenticated
using (
  (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
  and not private.users_blocked(sender_id, recipient_id)
);

drop policy if exists requests_sender_insert on public.friend_requests;
create policy requests_sender_insert
on public.friend_requests for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and sender_id <> recipient_id
  and exists (
    select 1 from public.profiles p
     where p.id = recipient_id and p.account_status = 'active'
  )
  and not exists (
    select 1 from public.friend_requests r
     where r.sender_id = recipient_id
       and r.recipient_id = sender_id
       and r.status = 'pending'
  )
  and not private.users_blocked(sender_id, recipient_id)
);

drop policy if exists requests_participant_update on public.friend_requests;
drop policy if exists requests_recipient_update on public.friend_requests;
drop policy if exists requests_sender_cancel on public.friend_requests;
create policy requests_recipient_update
on public.friend_requests for update to authenticated
using (
  recipient_id = (select auth.uid())
  and status = 'pending'
  and not private.users_blocked(sender_id, recipient_id)
)
with check (
  recipient_id = (select auth.uid())
  and status in ('accepted', 'declined', 'blocked')
  and not private.users_blocked(sender_id, recipient_id)
);

create policy requests_sender_cancel
on public.friend_requests for update to authenticated
using (
  sender_id = (select auth.uid())
  and status = 'pending'
  and not private.users_blocked(sender_id, recipient_id)
)
with check (
  sender_id = (select auth.uid())
  and status = 'cancelled'
  and not private.users_blocked(sender_id, recipient_id)
);

create or replace function private.validate_friend_request_transition()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.sender_id is distinct from old.sender_id
     or new.recipient_id is distinct from old.recipient_id then
    raise exception 'friend request identities are immutable';
  end if;
  if old.status <> 'pending' then
    raise exception 'friend request is no longer pending';
  end if;
  if new.status not in ('accepted', 'declined', 'cancelled', 'blocked') then
    raise exception 'invalid friend request transition';
  end if;
  if new.responded_at is null then
    raise exception 'friend request transition requires responded_at';
  end if;
  if new.status in ('accepted', 'declined', 'blocked')
     and (select auth.uid()) is distinct from old.recipient_id then
    raise exception 'only the intended recipient may respond to a friend request';
  end if;
  if new.status = 'cancelled'
     and (select auth.uid()) is distinct from old.sender_id then
    raise exception 'only the original sender may cancel a friend request';
  end if;
  return new;
end;
$$;

drop trigger if exists friend_request_transition_guard on public.friend_requests;
create trigger friend_request_transition_guard
before update on public.friend_requests
for each row execute function private.validate_friend_request_transition();

-- Message requests: direct table updates are disabled; transitions use the RPCs below.
drop policy if exists message_requests_participant_read on public.message_requests;
create policy message_requests_participant_read
on public.message_requests for select to authenticated
using (
  (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
  and not private.users_blocked(sender_id, recipient_id)
);

drop policy if exists message_requests_sender_insert on public.message_requests;
create policy message_requests_sender_insert
on public.message_requests for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and sender_id <> recipient_id
  and exists (
    select 1 from public.profiles p
     where p.id = recipient_id and p.account_status = 'active'
  )
  and exists (
    select 1 from public.profile_settings s
     where s.user_id = recipient_id and s.allow_message_requests
  )
  and not exists (
    select 1 from public.message_requests r
     where r.sender_id = recipient_id
       and r.recipient_id = sender_id
       and r.status = 'pending'
  )
  and not private.users_blocked(sender_id, recipient_id)
);

drop policy if exists message_requests_recipient_update on public.message_requests;
revoke update on table public.message_requests from anon, authenticated;

create or replace function private.validate_message_request_transition()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_member_count integer;
  v_expected_members integer;
begin
  if new.sender_id is distinct from old.sender_id
     or new.recipient_id is distinct from old.recipient_id
     or new.initial_message is distinct from old.initial_message then
    raise exception 'message request identities and initial message are immutable';
  end if;
  if old.status <> 'pending' then
    raise exception 'message request is no longer pending';
  end if;
  if new.status not in ('accepted', 'declined', 'cancelled') then
    raise exception 'invalid message request transition';
  end if;
  if new.responded_at is null then
    raise exception 'message request transition requires responded_at';
  end if;
  if new.status in ('accepted', 'declined')
     and (select auth.uid()) is distinct from old.recipient_id then
    raise exception 'only the intended recipient may respond to a message request';
  end if;
  if new.status = 'cancelled'
     and (select auth.uid()) is distinct from old.sender_id then
    raise exception 'only the original sender may cancel a message request';
  end if;
  if new.status = 'accepted' then
    if new.conversation_id is null then
      raise exception 'accepted message request requires a conversation';
    end if;
    select count(*) into v_member_count
      from public.conversation_members cm
     where cm.conversation_id = new.conversation_id and cm.left_at is null;
    select count(*) into v_expected_members
      from public.conversation_members cm
     where cm.conversation_id = new.conversation_id
       and cm.user_id in (old.sender_id, old.recipient_id)
       and cm.left_at is null;
    if v_member_count <> 2 or v_expected_members <> 2 then
      raise exception 'message request conversation must contain exactly the two participants';
    end if;
  elsif new.conversation_id is not null then
    raise exception 'non-accepted message request cannot have a conversation';
  end if;
  return new;
end;
$$;

drop trigger if exists message_request_transition_guard on public.message_requests;
create trigger message_request_transition_guard
before update on public.message_requests
for each row execute function private.validate_message_request_transition();

create or replace function public.accept_message_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_request public.message_requests%rowtype;
  v_conversation_id uuid;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select * into v_request from public.message_requests where id = p_request_id for update;
  if not found then raise exception 'message request not found'; end if;
  if v_request.recipient_id <> v_actor then raise exception 'only the intended recipient may accept'; end if;
  if private.users_blocked(v_request.sender_id, v_request.recipient_id) then raise exception 'blocked users cannot accept message requests'; end if;
  if v_request.status = 'accepted' and v_request.conversation_id is not null then return v_request.conversation_id; end if;
  if v_request.status <> 'pending' then raise exception 'message request is no longer pending'; end if;

  insert into public.conversations (conversation_type, created_by)
  values ('direct', v_actor)
  returning id into v_conversation_id;
  insert into public.conversation_members (conversation_id, user_id, member_role)
  values (v_conversation_id, v_actor, 'owner'),
         (v_conversation_id, v_request.sender_id, 'member');
  update public.message_requests
     set status = 'accepted', conversation_id = v_conversation_id, responded_at = now()
   where id = v_request.id;
  return v_conversation_id;
end;
$$;

create or replace function public.decline_message_request(p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_request public.message_requests%rowtype;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select * into v_request from public.message_requests where id = p_request_id for update;
  if not found then raise exception 'message request not found'; end if;
  if v_request.recipient_id <> v_actor then raise exception 'only the intended recipient may decline'; end if;
  if v_request.status = 'declined' then return true; end if;
  if v_request.status <> 'pending' then raise exception 'message request is no longer pending'; end if;
  update public.message_requests set status = 'declined', responded_at = now() where id = p_request_id;
  return true;
end;
$$;

create or replace function public.cancel_message_request(p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_request public.message_requests%rowtype;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select * into v_request from public.message_requests where id = p_request_id for update;
  if not found then raise exception 'message request not found'; end if;
  if v_request.sender_id <> v_actor then raise exception 'only the original sender may cancel'; end if;
  if v_request.status = 'cancelled' then return true; end if;
  if v_request.status <> 'pending' then raise exception 'message request is no longer pending'; end if;
  update public.message_requests set status = 'cancelled', responded_at = now() where id = p_request_id;
  return true;
end;
$$;

revoke all on function public.accept_message_request(uuid) from public, anon;
revoke all on function public.decline_message_request(uuid) from public, anon;
revoke all on function public.cancel_message_request(uuid) from public, anon;
grant execute on function public.accept_message_request(uuid) to authenticated;
grant execute on function public.decline_message_request(uuid) to authenticated;
grant execute on function public.cancel_message_request(uuid) to authenticated;

-- Follow operations remain direct (no follow-request table exists), but enforce
-- active targets and both-direction block checks.
drop policy if exists follows_read on public.follows;
create policy follows_read
on public.follows for select to authenticated
using (
  (follower_id = (select auth.uid()) or following_id = (select auth.uid()))
  or not private.users_blocked(follower_id, following_id)
);

drop policy if exists follows_self_insert on public.follows;
create policy follows_self_insert
on public.follows for insert to authenticated
with check (
  follower_id = (select auth.uid())
  and follower_id <> following_id
  and exists (select 1 from public.profiles p where p.id = following_id and p.account_status = 'active')
  and not private.users_blocked(follower_id, following_id)
);

drop policy if exists follows_self_delete on public.follows;
create policy follows_self_delete
on public.follows for delete to authenticated
using (follower_id = (select auth.uid()));

-- Existing notification trigger functions are trigger-only, not RPC surfaces.
revoke execute on function public.notify_new_follow() from public, anon, authenticated;
revoke execute on function public.touch_conversation_last_message() from public, anon, authenticated;

-- Direct conversations remain supported by the frontend, but cannot bypass
-- blocks or a recipient's existing allow_message_requests restriction.
create or replace function public.create_direct_conversation(p_target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_conversation_id uuid;
  v_allow_requests boolean;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_target_user_id is null or p_target_user_id = v_actor then raise exception 'a direct conversation requires another user'; end if;
  if private.users_blocked(v_actor, p_target_user_id) then raise exception 'blocked users cannot start conversations'; end if;
  select s.allow_message_requests into v_allow_requests from public.profile_settings s where s.user_id = p_target_user_id;
  if not coalesce(v_allow_requests, false) and not private.users_are_friends(v_actor, p_target_user_id) then
    raise exception 'this user does not accept message requests';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_target_user_id and p.account_status = 'active') then
    raise exception 'target user is not available';
  end if;
  insert into public.conversations (conversation_type, created_by) values ('direct', v_actor) returning id into v_conversation_id;
  insert into public.conversation_members (conversation_id, user_id, member_role)
  values (v_conversation_id, v_actor, 'owner'), (v_conversation_id, p_target_user_id, 'member');
  return v_conversation_id;
end;
$$;

drop trigger if exists friend_requests_notify_insert on public.friend_requests;
create or replace function public.notify_new_friend_request()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications(recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
  values (new.recipient_id, new.sender_id, 'friend_request', 'friend_request', new.id, jsonb_build_object('status', new.status));
  return new;
end;
$$;
create trigger friend_requests_notify_insert
after insert on public.friend_requests
for each row execute function public.notify_new_friend_request();

revoke execute on function public.notify_new_friend_request() from public, anon, authenticated;

create or replace function public.notify_new_message_request()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications(recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
  values (new.recipient_id, new.sender_id, 'message', 'message_request', new.id,
          jsonb_build_object('status', new.status));
  return new;
end;
$$;

drop trigger if exists message_requests_notify_insert on public.message_requests;
create trigger message_requests_notify_insert
after insert on public.message_requests
for each row execute function public.notify_new_message_request();

revoke execute on function public.notify_new_message_request() from public, anon, authenticated;

-- Authenticated REST creation/read/update is retained for friend requests;
-- message-request status changes are intentionally RPC-only.
grant select, insert, update on table public.friend_requests to authenticated;
grant select, insert on table public.message_requests to authenticated;
revoke insert, update, delete, truncate, references, trigger on table public.friend_requests from anon;
revoke insert, update, delete, truncate, references, trigger on table public.message_requests from anon;
