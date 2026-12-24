-- What each person likes in News and Movies, and when the Home pop-up ad may show.
create table public.content_interests(
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('news','movie')),
  key text not null check (char_length(key) between 1 and 30),
  score int not null default 0 check (score between 0 and 1000),
  picked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, key));
alter table public.content_interests enable row level security;
revoke all on public.content_interests from anon, authenticated;
grant select, delete on public.content_interests to authenticated;
create policy content_interests_own_read on public.content_interests for select to authenticated using (user_id = (select auth.uid()));
create policy content_interests_own_delete on public.content_interests for delete to authenticated using (user_id = (select auth.uid()));

create function public.record_interest(p_kind text, p_key text, p_weight int default 1, p_picked boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '28000'; end if;
  insert into public.content_interests as c (user_id, kind, key, score, picked)
  values (auth.uid(), p_kind, p_key, greatest(0, least(coalesce(p_weight, 1), 3)), coalesce(p_picked, false))
  on conflict (user_id, kind, key) do update
    set score = least(1000, c.score + excluded.score), picked = c.picked or excluded.picked, updated_at = now();
end $$;

alter table public.ad_settings add column home_min_active_users int not null default 50 check (home_min_active_users >= 1);
create function public.home_ad_eligible() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and
    (select count(*) from public.user_presence where last_seen_at > now() - interval '60 seconds')
      >= (select home_min_active_users from public.ad_settings)
$$;
revoke all on function public.record_interest(text,text,int,boolean), public.home_ad_eligible() from public, anon;
grant execute on function public.record_interest(text,text,int,boolean), public.home_ad_eligible() to authenticated;
