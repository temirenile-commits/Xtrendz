# Xtrend Prompt 1.2 RTC security audit

Updated 2026-12-20. This document records a read-only audit of the live Xtrendz RTC implementation and the local prepared corrections. No production migration or Edge Function deployment was performed.

## Initial findings

The live Supabase project contains `public.rtc_sessions` and `public.rtc_session_members`, plus an active `agora-token` Edge Function. The frontend directly inserted RTC sessions and memberships and supplied the Agora channel, UID, and role to the token endpoint.

The live RTC table ACLs granted `anon` and `authenticated` direct SELECT, INSERT, UPDATE, and DELETE privileges. RLS allowed authenticated users to insert their own membership with a client-selected role and update their own membership without column restrictions. The session-owner update policy did not make ownership, channel, type, status, or audience-count fields immutable through the direct table path.

The deployed token function verified the Supabase bearer token and required an active session, but trusted the client-supplied UID and converted every role other than the exact string `audience` into publisher. Membership checks did not require `left_at is null`. The function allowed token lifetimes up to 24 hours.

## Prepared corrections

- `supabase/migrations/20261220150000_harden_rtc_authorization.sql` revokes direct RTC table privileges from `anon` and `authenticated`, preserves authenticated RLS-governed reads through restricted `private` SECURITY DEFINER predicates without cross-table RLS recursion, replaces direct mutation policies with caller-bound RPC workflows, restricts publisher grants to the active session owner, prevents private-session rejoining after `left_at` unless the owner explicitly reauthorizes the member, prevents reactivation of ended sessions, and derives channels server-side.
- `supabase/functions/agora-token/index.ts` derives the RTC UID from the verified Supabase user, derives publisher eligibility from trusted owner or active membership state, requires an active session, rejects removed members, ignores client channel and UID values, and limits token lifetime to 15 minutes.
- `index.html` changes RTC creation, joining, leaving, ending, and token requests to use the prepared RPC and server-derived token flow instead of direct table writes and client-controlled channel/UID values.
- `scripts/test_rtc_authorization.py` requires a removed-member fixture and covers anonymous insert/update/delete attempts against both RTC tables, role escalation, non-owner authorization attempts, public/private joining, private-session leave/rejoin authorization, owner publisher promotion, session-field tampering, token authorization, ended sessions, and before/after state checks.

## Deployment status

The prepared migration and Edge Function source have not been applied or deployed to production. Production changes require explicit approval. The RTC regression suite has not executed because isolated disposable staging remains unavailable; no test totals or pass claims are made.

Prompt 1.2 classification is **PARTIAL**. Prompt 1.1 remains **PARTIAL** and Prompt 1.3 has not started.
