create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.notify_new_follow()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications(recipient_id, actor_id, notification_type, entity_type, entity_id, payload)
  values (new.following_id, new.follower_id, 'follow', 'profile', new.follower_id,
          jsonb_build_object('relationship', 'follow'));
  return new;
end;
$$;

create trigger follows_notify_insert
after insert on public.follows
for each row execute function public.notify_new_follow();

revoke execute on function public.notify_new_follow() from anon, authenticated;
