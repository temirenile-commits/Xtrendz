-- The quoted_post_id relationship and post_reposts table already exist in the
-- live schema. This migration adds authorization and activity behavior only.

create or replace function private.guard_quoted_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.quoted_post_id is null then
    return new;
  end if;

  if new.author_id is distinct from (select auth.uid()) then
    raise exception 'You may only publish a quote as your own account'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
      from public.posts p
     where p.id = new.quoted_post_id
       and p.status = 'published'
       and private.can_view_post(p.id)
  ) then
    raise exception 'The original post is unavailable or you do not have permission to quote it'
      using errcode = '42501';
  end if;

  return new;
end
$function$;

revoke all on function private.guard_quoted_post() from public, anon, authenticated;

drop trigger if exists posts_guard_quoted_post on public.posts;
create trigger posts_guard_quoted_post
before insert or update on public.posts
for each row execute function private.guard_quoted_post();

create or replace function private.notify_post_repost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_author uuid;
begin
  select p.author_id into v_author
    from public.posts p
   where p.id = new.post_id
     and p.status = 'published'
     and private.can_view_post(p.id);

  if v_author is not null and v_author <> new.user_id
     and not exists (
       select 1 from public.notifications n
        where n.recipient_id = v_author
          and n.actor_id = new.user_id
          and n.notification_type = 'repost'
          and n.entity_type = 'post'
          and n.entity_id = new.post_id
     ) then
    insert into public.notifications
      (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
    values
      (v_author, new.user_id, 'repost', 'post', new.post_id,
       jsonb_build_object('label', 'reposted your post'));
  end if;
  return new;
end
$function$;

revoke all on function private.notify_post_repost() from public, anon, authenticated;

drop trigger if exists post_reposts_notify_author on public.post_reposts;
create trigger post_reposts_notify_author
after insert on public.post_reposts
for each row execute function private.notify_post_repost();

create or replace function private.notify_post_quote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_author uuid;
begin
  if new.quoted_post_id is null or new.status <> 'published' then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and old.status = 'published'
     and old.quoted_post_id is not distinct from new.quoted_post_id then
    return new;
  end if;

  select p.author_id into v_author
    from public.posts p
   where p.id = new.quoted_post_id
     and p.status = 'published'
     and private.can_view_post(p.id);

  if v_author is not null and v_author <> new.author_id
     and not exists (
       select 1 from public.notifications n
        where n.recipient_id = v_author
          and n.actor_id = new.author_id
          and n.notification_type = 'quote'
          and n.entity_type = 'post'
          and n.entity_id = new.id
     ) then
    insert into public.notifications
      (recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
    values
      (v_author, new.author_id, 'quote', 'post', new.id,
       jsonb_build_object('label', 'quoted your post'));
  end if;
  return new;
end
$function$;

revoke all on function private.notify_post_quote() from public, anon, authenticated;

drop trigger if exists posts_notify_quote_author on public.posts;
create trigger posts_notify_quote_author
after insert or update on public.posts
for each row execute function private.notify_post_quote();
