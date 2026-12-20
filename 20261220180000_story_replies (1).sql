-- XTREND Prompt 1.3B correction round 4: story replies.
-- ADDITIVE ONLY. Prepared as source; NOT applied to production. Requires explicit approval.
--
-- Design (smallest safe change):
--   1. messages.story_id links a reply message to the story it answers (nullable, ON DELETE SET NULL).
--   2. A unique index on (conversation_id, sender_id, client_message_id) makes retries idempotent.
--      NOTE: if existing rows already violate this, the CREATE INDEX will fail and must be reviewed first.
--   3. public.reply_to_story(...) is the only write path. It reuses private.can_view_story()
--      (publication status, expiry, blocks, audience), private.users_blocked() and the same
--      message-request rule as create_direct_conversation(). It never creates a second direct
--      conversation for the same pair (advisory lock + lookup) and never duplicates a message.

alter table public.messages
  add column if not exists story_id uuid references public.stories(id) on delete set null;

create index if not exists messages_story_idx on public.messages(story_id) where story_id is not null;

create unique index if not exists messages_client_message_unique
  on public.messages(conversation_id, sender_id, client_message_id)
  where client_message_id is not null;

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
  v_body text := btrim(coalesce(p_body, ''));
  v_allow_requests boolean;
  v_conversation_id uuid;
  v_message_id uuid;
  v_existing uuid;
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
  if p_client_message_id is null or char_length(p_client_message_id) < 8 or char_length(p_client_message_id) > 100 then
    raise exception 'a client message id of 8 to 100 characters is required' using errcode = '22023';
  end if;

  -- Same visibility rule as reading the story: published, unexpired, not blocked, audience allowed.
  -- A story the caller cannot see is reported identically to a missing story (no existence leak).
  if not private.can_view_story(p_story_id) then
    raise exception 'story not available' using errcode = '42501';
  end if;

  select s.owner_id into v_owner from public.stories s where s.id = p_story_id;
  if v_owner is null then
    raise exception 'story not available' using errcode = '42501';
  end if;
  if v_owner = v_actor then
    raise exception 'you cannot reply to your own story' using errcode = '22023';
  end if;
  if private.users_blocked(v_actor, v_owner) then
    raise exception 'story not available' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_owner and p.account_status = 'active') then
    raise exception 'story not available' using errcode = '42501';
  end if;

  -- Serialise concurrent first replies between the same pair so only one conversation is created.
  perform pg_advisory_xact_lock(hashtextextended(least(v_actor, v_owner)::text || ':' || greatest(v_actor, v_owner)::text, 0));

  select c.id into v_conversation_id
    from public.conversations c
    join public.conversation_members a on a.conversation_id = c.id and a.user_id = v_actor and a.left_at is null
    join public.conversation_members b on b.conversation_id = c.id and b.user_id = v_owner and b.left_at is null
   where c.conversation_type = 'direct'
   order by c.created_at asc
   limit 1;

  if v_conversation_id is null then
    select s.allow_message_requests into v_allow_requests
      from public.profile_settings s where s.user_id = v_owner;
    if not coalesce(v_allow_requests, false) and not private.users_are_friends(v_actor, v_owner) then
      raise exception 'this user does not accept message requests' using errcode = '42501';
    end if;
    insert into public.conversations (conversation_type, created_by)
    values ('direct', v_actor) returning id into v_conversation_id;
    insert into public.conversation_members (conversation_id, user_id, member_role)
    values (v_conversation_id, v_actor, 'owner'), (v_conversation_id, v_owner, 'member');
  end if;

  -- Idempotent retry: the same client id in the same conversation returns the original message.
  select m.id into v_existing
    from public.messages m
   where m.conversation_id = v_conversation_id
     and m.sender_id = v_actor
     and m.client_message_id = p_client_message_id;
  if v_existing is not null then
    return jsonb_build_object('message_id', v_existing, 'conversation_id', v_conversation_id, 'duplicate', true);
  end if;

  insert into public.messages (conversation_id, sender_id, kind, body, client_message_id, story_id)
  values (v_conversation_id, v_actor, 'text', v_body, p_client_message_id, p_story_id)
  returning id into v_message_id;

  insert into public.notifications (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
  values (v_owner, v_actor, 'message', 'story_reply', p_story_id,
          jsonb_build_object('conversation_id', v_conversation_id, 'message_id', v_message_id));

  return jsonb_build_object('message_id', v_message_id, 'conversation_id', v_conversation_id, 'duplicate', false);
end;
$$;

revoke all on function public.reply_to_story(uuid, text, text) from public, anon;
grant execute on function public.reply_to_story(uuid, text, text) to authenticated;
