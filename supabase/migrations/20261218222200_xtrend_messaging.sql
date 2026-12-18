create type public.conversation_type as enum ('direct','group');
create type public.member_role as enum ('member','admin','owner');
create type public.message_kind as enum ('text','image','video','audio','file','system');
create type public.message_request_status as enum ('pending','accepted','declined','cancelled');

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  conversation_type public.conversation_type not null default 'direct',
  title text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((conversation_type = 'group' and title is not null and char_length(title) between 1 and 120) or conversation_type = 'direct')
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role public.member_role not null default 'member',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  muted_until timestamptz,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind public.message_kind not null default 'text',
  body text not null default '' check (char_length(body) <= 10000),
  reply_to_id uuid references public.messages(id) on delete set null,
  client_message_id text,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (sender_id, client_message_id)
);

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size >= 0),
  width integer,
  height integer,
  duration_ms integer,
  created_at timestamptz not null default now()
);

create table public.message_receipts (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  delivered_at timestamptz,
  read_at timestamptz,
  primary key (message_id, user_id)
);

create table public.message_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  initial_message text not null default '' check (char_length(initial_message) <= 2000),
  status public.message_request_status not null default 'pending',
  conversation_id uuid references public.conversations(id) on delete set null,
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (sender_id, recipient_id),
  check (sender_id <> recipient_id)
);

create index conversations_created_by_idx on public.conversations(created_by, updated_at desc);
create index conversation_members_user_idx on public.conversation_members(user_id, joined_at desc);
create index messages_conversation_created_idx on public.messages(conversation_id, created_at desc);
create index messages_sender_created_idx on public.messages(sender_id, created_at desc);
create index message_attachments_message_idx on public.message_attachments(message_id);
create index message_receipts_user_idx on public.message_receipts(user_id, read_at);
create index message_requests_recipient_status_idx on public.message_requests(recipient_id, status, created_at desc);
create index message_requests_sender_status_idx on public.message_requests(sender_id, status, created_at desc);

create or replace function public.is_conversation_member(p_conversation_id uuid, p_user_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = coalesce(p_user_id, (select auth.uid()))
      and cm.left_at is null
  );
$$;

create or replace function public.touch_conversation_last_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.conversations
     set last_message_at = new.created_at, updated_at = new.created_at
   where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
after insert on public.messages
for each row execute function public.touch_conversation_last_message();

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;
alter table public.message_receipts enable row level security;
alter table public.message_requests enable row level security;

create policy conversations_member_read on public.conversations
for select using (public.is_conversation_member(id));
create policy conversations_creator_insert on public.conversations
for insert with check (created_by = (select auth.uid()));
create policy conversations_creator_update on public.conversations
for update using (created_by = (select auth.uid()) or public.is_conversation_member(id))
with check (created_by = (select auth.uid()) or public.is_conversation_member(id));
create policy conversations_creator_delete on public.conversations
for delete using (created_by = (select auth.uid()));

create policy conversation_members_member_read on public.conversation_members
for select using (user_id = (select auth.uid()) or public.is_conversation_member(conversation_id));
create policy conversation_members_owner_insert on public.conversation_members
for insert with check (
  user_id = (select auth.uid())
  or exists (select 1 from public.conversations c where c.id = conversation_id and c.created_by = (select auth.uid()))
  or exists (select 1 from public.conversation_members cm where cm.conversation_id = conversation_id and cm.user_id = (select auth.uid()) and cm.member_role in ('owner','admin') and cm.left_at is null)
);
create policy conversation_members_self_update on public.conversation_members
for update using (user_id = (select auth.uid()) or public.is_conversation_member(conversation_id))
with check (user_id = (select auth.uid()) or public.is_conversation_member(conversation_id));
create policy conversation_members_owner_delete on public.conversation_members
for delete using (user_id = (select auth.uid()) or exists (select 1 from public.conversations c where c.id = conversation_id and c.created_by = (select auth.uid())));

create policy messages_member_read on public.messages
for select using (public.is_conversation_member(conversation_id));
create policy messages_member_insert on public.messages
for insert with check (sender_id = (select auth.uid()) and public.is_conversation_member(conversation_id));
create policy messages_sender_update on public.messages
for update using (sender_id = (select auth.uid()) and public.is_conversation_member(conversation_id))
with check (sender_id = (select auth.uid()) and public.is_conversation_member(conversation_id));
create policy messages_sender_delete on public.messages
for delete using (sender_id = (select auth.uid()));

create policy attachments_member_read on public.message_attachments
for select using (exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id)));
create policy attachments_sender_insert on public.message_attachments
for insert with check (exists (select 1 from public.messages m where m.id = message_id and m.sender_id = (select auth.uid())));
create policy attachments_sender_delete on public.message_attachments
for delete using (exists (select 1 from public.messages m where m.id = message_id and m.sender_id = (select auth.uid())));

create policy receipts_member_read on public.message_receipts
for select using (user_id = (select auth.uid()) or exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id)));
create policy receipts_self_insert on public.message_receipts
for insert with check (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id)));
create policy receipts_self_update on public.message_receipts
for update using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy message_requests_participant_read on public.message_requests
for select using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
create policy message_requests_sender_insert on public.message_requests
for insert with check (sender_id = (select auth.uid()));
create policy message_requests_recipient_update on public.message_requests
for update using (recipient_id = (select auth.uid()) or sender_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()) or sender_id = (select auth.uid()));

revoke execute on function public.touch_conversation_last_message() from anon, authenticated;

alter publication supabase_realtime add table public.conversations;
alter publication supabase_realtime add table public.conversation_members;
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.message_attachments;
alter publication supabase_realtime add table public.message_receipts;
alter publication supabase_realtime add table public.message_requests;
