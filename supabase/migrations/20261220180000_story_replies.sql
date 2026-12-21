-- XTREND Prompt 1.3B correction round 5: story replies + message-request flow.
-- ADDITIVE except where marked "TIGHTENING". NOT applied to production. Needs explicit approval,
-- an isolated test run, and a matching frontend change (see APPLY TOGETHER below).
--
-- Corrections to the round-4 draft (verified read-only against the live schema):
--   1. private.can_view_story / users_blocked / users_are_friends do not exist; logic is inline here and
--      mirrors the stories_visible_read policy plus bidirectional blocks.
--   2. messages already has UNIQUE (sender_id, client_message_id); the draft's extra index is removed.
--   3. create_direct_conversation neither dedupes nor applies request rules; this file does its own
--      pair-locked lookup.
--   4. messages_member_insert lets any member set any column; story_id is now writable only from the
--      functions below.
--
-- Flow requested by the owner:
--   * First reply to a story by someone who is not a friend and has no conversation with the owner is stored
--     as a MESSAGE REQUEST (no conversation, no message visible to the owner yet).
--   * The owner accepts via respond_to_message_request(): this creates the (single) direct conversation,
--     delivers the stored reply as its first message, and makes the two users FRIENDS (accepted friend_requests row).
--   * Decline and block are also handled there; block inserts into public.blocks.
--
-- APPLY TOGETHER: the TIGHTENING trigger below stops clients changing message_requests.status with a direct
-- UPDATE (the current policy lets either participant do that, including the sender accepting their own
-- request). The frontend accept/decline/block actions must call respond_to_message_request() in the same release.

-- ---------------------------------------------------------------- columns
alter table public.messages
  add column if not exists story_id uuid references public.stories(id) on delete set null;
create index if not exists messages_story_idx on public.messages(story_id) where story_id is not null;

alter table public.message_requests
  add column if not exists story_id uuid references public.stories(id) on delete set null,
  add column if not exists client_message_id text;

-- ---------------------------------------------------------------- guards
create or replace function public.guard_message_story_id()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.story_id is not null
     and (tg_op = 'INSERT' or new.story_id is distinct from old.story_id)
     and coalesce(current_setting('app.story_reply_ctx', true), '') <> 'on' then
    raise exception 'story_id can only be set by the story reply functions' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_message_story_id() from public, anon, authenticated;
drop trigger if exists messages_guard_story_id on public.messages;
create trigger messages_guard_story_id
  before insert or update of story_id on public.messages
  for each row execute function public.guard_message_story_id();

-- TIGHTENING: status changes and content fields of a message request are controlled by the functions below.
-- The sender may still cancel their own pending request.
create or replace function public.guard_message_request_update()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare v_ctx boolean := coalesce(current_setting('app.msgreq_ctx', true), '') = 'on';
begin
  if v_ctx then return new; end if;
  if new.sender_id is distinct from old.sender_id
     or new.recipient_id is distinct from old.recipient_id
     or new.initial_message is distinct from old.initial_message
     or new.conversation_id is distinct from old.conversation_id
     or new.story_id is distinct from old.story_id
     or new.client_message_id is distinct from old.client_message_id then
    raise exception 'message request content cannot be changed' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if not (old.status::text = 'pending' and new.status::text = 'cancelled'
            and (select auth.uid()) = old.sender_id) then
      raise exception 'use respond_to_message_request to answer a message request' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_message_request_update() from public, anon, authenticated;
drop trigger if exists message_requests_guard_update on public.message_requests;
create trigger message_requests_guard_update
  before update on public.message_requests
  for each row execute function public.guard_message_request_update();

