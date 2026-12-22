-- Applied to project ucsjrhltxcpqwcyoptfg on 2026-12-22.
create extension if not exists pg_cron;
alter table public.rtc_sessions add column if not exists answered_at timestamptz, add column if not exists end_reason text;

create or replace function public.rtc_record_answer() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare s public.rtc_sessions;
begin
  select * into s from rtc_sessions where id=new.session_id for update;
  if s.session_type in ('voice_1to1','video_1to1') and s.owner_id<>new.user_id then
    if s.status<>'active' then raise exception 'This call has ended'; end if;
    update rtc_sessions set answered_at=coalesce(answered_at,now()) where id=s.id;
  end if;
  return new;
end $$;
drop trigger if exists rtc_record_answer on public.rtc_session_members;
create trigger rtc_record_answer after update of joined_at on public.rtc_session_members
for each row when (new.joined_at is distinct from old.joined_at) execute function public.rtc_record_answer();

create or replace function public.expire_unanswered_calls() returns void language sql security definer set search_path=public,pg_temp as $$
  with x as (
    update rtc_sessions set status='ended', ended_at=now(), end_reason='timeout'
    where status='active' and session_type in ('voice_1to1','video_1to1') and answered_at is null
      and created_at < now()-interval '60 seconds' and created_at > now()-interval '10 minutes'
    returning id, owner_id
  )
  insert into notifications(recipient_id,actor_id,notification_type,entity_type,entity_id,payload)
  select m.user_id,x.owner_id,'missed_call','rtc_session',x.id,'{}'::jsonb
  from x join rtc_session_members m on m.session_id=x.id and m.user_id<>x.owner_id
  where not exists (select 1 from notifications n where n.entity_id=x.id and n.notification_type='missed_call')
$$;
revoke execute on function public.expire_unanswered_calls(), public.rtc_record_answer() from public, anon, authenticated;
select cron.schedule('expire-unanswered-calls','10 seconds','select public.expire_unanswered_calls()');
