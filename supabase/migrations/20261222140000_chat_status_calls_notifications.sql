-- Applied to Supabase 2026-12-22.
create or replace function public.chat_state() returns table(conversation_id uuid,unread int,undelivered int,unseen int)
language sql stable security definer set search_path=public,pg_temp as $$
 select me.conversation_id,
  count(*) filter(where m.sender_id<>auth.uid() and r.read_at is null and m.created_at>coalesce(me.last_read_at,'epoch'))::int,
  count(*) filter(where m.sender_id=auth.uid() and not exists(select 1 from message_receipts x where x.message_id=m.id and x.user_id<>auth.uid() and x.delivered_at is not null))::int,
  count(*) filter(where m.sender_id=auth.uid() and not exists(select 1 from message_receipts x where x.message_id=m.id and x.user_id<>auth.uid() and x.read_at is not null))::int
 from conversation_members me join messages m on m.conversation_id=me.conversation_id
 left join message_receipts r on r.message_id=m.id and r.user_id=auth.uid()
 where me.user_id=auth.uid() and me.left_at is null group by me.conversation_id $$;
create or replace function public.mark_messages(p_conversation uuid default null) returns void
language sql security definer set search_path=public,pg_temp as $$
 insert into message_receipts(message_id,user_id,delivered_at,read_at)
 select m.id,auth.uid(),now(),case when p_conversation is not null then now() end
 from messages m join conversation_members c on c.conversation_id=m.conversation_id and c.user_id=auth.uid() and c.left_at is null
 where m.sender_id<>auth.uid() and (p_conversation is null or m.conversation_id=p_conversation)
 on conflict(message_id,user_id) do update set read_at=coalesce(message_receipts.read_at,excluded.read_at)
 where message_receipts.read_at is null and excluded.read_at is not null $$;
create or replace function public.decline_rtc_session(p_session_id uuid) returns void
language sql security definer set search_path=public,pg_temp as $$
 update rtc_sessions s set status='ended',ended_at=now() where s.id=p_session_id and s.status='active' and s.session_type in('voice_1to1','video_1to1')
 and exists(select 1 from rtc_session_members m where m.session_id=s.id and m.user_id=auth.uid()) $$;
create or replace function public.mark_missed_call(p_session_id uuid) returns void
language sql security definer set search_path=public,pg_temp as $$
 update notifications set read_at=coalesce(read_at,now()) where entity_id=p_session_id and notification_type='call' and actor_id=auth.uid();
 insert into notifications(recipient_id,actor_id,notification_type,entity_type,entity_id,payload)
 select m.user_id,s.owner_id,'missed_call','rtc_session',s.id,'{}'::jsonb from rtc_sessions s join rtc_session_members m on m.session_id=s.id and m.user_id<>s.owner_id
 where s.id=p_session_id and s.owner_id=auth.uid() and s.session_type in('voice_1to1','video_1to1')
 and not exists(select 1 from notifications n where n.entity_id=s.id and n.notification_type='missed_call') $$;
create or replace function public.notify_post_activity() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare v_to uuid; v_from uuid; v_kind text;
begin
 if tg_table_name='comments' then v_from:=new.author_id; v_kind:='comment'; else v_from:=new.user_id; v_kind:='like'; end if;
 begin
  select author_id into v_to from posts where id=new.post_id;
  if v_to is not null and v_to<>v_from then
   insert into notifications(recipient_id,actor_id,notification_type,entity_type,entity_id,payload) values(v_to,v_from,v_kind,'post',new.post_id,'{}'); end if;
 exception when others then raise warning 'notify_post_activity: %',sqlerrm; end;
 return new;
end $$;
drop trigger if exists comments_notify on public.comments; create trigger comments_notify after insert on public.comments for each row execute function public.notify_post_activity();
drop trigger if exists likes_notify on public.post_likes; create trigger likes_notify after insert on public.post_likes for each row execute function public.notify_post_activity();
revoke all on function public.chat_state(),public.mark_messages(uuid),public.decline_rtc_session(uuid),public.mark_missed_call(uuid),public.notify_post_activity() from public,anon;
grant execute on function public.chat_state(),public.mark_messages(uuid),public.decline_rtc_session(uuid),public.mark_missed_call(uuid) to authenticated;
