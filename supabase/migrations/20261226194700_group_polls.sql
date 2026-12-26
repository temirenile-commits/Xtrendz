create table public.group_polls(
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  question text not null check (char_length(question) between 3 and 300),
  options text[] not null check (cardinality(options) between 2 and 10),
  multi boolean not null default false,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.group_polls(community_id, created_at desc);
create table public.group_poll_votes(
  poll_id uuid not null references public.group_polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  choice int not null,
  primary key (poll_id, user_id, choice)
);
alter table public.group_polls enable row level security;
alter table public.group_poll_votes enable row level security;
revoke all on public.group_polls, public.group_poll_votes from anon, authenticated;

create function public.group_poll_create(c uuid, p_question text, p_options text[], p_multi boolean default false) returns uuid
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); v uuid; o text[];
begin
  if not private.group_member(c, me) or not exists(select 1 from public.communities where id = c and archived_at is null) then
    raise exception 'You are not in this group' using errcode = '42501'; end if;
  select coalesce(array_agg(left(btrim(x), 100) order by n), '{}') into o
    from unnest(p_options) with ordinality u(x, n) where btrim(x) <> '';
  if cardinality(o) not between 2 and 10 then raise exception 'Give between 2 and 10 choices'; end if;
  if char_length(btrim(coalesce(p_question,''))) not between 3 and 300 then raise exception 'Write a question'; end if;
  if (select count(*) from public.group_polls where author_id = me and created_at > now() - interval '1 minute') >= 3 then
    raise exception 'Slow down and try again in a minute'; end if;
  insert into public.group_polls(community_id, author_id, question, options, multi)
    values (c, me, btrim(p_question), o, coalesce(p_multi,false)) returning id into v;
  return v;
end $$;

create function public.group_poll_list(c uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if not private.group_member(c, me) then raise exception 'You are not in this group' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(row_to_json(q)), '[]') from (
    select p.id, p.question, p.options, p.multi, p.closed_at is not null as closed, p.created_at,
      coalesce(a.display_name, a.username::text) as author, p.author_id = me as mine,
      (select jsonb_agg((select count(*) from public.group_poll_votes v where v.poll_id = p.id and v.choice = i) order by i)
         from generate_series(0, cardinality(p.options) - 1) i) as counts,
      (select count(distinct v.user_id) from public.group_poll_votes v where v.poll_id = p.id) as voters,
      (select coalesce(jsonb_agg(v.choice), '[]') from public.group_poll_votes v where v.poll_id = p.id and v.user_id = me) as my
    from public.group_polls p join public.profiles a on a.id = p.author_id
    where p.community_id = c order by (p.closed_at is null) desc, p.created_at desc limit 50) q);
end $$;

create function public.group_poll_vote(p_poll uuid, p_choices int[]) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); p public.group_polls; ch int[];
begin
  select * into p from public.group_polls where id = p_poll for share;
  if p.id is null or not private.group_member(p.community_id, me) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if p.closed_at is not null then raise exception 'This poll is closed'; end if;
  select coalesce(array_agg(distinct x), '{}') into ch from unnest(p_choices) x;
  if exists(select 1 from unnest(ch) x where x < 0 or x >= cardinality(p.options)) then raise exception 'Unknown choice'; end if;
  if not p.multi and cardinality(ch) > 1 then raise exception 'Pick one choice'; end if;
  delete from public.group_poll_votes where poll_id = p.id and user_id = me;
  insert into public.group_poll_votes select p.id, me, x from unnest(ch) x;
end $$;

create function public.group_poll_end(p_poll uuid, p_delete boolean default false) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); p public.group_polls;
begin
  select * into p from public.group_polls where id = p_poll;
  if p.id is null or not private.group_member(p.community_id, me)
     or not (p.author_id = me or private.group_admin(p.community_id, me)) then
    raise exception 'Not allowed' using errcode = '42501'; end if;
  if p_delete then delete from public.group_polls where id = p.id;
  else update public.group_polls set closed_at = coalesce(closed_at, now()) where id = p.id; end if;
end $$;

revoke all on function public.group_poll_create(uuid,text,text[],boolean), public.group_poll_list(uuid),
  public.group_poll_vote(uuid,int[]), public.group_poll_end(uuid,boolean) from public, anon;
grant execute on function public.group_poll_create(uuid,text,text[],boolean), public.group_poll_list(uuid),
  public.group_poll_vote(uuid,int[]), public.group_poll_end(uuid,boolean) to authenticated;
notify pgrst, 'reload schema';
