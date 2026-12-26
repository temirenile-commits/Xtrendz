alter table public.communities add column if not exists tagger_id uuid references public.profiles(id) on delete set null;

create or replace function private.can_tag_all(c uuid, u uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists(select 1 from public.community_members m join public.communities g on g.id = m.community_id
    where m.community_id = c and m.user_id = u and m.status = 'active'
    and (m.role = 'owner' or (m.role = 'admin' and g.tagger_id = u))) $$;

create or replace function public.group_set_tagger(c uuid, p_user uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if not exists(select 1 from public.communities where id = c and owner_id = me and archived_at is null) then
    raise exception 'Only the group owner can choose this' using errcode = '42501'; end if;
  if p_user is not null and not exists(select 1 from public.community_members
      where community_id = c and user_id = p_user and status = 'active' and role <> 'owner') then
    raise exception 'Choose a member of this group'; end if;
  if p_user is not null then
    update public.community_members set permissions = array['edit','members','moderate_chat'], role = 'admin'
    where community_id = c and user_id = p_user and role <> 'admin';
  end if;
  update public.communities set tagger_id = p_user where id = c;
end $$;

create or replace function public.group_tag_info(p_conversation uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare me uuid := auth.uid(); g public.communities;
begin
  select * into g from public.communities where conversation_id = p_conversation;
  if not exists(select 1 from public.community_members where community_id = g.id and user_id = me and status = 'active') then
    raise exception 'You are not in this group' using errcode = '42501'; end if;
  return jsonb_build_object('id', g.id, 'owner', g.owner_id = me, 'can_tag_all', private.can_tag_all(g.id, me),
    'members', (select jsonb_agg(jsonb_build_object('id', m.user_id, 'username', p.username, 'name', coalesce(p.display_name, p.username),
        'role', m.role, 'tagger', m.role = 'admin' and m.user_id is not distinct from g.tagger_id) order by p.username)
      from public.community_members m join public.profiles p on p.id = m.user_id
      where m.community_id = g.id and m.status = 'active'));
end $$;
