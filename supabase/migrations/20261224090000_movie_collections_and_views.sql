-- NOT YET APPLIED. Requires owner approval.
-- Movie collections (Nollywood, K-Drama, ...) and view counts for rankings.
alter table public.movies add column if not exists region text not null default '' check (char_length(region) <= 30);
grant insert (region) on public.movies to authenticated;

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
revoke execute on function public.record_movie_view(uuid), public.movie_view_counts() from public, anon;
grant execute on function public.record_movie_view(uuid), public.movie_view_counts() to authenticated;
