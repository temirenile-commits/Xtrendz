-- Xtrend Stage 1, Prompt 1.1
-- Conversation membership authorization hardening.
-- Prepared for review; intentionally not applied to the live project.

-- Keep membership changes behind explicit, authenticated RPCs.
revoke insert, update, delete on table public.conversations from anon, authenticated;
revoke insert, update, delete on table public.conversation_members from anon, authenticated;

-- Private membership is visible only to an active member of that conversation.
drop policy if exists conversation_members_member_read on public.conversation_members;
create policy conversation_members_active_member_read
on public.conversation_members
for select
using (public.is_conversation_member(conversation_id));

-- Conversation metadata may be changed only by its creator. A trigger below
-- prevents changing ownership or direct/group type through this path.
drop policy if exists conversations_creator_update on public.conversations;
create policy conversations_creator_update
on public.conversations
for update
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

-- Remove the vulnerable table-level membership mutation policies.
drop policy if exists conversation_members_owner_insert on public.conversation_members;
drop policy if exists conversation_members_self_update on public.conversation_members;
drop policy if exists conversation_members_owner_delete on public.conversation_members;

create or replace function public.prevent_conversation_identity_change()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if new.created_by is distinct from old.created_by
     or new.conversation_type is distinct from old.conversation_type then
    raise exception 'conversation ownership and type are immutable';
  end if;
  return new;
end;
$$;

drop trigger if exists conversations_identity_immutable on public.conversations;
create trigger conversations_identity_immutable
before update on public.conversations
for each row execute function public.prevent_conversation_identity_change();

-- The helper is used by RLS, but must not be callable through an open RPC
-- surface by anonymous users.
revoke execute on function public.is_conversation_member(uuid, uuid) from public, anon;
grant execute on function public.is_conversation_member(uuid, uuid) to authenticated;

-- Create a direct conversation and its two memberships atomically.
create or replace function public.create_direct_conversation(p_target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_conversation_id uuid;
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_target_user_id is null or p_target_user_id = v_actor then
    raise exception 'a direct conversation requires another user';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_target_user_id and p.account_status = 'active'
  ) then
    raise exception 'target user is not available';
  end if;

  insert into public.conversations (conversation_type, created_by)
  values ('direct', v_actor)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, member_role)
  values
    (v_conversation_id, v_actor, 'owner'),
    (v_conversation_id, p_target_user_id, 'member');

  return v_conversation_id;
end;
$$;

-- Create a group and its initial members atomically. The creator is always the
-- owner; duplicate IDs and the creator's ID are harmlessly deduplicated.
create or replace function public.create_group_conversation(
  p_title text,
  p_member_ids uuid[] default '{}'::uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_conversation_id uuid;
  v_missing_count integer;
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then
    raise exception 'group title must contain 1 to 120 characters';
  end if;

  select count(*) into v_missing_count
  from (
    select distinct x as user_id
    from unnest(coalesce(p_member_ids, '{}'::uuid[])) as t(x)
    where x <> v_actor
  ) requested
  left join public.profiles p on p.id = requested.user_id and p.account_status = 'active'
  where p.id is null;
  if v_missing_count > 0 then
    raise exception 'one or more requested members are unavailable';
  end if;

  insert into public.conversations (conversation_type, title, created_by)
  values ('group', btrim(p_title), v_actor)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, member_role)
  values (v_conversation_id, v_actor, 'owner');

  insert into public.conversation_members (conversation_id, user_id, member_role)
  select v_conversation_id, x, 'member'
  from unnest(coalesce(p_member_ids, '{}'::uuid[])) as t(x)
  where x <> v_actor
  on conflict (conversation_id, user_id) do nothing;

  return v_conversation_id;
end;
$$;

create or replace function public.add_group_member(
  p_conversation_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_role public.member_role;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_user_id is null or p_user_id = v_actor then raise exception 'invalid member'; end if;
  select cm.member_role into v_role
  from public.conversation_members cm
  where cm.conversation_id = p_conversation_id and cm.user_id = v_actor and cm.left_at is null;
  if v_role is null or v_role not in ('owner','admin') then raise exception 'only an owner or admin may add group members'; end if;
  if not exists (select 1 from public.conversations c where c.id = p_conversation_id and c.conversation_type = 'group') then raise exception 'members may only be added to groups'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id and p.account_status = 'active') then raise exception 'target user is not available'; end if;
  insert into public.conversation_members (conversation_id, user_id, member_role)
  values (p_conversation_id, p_user_id, 'member')
  on conflict (conversation_id, user_id) do update set left_at = null;
