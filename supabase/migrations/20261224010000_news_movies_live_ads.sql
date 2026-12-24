-- News channels and items, user-uploaded movies, and the viewer threshold for ads in live streams.
create table public.news_categories(slug text primary key, name text not null, tag text not null unique, sort int not null default 0);
insert into public.news_categories values
 ('world','World','worldnews',1),('local','Local','localnews',2),('politics','Politics','politicsnews',3),('business','Business','businessnews',4),
 ('sport','Sport','sportnews',5),('tech','Tech','technews',6),('entertainment','Entertainment','entertainmentnews',7),('health','Health','healthnews',8);

create table public.news_channels(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 60),
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,30}$'),
  about text not null default '' check (char_length(about) <= 500),
  status text not null default 'pending' check (status in ('pending','verified','rejected','suspended')),
  reviewed_by uuid references public.profiles(id), reviewed_at timestamptz,
  created_at timestamptz not null default now());

create table public.news_items(
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.news_channels(id) on delete cascade,
  category text not null references public.news_categories(slug),
  kind text not null check (kind in ('article','video','live')),
  headline text not null check (char_length(btrim(headline)) between 3 and 160),
  post_id uuid unique references public.posts(id) on delete cascade,
  rtc_session_id uuid unique references public.rtc_sessions(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((kind = 'live' and rtc_session_id is not null and post_id is null) or (kind <> 'live' and post_id is not null and rtc_session_id is null)));
create index news_items_recent on public.news_items(category, created_at desc);
create index news_items_channel on public.news_items(channel_id, created_at desc);

create table public.movies(
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  synopsis text not null default '' check (char_length(synopsis) <= 1000),
  genre text not null default 'Other' check (char_length(genre) <= 30),
  video_path text not null unique, poster_path text unique,
  rights_confirmed boolean not null check (rights_confirmed),
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  reviewed_by uuid references public.profiles(id), reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (video_path like uploader_id::text || '/%'),
  check (poster_path is null or poster_path like uploader_id::text || '/%'));
create index movies_recent on public.movies(status, created_at desc);

create table public.ad_settings(id boolean primary key default true check (id), live_min_viewers int not null default 50 check (live_min_viewers >= 1));
insert into public.ad_settings default values;

alter table public.news_categories enable row level security;
alter table public.news_channels enable row level security;
alter table public.news_items enable row level security;
alter table public.movies enable row level security;
alter table public.ad_settings enable row level security;
revoke all on public.news_categories, public.news_channels, public.news_items, public.movies, public.ad_settings from anon, authenticated;
grant select on public.news_categories, public.news_channels, public.news_items, public.movies to authenticated;
grant insert (owner_id, name, handle, about) on public.news_channels to authenticated;
grant update (about) on public.news_channels to authenticated;
grant insert (channel_id, category, kind, headline, post_id, rtc_session_id) on public.news_items to authenticated;
grant delete on public.news_items to authenticated;
grant insert (uploader_id, title, synopsis, genre, video_path, poster_path, rights_confirmed) on public.movies to authenticated;
grant delete on public.movies to authenticated;

create policy news_categories_read on public.news_categories for select to authenticated using (true);
create policy news_channels_read on public.news_channels for select to authenticated
  using (status = 'verified' or owner_id = (select auth.uid()) or (select public.has_role('admin')));
create policy news_channels_apply on public.news_channels for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'pending');
create policy news_channels_edit on public.news_channels for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy news_items_read on public.news_items for select to authenticated using (
  exists (select 1 from public.news_channels c where c.id = channel_id
          and (c.owner_id = (select auth.uid()) or (select public.has_role('admin'))
               or (c.status = 'verified' and (post_id is null or (select private.can_view_post(news_items.post_id)))))));
create policy news_items_publish on public.news_items for insert to authenticated with check (
  exists (select 1 from public.news_channels c where c.id = channel_id and c.owner_id = (select auth.uid()) and c.status = 'verified')
  and (post_id is null or exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid())
        and p.status::text = 'published' and p.audience::text = 'public' and p.anonymous_mode::text = 'none'))
  and (rtc_session_id is null or exists (select 1 from public.rtc_sessions s where s.id = rtc_session_id and s.owner_id = (select auth.uid())
        and s.session_type = 'live' and s.status = 'active')));
create policy news_items_delete on public.news_items for delete to authenticated using (
  exists (select 1 from public.news_channels c where c.id = channel_id and c.owner_id = (select auth.uid())) or (select public.has_role('admin')));

create policy movies_read on public.movies for select to authenticated
  using (status = 'approved' or uploader_id = (select auth.uid()) or (select public.has_role('admin')));
create policy movies_upload on public.movies for insert to authenticated
  with check (uploader_id = (select auth.uid()) and status = 'pending');
create policy movies_delete on public.movies for delete to authenticated
  using (uploader_id = (select auth.uid()) or (select public.has_role('admin')));

-- Private bucket: files are only reachable through short-lived signed links.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('movie-media', 'movie-media', false, 52428800, array['video/mp4','video/webm','video/quicktime','image/jpeg','image/png','image/webp']);
create policy movie_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'movie-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy movie_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'movie-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.has_role('admin'))));
create policy movie_media_read on storage.objects for select to authenticated
  using (bucket_id = 'movie-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.has_role('admin'))
    or exists (select 1 from public.movies m where m.status = 'approved' and (m.video_path = objects.name or m.poster_path = objects.name))));

create function public.review_news_channel(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin') then raise exception 'admin only' using errcode = '42501'; end if;
  if p_status not in ('verified','rejected','suspended') then raise exception 'invalid status'; end if;
  update public.news_channels set status = p_status, reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
end $$;
create function public.review_movie(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role('admin') then raise exception 'admin only' using errcode = '42501'; end if;
  if p_status not in ('approved','rejected','removed') then raise exception 'invalid status'; end if;
  update public.movies set status = p_status, reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
end $$;
-- The server decides whether a live stream is busy enough to carry ads.
create function public.live_ad_eligible(p_session_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rtc_sessions s where s.id = p_session_id and s.status = 'active' and s.session_type = 'live')
     and (select count(*) from public.rtc_session_members m where m.session_id = p_session_id and m.role::text = 'audience' and m.left_at is null)
         >= (select live_min_viewers from public.ad_settings)
$$;
revoke all on function public.review_news_channel(uuid,text), public.review_movie(uuid,text), public.live_ad_eligible(uuid) from public, anon;
grant execute on function public.review_news_channel(uuid,text), public.review_movie(uuid,text), public.live_ad_eligible(uuid) to authenticated;
