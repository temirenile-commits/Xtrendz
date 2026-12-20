-- Xtrend Stage 1, Prompt 1.1 correction.
-- Move the internal membership helper out of the exposed public API schema.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.left_at is null
  );
$$;

revoke all on function private.is_conversation_member(uuid) from public, anon;
grant execute on function private.is_conversation_member(uuid) to authenticated;

alter policy conversations_member_read on public.conversations
using (private.is_conversation_member(id));

alter policy messages_member_read on public.messages
using (private.is_conversation_member(conversation_id));

alter policy messages_member_insert on public.messages
with check (sender_id = (select auth.uid()) and private.is_conversation_member(conversation_id));

alter policy messages_sender_update on public.messages
using (sender_id = (select auth.uid()) and private.is_conversation_member(conversation_id))
with check (sender_id = (select auth.uid()) and private.is_conversation_member(conversation_id));

alter policy attachments_member_read on public.message_attachments
using (exists (
  select 1
  from public.messages m
  where m.id = message_id
    and private.is_conversation_member(m.conversation_id)
));

alter policy receipts_member_read on public.message_receipts
using (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);

alter policy receipts_self_insert on public.message_receipts
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);

alter policy conversation_members_active_member_read on public.conversation_members
using (private.is_conversation_member(conversation_id));

-- The old public helper accepted an arbitrary p_user_id and could be probed
-- through the exposed RPC surface. Remove it after all policy dependencies move.
drop function public.is_conversation_member(uuid, uuid);
