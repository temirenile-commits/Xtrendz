-- Direct chats only: edit and delete-for-everyone close 10 minutes after the server-recorded send time.
-- Group chats are unchanged. NOT applied yet.
begin;
create or replace function private.direct_message_window() returns trigger
language plpgsql security definer set search_path = '' as $$
declare conv uuid;
begin
  conv := case when tg_op = 'INSERT' then new.conversation_id else old.conversation_id end;
  -- service jobs and cascades pass through
  if auth.uid() is null or pg_trigger_depth() > 1 or not exists (
    select 1 from public.conversations c where c.id = conv and c.conversation_type::text = 'direct') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.created_at := now();  -- never trust the device clock
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.conversation_id is distinct from old.conversation_id or new.sender_id is distinct from old.sender_id then
      raise exception 'A message cannot be moved' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    if new.body is distinct from old.body or new.deleted_at is distinct from old.deleted_at or new.kind is distinct from old.kind then
      if now() > old.created_at + interval '10 minutes' then
        raise exception 'The 10-minute window to edit or delete for everyone has passed' using errcode = '42501';
      end if;
      if new.body is distinct from old.body and new.deleted_at is null then new.edited_at := now(); end if;
    end if;
    return new;
  end if;
  if now() > old.created_at + interval '10 minutes' then
    raise exception 'The 10-minute window to delete for everyone has passed' using errcode = '42501';
  end if;
  return old;
end $$;
drop trigger if exists direct_message_window on public.messages;
create trigger direct_message_window before insert or update or delete on public.messages
  for each row execute function private.direct_message_window();
commit;
