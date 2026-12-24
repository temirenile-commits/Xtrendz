-- APPLIED to the live database on 2026-12-24 with owner approval (name: movie_collections_series_drafts_coming_soon).
-- Movie collections, series episodes, drafts, Coming Soon and view counts.
alter table public.movies
  add column if not exists region text not null default '' check (char_length(region) <= 30),
  add column if not exists series_title text not null default '' check (char_length(series_title) <= 120),
  add column if not exists season smallint check (season between 1 and 99),
  add column if not exists episode smallint check (episode between 1 and 999),
  add column if not exists release_at timestamptz;
alter table public.movies drop constraint movies_status_check;
alter table public.movies add constraint movies_status_check check (status in ('pending','approved','rejected','removed','draft','scheduled'));
alter table public.movies add constraint movies_scheduled_date check (status <> 'scheduled' or release_at is not null);
grant insert (region, series_title, season, episode, release_at, status) on public.movies to authenticated;

alter policy movies_upload on public.movies with check (uploader_id = (select auth.uid()) and status in ('approved','draft','scheduled'));
alter policy movies_read on public.movies using (
  status in ('approved','scheduled') or uploader_id = (select auth.uid())
  or (status <> 'draft' and (select public.has_role('admin'::public.user_role))));

create or replace function public.publish_movie(p_id uuid, p_release timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.movies
     set status = case when p_release > now() then 'scheduled' else 'approved' end,
         release_at = case when p_release > now() then p_release else null end
   where id = p_id and uploader_id = auth.uid() and status in ('draft','scheduled');
  if not found then raise exception 'This movie cannot be published' using errcode = '42501'; end if;
end $$;

create or replace function public.release_due_movies() returns void
language sql security definer set search_path = '' as $$
  update public.movies set status = 'approved' where status = 'scheduled' and release_at <= now();
$$;

create table if not exists public.movie_views (
  movie_id uuid not null references public.movies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  viewed_on date not null default current_date,
  primary key (movie_id, user_id, viewed_on)
);
alter table public.movie_views enable row level security;
revoke all on public.movie_views from anon, authenticated;
create or replace function public.record_movie_view(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.movie_views (movie_id, user_id)
  select m.id, auth.uid() from public.movies m where m.id = p_id and m.status = 'approved' and auth.uid() is not null
  on conflict do nothing;
$$;
create or replace function public.movie_view_counts() returns table (movie_id uuid, views bigint)
language sql stable security definer set search_path = '' as $$
  select v.movie_id, count(*) from public.movie_views v group by v.movie_id;
$$;
revoke execute on function public.publish_movie(uuid, timestamptz), public.release_due_movies(), public.record_movie_view(uuid), public.movie_view_counts() from public, anon;
grant execute on function public.publish_movie(uuid, timestamptz), public.release_due_movies(), public.record_movie_view(uuid), public.movie_view_counts() to authenticated;

update public.movies set region = 'Hollywood' where id = '42dd0217-e6d9-4391-9c67-09d9b8859009';