end;
$$;

create or replace function public.update_my_conversation_membership(
  p_conversation_id uuid,
  p_muted_until timestamptz default null,
  p_last_read_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := (select auth.uid());
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.conversation_members
  set muted_until = p_muted_until, last_read_at = p_last_read_at
  where conversation_id = p_conversation_id and user_id = v_actor and left_at is null;
  if not found then raise exception 'active membership not found'; end if;
end;
$$;

create or replace function public.leave_conversation(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := (select auth.uid()); v_role public.member_role;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select member_role into v_role from public.conversation_members
  where conversation_id = p_conversation_id and user_id = v_actor and left_at is null;
  if v_role is null then raise exception 'active membership not found'; end if;
  if v_role = 'owner' then raise exception 'conversation owner cannot leave without an ownership transfer'; end if;
  update public.conversation_members set left_at = now()
  where conversation_id = p_conversation_id and user_id = v_actor;
end;
$$;

create or replace function public.remove_group_member(
  p_conversation_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := (select auth.uid()); v_role public.member_role; v_target_role public.member_role;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select member_role into v_role from public.conversation_members where conversation_id=p_conversation_id and user_id=v_actor and left_at is null;
  select member_role into v_target_role from public.conversation_members where conversation_id=p_conversation_id and user_id=p_user_id and left_at is null;
  if v_role is null or v_role not in ('owner','admin') then raise exception 'only an owner or admin may remove members'; end if;
  if v_target_role = 'owner' then raise exception 'conversation ownership cannot be removed'; end if;
  delete from public.conversation_members where conversation_id=p_conversation_id and user_id=p_user_id;
end;
$$;

create or replace function public.update_group_member_role(
  p_conversation_id uuid,
  p_user_id uuid,
  p_role public.member_role
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := (select auth.uid()); v_actor_role public.member_role; v_target_role public.member_role;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_role not in ('member','admin') then raise exception 'owner transfer is not available through this operation'; end if;
  select member_role into v_actor_role from public.conversation_members where conversation_id=p_conversation_id and user_id=v_actor and left_at is null;
  select member_role into v_target_role from public.conversation_members where conversation_id=p_conversation_id and user_id=p_user_id and left_at is null;
  if v_actor_role is distinct from 'owner' then raise exception 'only the owner may change member roles'; end if;
  if v_target_role is null then raise exception 'active membership not found'; end if;
  if v_target_role = 'owner' then raise exception 'conversation ownership cannot be changed through this operation'; end if;
  update public.conversation_members set member_role=p_role where conversation_id=p_conversation_id and user_id=p_user_id;
end;
$$;

-- Restrict all new RPCs to signed-in users. SECURITY DEFINER functions use the
-- explicit search_path above and derive the actor from auth.uid().
revoke all on function public.create_direct_conversation(uuid) from public, anon;
revoke all on function public.create_group_conversation(text, uuid[]) from public, anon;
revoke all on function public.add_group_member(uuid, uuid) from public, anon;
revoke all on function public.update_my_conversation_membership(uuid, timestamptz, timestamptz) from public, anon;
revoke all on function public.leave_conversation(uuid) from public, anon;
revoke all on function public.remove_group_member(uuid, uuid) from public, anon;
revoke all on function public.update_group_member_role(uuid, uuid, public.member_role) from public, anon;
grant execute on function public.create_direct_conversation(uuid) to authenticated;
grant execute on function public.create_group_conversation(text, uuid[]) to authenticated;
grant execute on function public.add_group_member(uuid, uuid) to authenticated;
grant execute on function public.update_my_conversation_membership(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.leave_conversation(uuid) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.update_group_member_role(uuid, uuid, public.member_role) to authenticated;

-- A trigger function is invoked by PostgreSQL, not by the REST caller.
revoke execute on function public.prevent_conversation_identity_change() from public, anon, authenticated;
revoke execute on function public.touch_conversation_last_message() from public, anon, authenticated;
