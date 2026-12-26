create table public.group_statuses(
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 500),
  media_path text,
  mime_type text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  check (body <> '' or media_path is not null)
);
create index on public.group_statuses(community_id, expires_at);
alter table public.group_statuses enable row level security;
revoke all on public.group_statuses from anon, authenticated;
grant select, delete on public.group_statuses to authenticated;
grant insert (community_id, body, media_path, mime_type) on public.group_statuses to authenticated;

create policy group_status_read on public.group_statuses for select to authenticated
  using (expires_at > now() and private.group_member(community_id, auth.uid()));
create policy group_status_add on public.group_statuses for insert to authenticated
  with check (author_id = auth.uid() and private.group_member(community_id, auth.uid())
    and exists(select 1 from public.communities g where g.id = community_id and g.archived_at is null
      and (g.who_can_post = 'members' or private.group_admin(g.id, auth.uid())))
    and (media_path is null or media_path like community_id::text || '/' || auth.uid()::text || '/%'));
create policy group_status_remove on public.group_statuses for delete to authenticated
  using (author_id = auth.uid() or private.group_admin(community_id, auth.uid()));

create or replace function private.group_path_member(p_name text) returns boolean
language sql stable security definer set search_path to '' as $$
  select case when split_part(p_name,'/',1) ~ '^[0-9a-f-]{36}$'
    then private.group_member(split_part(p_name,'/',1)::uuid, auth.uid()) else false end $$;

insert into storage.buckets(id, name, public, file_size_limit) values ('group-status','group-status', false, 26214400)
  on conflict (id) do nothing;
create policy group_status_media_read on storage.objects for select to authenticated
  using (bucket_id = 'group-status' and private.group_path_member(name));
create policy group_status_media_add on storage.objects for insert to authenticated
  with check (bucket_id = 'group-status' and private.group_path_member(name) and split_part(name,'/',2) = auth.uid()::text);
