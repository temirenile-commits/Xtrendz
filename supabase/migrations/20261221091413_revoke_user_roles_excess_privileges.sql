-- XTREND security hardening: public.user_roles privileges. ADDITIVE/RESTRICTIVE ONLY.
-- Prepared as source; NOT applied to production. Requires explicit approval.
--
-- Finding (read-only, live project, 2026-12-21): anon and authenticated hold INSERT, UPDATE, DELETE,
-- TRUNCATE, REFERENCES and TRIGGER on public.user_roles. Row Level Security has only a SELECT policy
-- (roles_self_read), so row writes are currently denied by RLS, but the table is the source of
-- administrator authority and must not rely on RLS alone. Roles are granted only by trusted server
-- code (the handle_new_user trigger and the project owner), never by API clients.
--
-- After this migration clients keep exactly what they use today: authenticated users can read their own
-- role rows (policy roles_self_read). Nothing else changes.

revoke all on table public.user_roles from anon;
revoke insert, update, delete, truncate, references, trigger on table public.user_roles from authenticated;
grant select on table public.user_roles to authenticated;
