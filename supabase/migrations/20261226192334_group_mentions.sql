-- Group tagging: @name notifications; @all for the owner and one admin the owner picks.
create or replace function private.can_tag_all(c uuid, u uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists(select 1 from public.community_members where community_id = c and user_id = u and status = 'active'
    and (role = 'owner' or (role = 'admin' and 'tag_all' = any(permissions)))) $$;

create or replace function private.group_tags() returns trigger
language plpgsql security definer set search_path to '' as $$
declare g public.communities; tags text[]; everyone boolean;
begin
  if tg_op = 'UPDATE' and new.body is not distinct from old.body then return new; end if;
  select * into g from public.communities where conversation_id = new.conversation_id;
  if g.id is null or position('@' in coalesce(new.body,'')) = 0 then return new; end if;
  select coalesce(array_agg(distinct lower(rtrim(m[1],'.'))),'{}') into tags
    from regexp_matches(new.body, '(?:^|[^A-Za-z0-9_.@])@([A-Za-z0-9_.]{2,40})', 'g') m;
  everyone := 'all' = any(tags);
  if everyone and not private.can_tag_all(g.id, new.sender_id) then
    raise exception 'Only the two @all admins can tag everyone' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    insert into public.notifications(recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
    select m.user_id, new.sender_id, 'group_mention', 'conversation', new.conversation_id,
           jsonb_build_object('community_id', g.id, 'group', g.name, 'all', everyone, 'preview', left(new.body, 120))
    from public.community_members m join public.profiles p on p.id = m.user_id
    where m.community_id = g.id and m.status = 'active' and m.user_id <> new.sender_id
      and (everyone or lower(p.username::text) = any(tags))
      and not private.users_blocked(new.sender_id, m.user_id);
  end if;
  return new;
end $$;
drop trigger if exists group_tags on public.messages;
create trigger group_tags after insert or update of body on public.messages for each row execute function private.group_tags();

create or replace function public.group_set_tagger(c uuid, p_user uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
  if not exists(select 1 from public.communities where id = c and owner_id = me and archived_at is null) then
    raise exception 'Only the group owner can choose this' using errcode = '42501'; end if;
  if p_user is not null and not exists(select 1 from public.community_members
      where community_id = c and user_id = p_user and status = 'active' and role <> 'owner') then
    raise exception 'Choose a member of this group'; end if;
  update public.community_members set permissions = array_remove(permissions, 'tag_all')
    where community_id = c and 'tag_all' = any(permissions);
  if p_user is not null then
    update public.community_members set
      permissions = case when role = 'admin' then permissions else array['edit','members','moderate_chat'] end || array['tag_all'],
      role = 'admin'
    where community_id = c and user_id = p_user;
  end if;
end $$;
revoke all on function public.group_set_tagger(uuid,uuid) from public, anon;
grant execute on function public.group_set_tagger(uuid,uuid) to authenticated;

create or replace function public.group_tag_info(p_conversation uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare me uuid := auth.uid(); g public.communities;
begin
  select * into g from public.communities where conversation_id = p_conversation;
  if not exists(select 1 from public.community_members where community_id = g.id and user_id = me and status = 'active') then
    raise exception 'You are not in this group' using errcode = '42501'; end if;
  return jsonb_build_object('id', g.id, 'owner', g.owner_id = me, 'can_tag_all', private.can_tag_all(g.id, me),
    'members', (select jsonb_agg(jsonb_build_object('id', m.user_id, 'username', p.username, 'name', coalesce(p.display_name, p.username),
        'role', m.role, 'tagger', 'tag_all' = any(m.permissions)) order by p.username)
      from public.community_members m join public.profiles p on p.id = m.user_id
      where m.community_id = g.id and m.status = 'active'));
end $$;
revoke all on function public.group_tag_info(uuid) from public, anon;
grant execute on function public.group_tag_info(uuid) to authenticated;
