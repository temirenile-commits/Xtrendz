create table public.post_views(post_id uuid not null references public.posts(id) on delete cascade, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, viewed_at timestamptz not null default now(), primary key(post_id,user_id));
alter table public.post_views enable row level security;
create policy post_views_insert_own on public.post_views for insert to authenticated with check (user_id=auth.uid() and private.can_view_post(post_id));
create policy post_views_read_own on public.post_views for select to authenticated using (user_id=auth.uid());
create function public.post_view_counts(p_ids uuid[]) returns table(post_id uuid, views bigint) language sql stable security definer set search_path='' as $$ select v.post_id,count(*) from public.post_views v where v.post_id=any(p_ids) and private.can_view_post(v.post_id) group by v.post_id $$;
revoke all on function public.post_view_counts(uuid[]) from public, anon;
grant execute on function public.post_view_counts(uuid[]) to authenticated;
