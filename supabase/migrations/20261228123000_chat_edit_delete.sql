-- Edit and delete rules for direct AND group chats. NOT applied yet.
begin;

create or replace function private.direct_message_window() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and pg_trigger_depth() = 1 then new.created_at := now(); end if;
    return new;
  end if;
  -- only the sender is time-limited; moderators, service jobs and cascades pass through
  if auth.uid() is distinct from old.sender_id or pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.conversation_id is distinct from old.conversation_id or new.sender_id is distinct from old.sender_id then
      raise exception 'A message cannot be moved' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    if new.body is not distinct from old.body and new.deleted_at is not distinct from old.deleted_at and new.kind is not distinct from old.kind then
      return new;
    end if;
  end if;
  if now() > old.created_at + interval '10 minutes' then
    raise exception 'The 10-minute window has passed. You can only delete this for yourself' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.body is distinct from old.body and new.deleted_at is null then new.edited_at := now(); end if;
  return new;
end $$;

create or replace function private.attachment_window() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() = 1 and exists (select 1 from public.messages m where m.id = old.message_id
      and m.sender_id = auth.uid() and now() > m.created_at + interval '10 minutes') then
    raise exception 'The 10-minute window has passed' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists attachment_window on public.message_attachments;
create trigger attachment_window before update or delete on public.message_attachments
  for each row execute function private.attachment_window();

create table if not exists public.message_hidden (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
alter table public.message_hidden enable row level security;
drop policy if exists hidden_own on public.message_hidden;
create policy hidden_own on public.message_hidden for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.messages m where m.id = message_id));
grant select, insert, delete on public.message_hidden to authenticated;

create or replace function private.own_recent_message(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.messages%rowtype;
begin
  select * into m from public.messages where id = p_id and sender_id = auth.uid() and deleted_at is null for update;
  if not found or not exists (select 1 from public.conversation_members c
      where c.conversation_id = m.conversation_id and c.user_id = auth.uid() and c.left_at is null) then
    raise exception 'You can only change your own messages' using errcode = '42501';
  end if;
  if now() > m.created_at + interval '10 minutes' then
    raise exception 'The 10-minute window has passed. You can only delete this for yourself' using errcode = '42501';
  end if;
end $$;

create or replace function public.message_edit(p_id uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.own_recent_message(p_id);
  if coalesce(btrim(p_text), '') = '' then raise exception 'A message cannot be empty'; end if;
  update public.messages set body = btrim(p_text) where id = p_id;
end $$;

create or replace function public.message_delete_everyone(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.own_recent_message(p_id);
  delete from public.message_attachments where message_id = p_id;
  update public.messages set body = '', deleted_at = now() where id = p_id;
end $$;

create or replace function public.message_replace_media(p_id uuid, p_media uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.own_recent_message(p_id);
  if not exists (select 1 from public.user_media where id = p_media and owner_id = auth.uid()) then
    raise exception 'That file is not yours' using errcode = '42501';
  end if;
  delete from public.message_attachments where message_id = p_id;
  insert into public.message_attachments (message_id, storage_path, file_name, mime_type, byte_size)
    select p_id, u.object_path, left(p_name, 200), u.mime_type, u.byte_size from public.user_media u where u.id = p_media;
  update public.messages set edited_at = now() where id = p_id;
end $$;

revoke all on function public.message_edit(uuid, text), public.message_delete_everyone(uuid), public.message_replace_media(uuid, uuid, text) from public, anon;
grant execute on function public.message_edit(uuid, text), public.message_delete_everyone(uuid), public.message_replace_media(uuid, uuid, text) to authenticated;
commit;
