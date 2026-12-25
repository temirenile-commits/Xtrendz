-- Podcast media on Backblaze B2, listener counts and new-episode alerts. Run after podcasts_foundation.
-- Applied to the live project on 2026-12-25.
begin;

-- Written only by the podcast-media function after it has checked the file in B2.
create table if not exists public.podcast_uploads (
  path text primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  created_at timestamptz not null default now()
);
alter table public.podcast_uploads enable row level security;
revoke all on public.podcast_uploads from anon, authenticated;

create or replace function private.podcast_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; moderator boolean;
begin
  moderator := public.has_role('admin'::public.user_role) or public.has_role('moderator'::public.user_role);
  if tg_op = 'UPDATE' then
    if not moderator and old.status in ('rejected','hidden','removed') and new.status is distinct from old.status then
      raise exception 'Only a moderator can change this status' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  if tg_table_name = 'podcast_episodes' then
    select s.owner_id into owner from public.podcast_shows s where s.id = new.show_id;
    if (new.audio_path is not null and split_part(new.audio_path,'/',1) <> owner::text)
       or (new.cover_path is not null and split_part(new.cover_path,'/',1) <> owner::text) then
      raise exception 'Media must belong to the show owner' using errcode = '42501';
    end if;
    if new.status in ('published','scheduled') then
      if not new.rights_declared then raise exception 'Confirm you have the rights to this audio'; end if;
      if not exists (select 1 from public.podcast_uploads u where u.path = new.audio_path and u.owner_id = owner and u.mime_type like 'audio/%') then
        raise exception 'The audio upload has not finished';
      end if;
      new.published_at := coalesce(new.published_at, now());
    end if;
  end if;
  return new;
end $$;
drop trigger if exists podcast_guard on public.podcast_shows;
create trigger podcast_guard before insert or update on public.podcast_shows for each row execute function private.podcast_guard();
drop trigger if exists podcast_guard on public.podcast_episodes;
create trigger podcast_guard before insert or update on public.podcast_episodes for each row execute function private.podcast_guard();

-- Counts only; never who listened.
create or replace function public.podcast_episode_stats(p_ids uuid[])
returns table (episode_id uuid, plays bigint)
language sql stable security definer set search_path = '' as $$
  select p.episode_id, count(*) from public.podcast_listening_progress p
  join public.podcast_episodes e on e.id = p.episode_id
  join public.podcast_shows s on s.id = e.show_id
  where p.episode_id = any(p_ids)
    and (s.owner_id = auth.uid() or (s.status = 'published' and s.visibility = 'public' and e.status in ('published','scheduled') and e.published_at <= now()))
  group by p.episode_id
$$;
revoke all on function public.podcast_episode_stats(uuid[]) from public, anon;
grant execute on function public.podcast_episode_stats(uuid[]) to authenticated;

create or replace function private.podcast_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'published' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'published' then return new; end if;
  end if;
  insert into public.notifications (recipient_id, actor_id, notification_type, entity_type, entity_id)
  select f.user_id, s.owner_id, 'podcast_episode', 'podcast_episode', new.id
  from public.podcast_shows s
  join public.podcast_show_follows f on f.show_id = s.id
  left join public.podcast_preferences p on p.user_id = f.user_id
  where s.id = new.show_id and s.status = 'published' and s.visibility <> 'private'
    and f.user_id <> s.owner_id and coalesce(p.notify_new_episodes, true)
    and not private.users_blocked(s.owner_id, f.user_id)
    and not exists (select 1 from public.notifications n where n.recipient_id = f.user_id and n.entity_id = new.id and n.notification_type = 'podcast_episode');
  return new;
end $$;
drop trigger if exists podcast_notify on public.podcast_episodes;
create trigger podcast_notify after insert or update of status on public.podcast_episodes for each row execute function private.podcast_notify();
commit;
