create table public.group_anon_posts(
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.group_anon_posts(community_id, created_at desc);
alter table public.group_anon_posts enable row level security;
revoke all on public.group_anon_posts from anon, authenticated;

-- who wrote what is kept apart and is never returned to members or group admins
create table private.group_anon_authors(
  post_id uuid primary key references public.group_anon_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade
);
alter table private.group_anon_authors enable row level security;
revoke all on private.group_anon_authors from public, anon, authenticated;

create function public.group_anon_post(c uuid, p_body text) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); mode text; v uuid;
begin
  select anon_by into mode from public.communities where id = c and archived_at is null;
  if not private.group_member(c, me) then raise exception 'You are not in this group' using errcode = '42501'; end if;
  if mode = 'off' then raise exception 'Anonymous posts are turned off in this group' using errcode = '42501'; end if;
  if mode = 'admins' and not private.group_admin(c, me) then raise exception 'Only admins can post anonymously here' using errcode = '42501'; end if;
  if (select count(*) from public.group_anon_posts p join private.group_anon_authors a on a.post_id = p.id
      where a.author_id = me and p.created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Slow down and try again in a minute'; end if;
  insert into public.group_anon_posts(community_id, body) values (c, btrim(p_body)) returning id into v;
  insert into private.group_anon_authors values (v, me);
end $$;

create function public.group_anon_list(c uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if not private.group_member(c, me) then raise exception 'You are not in this group' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(row_to_json(q)), '[]') from (
    select p.id, p.body, p.created_at, a.author_id = me as mine
    from public.group_anon_posts p join private.group_anon_authors a on a.post_id = p.id
    where p.community_id = c order by p.created_at desc limit 100) q);
end $$;

create function public.group_anon_delete(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  delete from public.group_anon_posts p where p.id = p_id and private.group_member(p.community_id, me)
    and (private.group_admin(p.community_id, me)
      or exists(select 1 from private.group_anon_authors a where a.post_id = p.id and a.author_id = me));
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
end $$;

revoke all on function public.group_anon_post(uuid,text), public.group_anon_list(uuid), public.group_anon_delete(uuid) from public, anon;
grant execute on function public.group_anon_post(uuid,text), public.group_anon_list(uuid), public.group_anon_delete(uuid) to authenticated;
notify pgrst, 'reload schema';
