-- Podcasts foundation. Additive and safe to re-run. Applied to the live project on 2026-12-25.
-- Media is stored in Backblaze B2 (see the next migration), so there is no Supabase storage bucket.
begin;
create table if not exists public.podcast_shows (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  description text not null default '' check (char_length(description) <= 4000),
  category text not null check (char_length(category) <= 40),
  language text not null default 'English',
  cover_path text,
  visibility text not null default 'public' check (visibility in ('public','unlisted','private')),
  status text not null default 'draft' check (status in ('draft','submitted','published','paused','rejected','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cover_path is null or split_part(cover_path,'/',1) = owner_id::text)
);
create table if not exists public.podcast_episodes (
  id uuid primary key default gen_random_uuid(),
  show_id uuid not null references public.podcast_shows(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 160),
  description text not null default '' check (char_length(description) <= 8000),
  audio_path text,
  cover_path text,
  episode_number int check (episode_number > 0),
  duration_seconds int check (duration_seconds >= 0),
  explicit boolean not null default false,
  allow_download boolean not null default false,
  rights_declared boolean not null default false,
  status text not null default 'draft' check (status in ('draft','processing','scheduled','published','hidden','removed')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.podcast_show_follows (
  show_id uuid references public.podcast_shows(id) on delete cascade,
  user_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (show_id, user_id));
create table if not exists public.podcast_episode_saves (
  episode_id uuid references public.podcast_episodes(id) on delete cascade,
  user_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (episode_id, user_id));
create table if not exists public.podcast_listening_progress (
  episode_id uuid references public.podcast_episodes(id) on delete cascade,
  user_id uuid default auth.uid() references public.profiles(id) on delete cascade,
  position_seconds int not null default 0 check (position_seconds >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(), primary key (episode_id, user_id));
create table if not exists public.podcast_preferences (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  in_feed boolean not null default true,
  frequency text not null default 'occasionally' check (frequency in ('never','occasionally','often')),
  notify_new_episodes boolean not null default true);
create table if not exists public.podcast_reports (
  id uuid primary key default gen_random_uuid(),
  show_id uuid references public.podcast_shows(id) on delete cascade,
  episode_id uuid references public.podcast_episodes(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 1000),
  created_at timestamptz not null default now(),
  check (show_id is not null or episode_id is not null));

create index if not exists podcast_shows_discovery on public.podcast_shows (status, visibility, category, created_at desc);
create index if not exists podcast_shows_owner on public.podcast_shows (owner_id);
create index if not exists podcast_episodes_show on public.podcast_episodes (show_id, published_at desc);
create index if not exists podcast_episodes_latest on public.podcast_episodes (status, published_at desc);
create index if not exists podcast_progress_user on public.podcast_listening_progress (user_id, updated_at desc);
create index if not exists podcast_follows_user on public.podcast_show_follows (user_id);
create index if not exists podcast_saves_user on public.podcast_episode_saves (user_id, created_at desc);

alter table public.podcast_shows enable row level security;
alter table public.podcast_episodes enable row level security;
alter table public.podcast_show_follows enable row level security;
alter table public.podcast_episode_saves enable row level security;
alter table public.podcast_listening_progress enable row level security;
alter table public.podcast_preferences enable row level security;
alter table public.podcast_reports enable row level security;

drop policy if exists show_read on public.podcast_shows;
create policy show_read on public.podcast_shows for select to authenticated using (
  owner_id = auth.uid() or public.has_role('admin') or public.has_role('moderator')
  or (status = 'published' and visibility <> 'private' and not private.users_blocked(owner_id, auth.uid())));
drop policy if exists show_owner on public.podcast_shows;
create policy show_owner on public.podcast_shows for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists episode_read on public.podcast_episodes;
create policy episode_read on public.podcast_episodes for select to authenticated using (
  exists (select 1 from public.podcast_shows s where s.id = show_id and
    (s.owner_id = auth.uid() or public.has_role('admin') or public.has_role('moderator')
     or (podcast_episodes.status in ('published','scheduled') and podcast_episodes.published_at <= now()))));
drop policy if exists episode_owner on public.podcast_episodes;
create policy episode_owner on public.podcast_episodes for all to authenticated
  using (exists (select 1 from public.podcast_shows s where s.id = show_id and s.owner_id = auth.uid()))
  with check (exists (select 1 from public.podcast_shows s where s.id = show_id and s.owner_id = auth.uid()));
drop policy if exists episode_moderate on public.podcast_episodes;
create policy episode_moderate on public.podcast_episodes for update to authenticated
  using (public.has_role('admin') or public.has_role('moderator'))
  with check (public.has_role('admin') or public.has_role('moderator'));
drop policy if exists own_rows on public.podcast_show_follows;
create policy own_rows on public.podcast_show_follows for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.podcast_shows s where s.id = show_id));
drop policy if exists own_rows on public.podcast_episode_saves;
create policy own_rows on public.podcast_episode_saves for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.podcast_episodes e where e.id = episode_id));
drop policy if exists own_rows on public.podcast_listening_progress;
create policy own_rows on public.podcast_listening_progress for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.podcast_episodes e where e.id = episode_id));
drop policy if exists own_rows on public.podcast_preferences;
create policy own_rows on public.podcast_preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists report_insert on public.podcast_reports;
create policy report_insert on public.podcast_reports for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists report_read on public.podcast_reports;
create policy report_read on public.podcast_reports for select to authenticated
  using (reporter_id = auth.uid() or public.has_role('admin') or public.has_role('moderator'));

revoke all on public.podcast_shows, public.podcast_episodes, public.podcast_show_follows, public.podcast_episode_saves,
  public.podcast_listening_progress, public.podcast_preferences, public.podcast_reports from anon, authenticated;
grant select, insert, update, delete on public.podcast_shows, public.podcast_episodes, public.podcast_show_follows,
  public.podcast_episode_saves, public.podcast_listening_progress, public.podcast_preferences to authenticated;
grant select, insert on public.podcast_reports to authenticated;
commit;
