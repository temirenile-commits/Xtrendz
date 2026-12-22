-- APPLIED to the live database on 2026-12-22 with owner approval (name: fix_request_policy_recursion).
-- Both insert policies queried their own table, which Postgres rejects as infinite recursion.
-- The reverse-pending check they attempted is already done by the restrictive *_no_reverse_pending policies.
-- The message request policy also read profile_settings, which senders cannot see for other users.

create or replace function private.accepts_message_requests(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profile_settings s where s.user_id = p_user and s.allow_message_requests)
$$;
revoke execute on function private.accepts_message_requests(uuid) from public, anon;
grant execute on function private.accepts_message_requests(uuid) to authenticated;

alter policy requests_sender_insert on public.friend_requests with check (
  sender_id = (select auth.uid()) and sender_id <> recipient_id
  and exists (select 1 from public.profiles p where p.id = friend_requests.recipient_id and p.account_status = 'active')
  and not private.users_blocked(sender_id, recipient_id)
);

alter policy message_requests_sender_insert on public.message_requests with check (
  sender_id = (select auth.uid()) and sender_id <> recipient_id
  and exists (select 1 from public.profiles p where p.id = message_requests.recipient_id and p.account_status = 'active')
  and private.accepts_message_requests(recipient_id)
  and not private.users_blocked(sender_id, recipient_id)
);
