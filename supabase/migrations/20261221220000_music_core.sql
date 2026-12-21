-- Music core schema for Xtrend. Additive only: new tables, no changes to existing ones.
-- Spotify catalogue results are NOT stored here (fetched live via the `spotify` Edge Function);
-- playlists and history may reference a Spotify track by id (spotify_track_id).
-- Royalties apply only to Xtrend-native tracks. The ledger is written by server code (service role) only.

create or replace function public.music_owns_artist(p_artist uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from public.music_artists a where a.id = p_artist and a.owner_id = auth.uid())
      or public.has_role('admin'::user_role);
end $$;

create table public.music_artists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  bio text check (char_length(bio) <= 2000),
  avatar_url text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.music_artists(owner_id);

-- music_albums defined before functions that reference them
create table public.music_albums (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.music_artists(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  cover_url text,
  release_date date,
  status text not null default 'draft' check (status in ('draft','published','removed')),
  created_at timestamptz not null default now()
);
create index on public.music_albums(artist_id);

create table public.music_tracks (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.music_artists(id) on delete cascade,
  album_id uuid references public.music_albums(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  duration_ms integer not null default 0 check (duration_ms >= 0),
  audio_path text,
  explicit boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','removed')),
  created_at timestamptz not null default now()
);
create index on public.music_tracks(artist_id);
create index on public.music_tracks(album_id);

create table public.music_track_credits (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.music_tracks(id) on delete cascade,
  person_name text not null check (char_length(person_name) between 1 and 120),
  role text not null check (char_length(role) between 1 and 60)
);
create index on public.music_track_credits(track_id);

create table public.music_rights (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.music_tracks(id) on delete cascade,
  rights_holder text not null,
  share_bps integer not null check (share_bps between 0 and 10000),
  territory text not null default 'WW',
  created_at timestamptz not null default now()
);
create index on public.music_rights(track_id);

create table public.music_licenses (
  id uuid primary key default gen_random_uuid(),
  rights_id uuid not null references public.music_rights(id) on delete cascade,
  licensee text not null,
  kind text not null default 'streaming',
  valid_from date,
  valid_to date,
  document_path text,
  created_at timestamptz not null default now()
);
create index on public.music_licenses(rights_id);

create table public.music_playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.music_playlists(owner_id);

create table public.music_playlist_tracks (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.music_playlists(id) on delete cascade,
  position integer not null default 0,
  track_id uuid references public.music_tracks(id) on delete cascade,
  spotify_track_id text check (spotify_track_id ~ '^[A-Za-z0-9]{22}$'),
  added_at timestamptz not null default now(),
  check ((track_id is not null) <> (spotify_track_id is not null))
);
create index on public.music_playlist_tracks(playlist_id, position);

create table public.music_listening_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  track_id uuid references public.music_tracks(id) on delete set null,
  spotify_track_id text check (spotify_track_id ~ '^[A-Za-z0-9]{22}$'),
  ms_played integer not null default 0 check (ms_played >= 0),
  listened_at timestamptz not null default now(),
  check ((track_id is not null) or (spotify_track_id is not null))
);
create index on public.music_listening_history(user_id, listened_at desc);

create table public.music_stream_events (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.music_tracks(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  ms_played integer not null default 0 check (ms_played >= 0),
  counted boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.music_stream_events(track_id, created_at desc);

create table public.music_royalty_ledger (
  id uuid primary key default gen_random_uuid(),
  stream_event_id uuid references public.music_stream_events(id) on delete set null,
  artist_id uuid not null references public.music_artists(id) on delete restrict,
  amount_micros bigint not null,
  currency char(3) not null default 'USD',
  status text not null default 'accrued' check (status in ('accrued','paid','void')),
  created_at timestamptz not null default now()
);
create index on public.music_royalty_ledger(artist_id, created_at desc);

revoke all on function public.music_owns_artist(uuid) from public, anon;
grant execute on function public.music_owns_artist(uuid) to authenticated;

-- RLS
do $$ declare t text; begin
  foreach t in array array['music_artists','music_albums','music_tracks','music_track_credits','music_rights','music_licenses',
    'music_playlists','music_playlist_tracks','music_listening_history','music_stream_events','music_royalty_ledger'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop; end $$;

grant select on public.music_artists, public.music_albums, public.music_tracks, public.music_track_credits to anon, authenticated;
grant insert, update, delete on public.music_artists, public.music_albums, public.music_tracks, public.music_track_credits,
  public.music_playlists, public.music_playlist_tracks to authenticated;
grant select, insert, update, delete on public.music_rights, public.music_licenses to authenticated;
grant select on public.music_playlists, public.music_playlist_tracks to authenticated;
grant select, insert, delete on public.music_listening_history to authenticated;
grant insert on public.music_stream_events to authenticated;
grant select on public.music_stream_events, public.music_royalty_ledger to authenticated;

create policy artists_read on public.music_artists for select using (true);
create policy artists_ins on public.music_artists for insert to authenticated with check (owner_id = auth.uid());
create policy artists_upd on public.music_artists for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy artists_del on public.music_artists for delete to authenticated using (owner_id = auth.uid());

create policy albums_read on public.music_albums for select using (status = 'published' or public.music_owns_artist(artist_id));
create policy albums_wr on public.music_albums for all to authenticated using (public.music_owns_artist(artist_id)) with check (public.music_owns_artist(artist_id));

create policy tracks_read on public.music_tracks for select using (status = 'published' or public.music_owns_artist(artist_id));
create policy tracks_wr on public.music_tracks for all to authenticated using (public.music_owns_artist(artist_id)) with check (public.music_owns_artist(artist_id));

create policy credits_read on public.music_track_credits for select using (
  exists (select 1 from public.music_tracks t where t.id = track_id and (t.status = 'published' or public.music_owns_artist(t.artist_id))));
create policy credits_wr on public.music_track_credits for all to authenticated using (
  exists (select 1 from public.music_tracks t where t.id = track_id and public.music_owns_artist(t.artist_id)))
  with check (exists (select 1 from public.music_tracks t where t.id = track_id and public.music_owns_artist(t.artist_id)));

create policy rights_rw on public.music_rights for all to authenticated using (
  exists (select 1 from public.music_tracks t where t.id = track_id and public.music_owns_artist(t.artist_id)))
  with check (exists (select 1 from public.music_tracks t where t.id = track_id and public.music_owns_artist(t.artist_id)));
create policy licenses_rw on public.music_licenses for all to authenticated using (
  exists (select 1 from public.music_rights r join public.music_tracks t on t.id = r.track_id where r.id = rights_id and public.music_owns_artist(t.artist_id)))
  with check (exists (select 1 from public.music_rights r join public.music_tracks t on t.id = r.track_id where r.id = rights_id and public.music_owns_artist(t.artist_id)));

create policy playlists_read on public.music_playlists for select to authenticated using (is_public or owner_id = auth.uid());
create policy playlists_ins on public.music_playlists for insert to authenticated with check (owner_id = auth.uid());
create policy playlists_upd on public.music_playlists for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy playlists_del on public.music_playlists for delete to authenticated using (owner_id = auth.uid());

create policy pltracks_read on public.music_playlist_tracks for select to authenticated using (
  exists (select 1 from public.music_playlists p where p.id = playlist_id and (p.is_public or p.owner_id = auth.uid())));
create policy pltracks_wr on public.music_playlist_tracks for all to authenticated using (
  exists (select 1 from public.music_playlists p where p.id = playlist_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.music_playlists p where p.id = playlist_id and p.owner_id = auth.uid()));

create policy history_read on public.music_listening_history for select to authenticated using (user_id = auth.uid());
create policy history_ins on public.music_listening_history for insert to authenticated with check (user_id = auth.uid());
create policy history_del on public.music_listening_history for delete to authenticated using (user_id = auth.uid());

create policy streams_ins on public.music_stream_events for insert to authenticated with check (
  user_id = auth.uid() and counted = false
  and exists (select 1 from public.music_tracks t where t.id = track_id and t.status = 'published'));
create policy streams_read on public.music_stream_events for select to authenticated using (
  exists (select 1 from public.music_tracks t where t.id = track_id and public.music_owns_artist(t.artist_id)));

create policy ledger_read on public.music_royalty_ledger for select to authenticated using (public.music_owns_artist(artist_id));
