-- APPLIED to the live database on 2026-12-22 with owner approval (name: protect_profile_trusted_fields).
-- profiles_self_update lets a user update their own row, and "authenticated" holds UPDATE
-- on verified_at and account_status, so users could self-verify or lift their own suspension.
-- A trigger is used (not a column revoke) so ordinary profile saves keep working.
-- SECURITY DEFINER functions and the service role are not affected.

create or replace function public.guard_profile_trusted_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.verified_at is distinct from old.verified_at then
      raise exception 'verified_at is set by the server only' using errcode = '42501';
    end if;
    -- A user may still delete their own active account.
    if new.account_status is distinct from old.account_status
       and not (old.account_status = 'active' and new.account_status = 'deleted') then
      raise exception 'account_status is set by the server only' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_trusted_fields on public.profiles;
create trigger profiles_guard_trusted_fields
  before update on public.profiles
  for each row execute function public.guard_profile_trusted_fields();
