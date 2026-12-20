-- Xtrend Stage 2: stories lifecycle.
-- Prepared for review; do not apply to production without approval.
-- DEPENDS ON 20261220160000_harden_content_visibility.sql (private.can_view_story).
-- Adds: story view tracking, a caller-bound create_story RPC, and an expiry purge helper.

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

create index if not exists story_views_viewer_idx on public.story_views (viewer_id);
create index if not exists stories_owner_expires_idx on public.stories (owner_id, expires_at desc);
create index if not exists stories_expires_idx on public.stories (expires_at);

alter table public.story_views enable row level security;

revoke all on table public.story_views from anon, authenticated;
grant select on table public.story_views to authenticated;

-- A story's owner sees who viewed it; a viewer sees only their own view rows.
drop policy if exists story_views_read on public.story_views;
create policy story_views_read
on public.story_views for select to authenticated
using (
  viewer_id = (select auth.uid())
  or exists (
    select 1 from public.stories s
     where s.id = story_views.story_id and s.owner_id = (select auth.uid())
  )
);

-- Record a view. Only callable for stories the caller is allowed to see; owners are not counted.
create or replace function public.record_story_view(p_story_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_owner uuid;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if not (select private.can_view_story(p_story_id)) then
    raise exception 'story not available';
  end if;
  select owner_id into v_owner from public.stories where id = p_story_id;
  if v_owner = v_actor then return false; end if;

  insert into public.story_views (story_id, viewer_id)
  values (p_story_id, v_actor)
  on conflict (story_id, viewer_id) do nothing;
  return true;
end;
$$;

-- Create a story. Media, if any, must be the caller's own story-media upload.
create or replace function public.create_story(
  p_body text default '',
  p_media_id uuid default null,
  p_audience public.audience_type default 'public'
)
returns setof public.stories
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := (select auth.uid());
  v_story public.stories;
begin
  if v_actor is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if coalesce(length(btrim(p_body)), 0) = 0 and p_media_id is null then
    raise exception 'story needs text or media';
  end if;
  if length(coalesce(p_body, '')) > 500 then
    raise exception 'story text too long';
  end if;
  if p_media_id is not null and not exists (
    select 1 from public.user_media m
     where m.id = p_media_id
       and m.owner_id = v_actor
       and m.bucket_id = 'story-media'
       and m.feature = 'story'
  ) then
    raise exception 'media not found or not a story upload';
  end if;

  insert into public.stories (owner_id, media_id, body, audience)
  values (v_actor, p_media_id, coalesce(p_body, ''), p_audience)
  returning * into v_story;

  if p_media_id is not null then
    update public.user_media set related_id = v_story.id where id = p_media_id;
  end if;
  return next v_story;
end;
$$;

-- Maintenance helper: removes expired story rows (storage objects must be deleted by an Edge Function).
create or replace function private.purge_expired_stories(p_older_than interval default interval '7 days')
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_count integer;
begin
  delete from public.stories where expires_at < now() - p_older_than;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.record_story_view(uuid) from public, anon;
revoke all on function public.create_story(text, uuid, public.audience_type) from public, anon;
revoke all on function private.purge_expired_stories(interval) from public, anon, authenticated;
grant execute on function public.record_story_view(uuid) to authenticated;
grant execute on function public.create_story(text, uuid, public.audience_type) to authenticated;
