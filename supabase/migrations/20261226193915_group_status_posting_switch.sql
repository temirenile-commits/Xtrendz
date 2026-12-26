-- Status has its own switch: everyone may post unless admins keep it to themselves.
alter table public.communities add column if not exists status_by text not null default 'members' check (status_by in ('members','admins'));

alter policy group_status_add on public.group_statuses
  with check (author_id = auth.uid() and private.group_member(community_id, auth.uid())
    and exists(select 1 from public.communities g where g.id = community_id and g.archived_at is null
      and (g.status_by = 'members' or private.group_admin(g.id, auth.uid())))
    and (media_path is null or media_path like community_id::text || '/' || auth.uid()::text || '/%'));

create or replace function public.group_options(p_conversation uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare me uuid := auth.uid(); g public.communities;
begin
  select * into g from public.communities where conversation_id = p_conversation;
  if not private.group_member(g.id, me) then raise exception 'You are not in this group' using errcode = '42501'; end if;
  return jsonb_build_object('id', g.id, 'name', g.name, 'admin', private.group_admin(g.id, me),
    'calls_by', g.calls_by, 'stickers_on', g.stickers_on, 'anon_by', g.anon_by, 'status_by', g.status_by, 'avatar_path', g.avatar_path,
    'call', (select jsonb_build_object('session', s.id, 'video', s.topic = 'video') from public.rtc_sessions s
      where s.title = 'group:' || g.id and s.session_type = 'group_video' and s.status = 'active' and s.created_at > now() - interval '4 hours'
        and exists(select 1 from public.rtc_session_members m where m.session_id = s.id and m.left_at is null)
      order by s.created_at desc limit 1));
end $$;

create or replace function public.group_set_option(c uuid, p_key text, p_value text) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if not private.group_admin(c, me) then raise exception 'Only admins can change this' using errcode = '42501'; end if;
  if p_key = 'calls_by' then update public.communities set calls_by = p_value where id = c;
  elsif p_key = 'stickers_on' then update public.communities set stickers_on = p_value::boolean where id = c;
  elsif p_key = 'anon_by' then update public.communities set anon_by = p_value where id = c;
  elsif p_key = 'status_by' then update public.communities set status_by = p_value where id = c;
  else raise exception 'Unknown setting'; end if;
end $$;
notify pgrst, 'reload schema';
