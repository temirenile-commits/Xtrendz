-- Xtrend Stage 1, Prompt 1.1 privilege cleanup.
-- Preserve RLS-governed SELECT while removing DDL-like table privileges
-- that are not required by the application roles.

revoke truncate, references, trigger
on table public.conversations, public.conversation_members
from anon, authenticated;
