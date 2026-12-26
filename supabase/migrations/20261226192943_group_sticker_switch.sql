-- Admins can turn stickers off in a group.
create or replace function private.group_sticker_guard() returns trigger
language plpgsql security definer set search_path to '' as $$
declare conv uuid; label text;
begin
  if tg_table_name = 'messages' then conv := new.conversation_id; label := new.body;
  else
    select conversation_id into conv from public.messages where id = new.message_id;
    label := new.file_name;
  end if;
  if coalesce(label,'') ~* '^sticker-[0-9]+\.(webp|png)$'
     and exists(select 1 from public.communities where conversation_id = conv and not stickers_on) then
    raise exception 'Stickers are turned off in this group' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger group_sticker_guard before insert on public.messages for each row execute function private.group_sticker_guard();
create trigger group_sticker_guard before insert on public.message_attachments for each row execute function private.group_sticker_guard();