-- ---------------------------------------------------------------- reply_to_story
create or replace function public.reply_to_story(
  p_story_id uuid,
  p_body text,
  p_client_message_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_owner uuid;
  v_audience text;
  v_visible boolean := false;
  v_body text := btrim(coalesce(p_body, ''));
  v_conversation_id uuid;
  v_message_id uuid;
  v_request_id uuid;
  v_prev record;
  v_req record;
  v_friends boolean;
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_story_id is null then
    raise exception 'story is required' using errcode = '22023';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    raise exception 'reply must be 1 to 2000 characters' using errcode = '22023';
  end if;
  if p_client_message_id is null
     or char_length(p_client_message_id) < 8 or char_length(p_client_message_id) > 100 then
    raise exception 'a client message id of 8 to 100 characters is required' using errcode = '22023';
  end if;

  -- Retries of the same client id are serialised and answered from the sender's own earlier record.
  perform pg_advisory_xact_lock(hashtextextended('story_reply_key:' || v_actor::text || ':' || p_client_message_id, 0));

  select m.id, m.conversation_id, m.story_id into v_prev
    from public.messages m
   where m.sender_id = v_actor and m.client_message_id = p_client_message_id;
  if found then
    if v_prev.story_id is distinct from p_story_id then
      raise exception 'client message id already used' using errcode = '23505';
    end if;
    return jsonb_build_object('message_id', v_prev.id, 'conversation_id', v_prev.conversation_id,
                              'message_request', false, 'duplicate', true);
  end if;

  select r.id, r.story_id, r.status::text as status into v_req
    from public.message_requests r
   where r.sender_id = v_actor and r.client_message_id = p_client_message_id;
  if found then
    if v_req.story_id is distinct from p_story_id then
      raise exception 'client message id already used' using errcode = '23505';
    end if;
    return jsonb_build_object('request_id', v_req.id, 'message_request', true,
                              'status', v_req.status, 'duplicate', true);
  end if;

  -- Story must be published and unexpired; anything the caller cannot see looks like a missing story.
  select s.owner_id, s.audience::text into v_owner, v_audience
    from public.stories s
   where s.id = p_story_id and s.status = 'published' and s.expires_at > now();
  if v_owner is null then
    raise exception 'story not available' using errcode = '42501';
  end if;
  if v_owner = v_actor then
    raise exception 'you cannot reply to your own story' using errcode = '22023';
  end if;

  v_friends := exists (select 1 from public.friend_requests r
                        where r.status::text = 'accepted'
                          and ((r.sender_id = v_actor and r.recipient_id = v_owner)
                            or (r.sender_id = v_owner and r.recipient_id = v_actor)));

  if v_audience = 'public' then
    v_visible := true;
  elsif v_audience = 'followers' then
    v_visible := exists (select 1 from public.follows f
                          where f.follower_id = v_actor and f.following_id = v_owner);
  elsif v_audience = 'friends' then
    v_visible := v_friends;
  end if;  -- 'private' and anything else: not visible to others
  if not v_visible then
    raise exception 'story not available' using errcode = '42501';
  end if;

  if exists (select 1 from public.blocks b
              where (b.blocker_id = v_actor and b.blocked_id = v_owner)
                 or (b.blocker_id = v_owner and b.blocked_id = v_actor)) then
    raise exception 'story not available' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_owner and p.account_status = 'active') then
    raise exception 'story not available' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'story_reply_pair:' || least(v_actor, v_owner)::text || ':' || greatest(v_actor, v_owner)::text, 0));

  select c.id into v_conversation_id
    from public.conversations c
    join public.conversation_members a
      on a.conversation_id = c.id and a.user_id = v_actor and a.left_at is null
    join public.conversation_members b
      on b.conversation_id = c.id and b.user_id = v_owner and b.left_at is null
   where c.conversation_type = 'direct'
   order by c.created_at asc
   limit 1;

  if v_conversation_id is null and not v_friends then
    -- First contact from a non-friend: store as a message request. No conversation is created yet.
    select r.id, r.status::text as status into v_req
      from public.message_requests r
     where r.sender_id = v_actor and r.recipient_id = v_owner;
    if found then
      if v_req.status = 'pending' then
        raise exception 'a message request to this user is already pending' using errcode = '23505';
      end if;
      raise exception 'story not available' using errcode = '42501';  -- declined, blocked, cancelled
    end if;

    insert into public.message_requests (sender_id, recipient_id, initial_message, status, story_id, client_message_id)
    values (v_actor, v_owner, v_body, 'pending', p_story_id, p_client_message_id)
    returning id into v_request_id;

    insert into public.notifications (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
    values (v_owner, v_actor, 'message', 'message_request', v_request_id,
            jsonb_build_object('request_id', v_request_id));

    return jsonb_build_object('request_id', v_request_id, 'message_request', true,
                              'status', 'pending', 'duplicate', false);
  end if;

  if v_conversation_id is null then  -- friends with no conversation yet
    insert into public.conversations (conversation_type, created_by)
    values ('direct', v_actor) returning id into v_conversation_id;
    insert into public.conversation_members (conversation_id, user_id, member_role)
    values (v_conversation_id, v_actor, 'owner'), (v_conversation_id, v_owner, 'member');
  end if;

  perform set_config('app.story_reply_ctx', 'on', true);
  insert into public.messages (conversation_id, sender_id, kind, body, client_message_id, story_id)
  values (v_conversation_id, v_actor, 'text', v_body, p_client_message_id, p_story_id)
  returning id into v_message_id;
  perform set_config('app.story_reply_ctx', 'off', true);

  -- Identifiers only: no story text, media or reply body in the notification.
  insert into public.notifications (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
  values (v_owner, v_actor, 'message', 'story_reply', p_story_id,
          jsonb_build_object('conversation_id', v_conversation_id, 'message_id', v_message_id));

  return jsonb_build_object('message_id', v_message_id, 'conversation_id', v_conversation_id,
                            'message_request', false, 'duplicate', false);
end;
$$;

revoke all on function public.reply_to_story(uuid, text, text) from public, anon;
grant execute on function public.reply_to_story(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------- respond_to_message_request
create or replace function public.respond_to_message_request(
  p_request_id uuid,
  p_action text            -- 'accept' | 'decline' | 'block'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_req record;
  v_conversation_id uuid;
  v_updated int;
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_request_id is null or p_action is null or p_action not in ('accept', 'decline', 'block') then
    raise exception 'action must be accept, decline or block' using errcode = '22023';
  end if;

  select r.* into v_req from public.message_requests r where r.id = p_request_id for update;
  if not found or v_req.recipient_id <> v_actor then
    raise exception 'request not found' using errcode = '42501';
  end if;

  if v_req.status::text <> 'pending' then
    if (p_action = 'accept' and v_req.status::text = 'accepted')
       or (p_action = 'decline' and v_req.status::text = 'declined')
       or (p_action = 'block' and v_req.status::text = 'blocked') then
      return jsonb_build_object('request_id', v_req.id, 'status', v_req.status::text,
                                'conversation_id', v_req.conversation_id, 'duplicate', true);
    end if;
    raise exception 'this request has already been handled' using errcode = '22023';
  end if;

  perform set_config('app.msgreq_ctx', 'on', true);

  if p_action = 'decline' then
    update public.message_requests set status = 'declined', responded_at = now() where id = v_req.id;
    perform set_config('app.msgreq_ctx', 'off', true);
    return jsonb_build_object('request_id', v_req.id, 'status', 'declined', 'duplicate', false);
  end if;

  if p_action = 'block' then
    insert into public.blocks (blocker_id, blocked_id)
    select v_actor, v_req.sender_id
     where not exists (select 1 from public.blocks b
                        where b.blocker_id = v_actor and b.blocked_id = v_req.sender_id);
    update public.message_requests set status = 'blocked', responded_at = now() where id = v_req.id;
    perform set_config('app.msgreq_ctx', 'off', true);
    return jsonb_build_object('request_id', v_req.id, 'status', 'blocked', 'duplicate', false);
  end if;

  -- accept
  if exists (select 1 from public.blocks b
              where (b.blocker_id = v_actor and b.blocked_id = v_req.sender_id)
                 or (b.blocker_id = v_req.sender_id and b.blocked_id = v_actor)) then
    raise exception 'request not available' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_req.sender_id and p.account_status = 'active') then
    raise exception 'request not available' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'story_reply_pair:' || least(v_actor, v_req.sender_id)::text || ':' || greatest(v_actor, v_req.sender_id)::text, 0));

  select c.id into v_conversation_id
    from public.conversations c
    join public.conversation_members a
      on a.conversation_id = c.id and a.user_id = v_actor and a.left_at is null
    join public.conversation_members b
      on b.conversation_id = c.id and b.user_id = v_req.sender_id and b.left_at is null
   where c.conversation_type = 'direct'
   order by c.created_at asc
   limit 1;

  if v_conversation_id is null then
    insert into public.conversations (conversation_type, created_by)
    values ('direct', v_req.sender_id) returning id into v_conversation_id;
    insert into public.conversation_members (conversation_id, user_id, member_role)
    values (v_conversation_id, v_req.sender_id, 'owner'), (v_conversation_id, v_actor, 'member');
  end if;

  -- Become friends: reuse an existing friend_requests row (either direction) or create an accepted one.
  update public.friend_requests
     set status = 'accepted', responded_at = now()
   where (sender_id = v_req.sender_id and recipient_id = v_actor)
      or (sender_id = v_actor and recipient_id = v_req.sender_id);
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    insert into public.friend_requests (sender_id, recipient_id, status, responded_at)
    values (v_req.sender_id, v_actor, 'accepted', now());
  end if;

  -- Deliver the stored reply as the first message, once.
  perform set_config('app.story_reply_ctx', 'on', true);
  insert into public.messages (conversation_id, sender_id, kind, body, client_message_id, story_id)
  select v_conversation_id, v_req.sender_id, 'text', v_req.initial_message, v_req.client_message_id, v_req.story_id
   where coalesce(btrim(v_req.initial_message), '') <> ''
     and (v_req.client_message_id is null
          or not exists (select 1 from public.messages m
                          where m.sender_id = v_req.sender_id and m.client_message_id = v_req.client_message_id));
  perform set_config('app.story_reply_ctx', 'off', true);

  update public.message_requests
     set status = 'accepted', conversation_id = v_conversation_id, responded_at = now()
   where id = v_req.id;
  perform set_config('app.msgreq_ctx', 'off', true);

  insert into public.notifications (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
  values (v_req.sender_id, v_actor, 'message', 'message_request', v_req.id,
          jsonb_build_object('request_id', v_req.id, 'conversation_id', v_conversation_id, 'status', 'accepted'));

  return jsonb_build_object('request_id', v_req.id, 'status', 'accepted',
                            'conversation_id', v_conversation_id, 'friends', true, 'duplicate', false);
end;
$$;

revoke all on function public.respond_to_message_request(uuid, text) from public, anon;
grant execute on function public.respond_to_message_request(uuid, text) to authenticated;
