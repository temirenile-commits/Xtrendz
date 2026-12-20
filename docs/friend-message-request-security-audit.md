# XTREND Prompt 1.4 friend, message-request, notification, and relationship security audit

**Status: PARTIAL — source hardening prepared; isolated multi-identity runtime execution has not passed.**

## Scope and safety boundary

This audit began with a read-only repository review and read-only inspection of the live Supabase project `Xtrendz` (`ucsjrhltxcpqwcyoptfg`). The live project is healthy, but the new Prompt 1.4 migration was not applied. No production rows were inserted, updated, deleted, or truncated, and no production Edge Function was deployed. The existing frontend was not replaced or redesigned.

The new source migration is `supabase/migrations/20261220170000_harden_friend_message_request_security.sql`. It is additive and does not rewrite any applied migration. It remains a source artifact for isolated staging review only.

## Live architecture findings

The repository and live schema contain `friend_requests` and `message_requests`, but no follow-request table. Follows are direct rows in `public.follows`; the frontend currently calls the direct follow operation. Friend-request presentation is local/demo state in `index.html` (`REQS`, `FRIENDS`, `frR()`, and `frAct()`), not a connected Supabase friend-request workflow. The frontend has no connected message-request UI either. Existing backend messaging calls `create_direct_conversation()` directly and then inserts messages. These facts are preserved and documented rather than hidden behind an invented UI.

The live friend-request policies allowed either participant to update a row and did not bind the changed status, identity columns, or response timestamp to a valid lifecycle. The live message-request policy similarly permitted both participants to update arbitrary fields. Neither request table had a status-transition trigger. Request creation did not centrally reject both-direction blocks, reverse pending requests, inactive targets, or message-request account restrictions. The live follows insert policy bound only `follower_id`; it did not enforce active targets or both-direction blocks. The direct-conversation RPC checked self-targeting and active profiles, but did not check blocks or `allow_message_requests`.

Notification RLS was recipient-bound, which is retained. The follow notification trigger was a security-definer trigger function with an unnecessarily open execute ACL. The live schema had no friend-request or message-request notification trigger.

## Additive hardening implemented in source

The migration adds private, safe-search-path helpers for bidirectional block checks and accepted-friend checks. Friend-request reads are participant-bound and hidden when either side is blocked. Inserts derive the sender from `auth.uid()`, require a distinct active recipient, reject a reverse pending request, and reject either-direction blocks. Updates are split into recipient response and sender cancellation policies. A trigger makes sender and recipient immutable, requires a pending source state, requires `responded_at`, and enforces recipient-only accept/decline or sender-only cancellation.

Message-request reads are participant-bound and block-aware. Inserts bind the sender to `auth.uid()`, require an active recipient whose settings allow message requests, reject reverse pending requests, and reject either-direction blocks. Direct table updates are revoked for anonymous and authenticated clients; authenticated-only SECURITY DEFINER RPCs perform accept, decline, and cancel transitions. Acceptance atomically creates a direct conversation with exactly the two request participants, stores the conversation ID, and is idempotent for an already accepted request. The transition trigger rejects identity or initial-message changes and verifies the accepted conversation has exactly two active members. Decline and cancel are recipient-only and sender-only respectively, with safe repeated same-state handling.

Follows remain direct rather than becoming an invented follow-request feature. Authenticated follow insertion now requires an active target, a non-self relationship, and no block in either direction. Follow reads remain available to authenticated callers while excluding blocked relationships. Direct conversation creation remains available to the existing frontend, but now rejects either-direction blocks, inactive targets, and disallowed message-request settings unless the users are already friends. New friend-request and message-request inserts generate recipient-bound notifications through trigger-only security-definer functions; their public, anonymous, and authenticated execute privileges are revoked while trigger execution remains available to the owning database role.

## Regression harness

`scripts/test_friend_message_request_security.py` is staging-only. It refuses to run without `XTREND_STAGING=1`, refuses the known production project identifier, requires three distinct authenticated identities, all declared tokens, friend-request IDs, message-request IDs, blocked-fixture identities, a notification ID, and a disposable conversation ID. Missing fixtures fail with exit code 2; they are never silently skipped.

The harness verifies token identity, participant-only request reads, unrelated-user read denial, sender/recipient mutation boundaries, before/after state immutability for unauthorized mutations, message-request RPC authorization, exactly-two-member conversation creation, notification privacy, and conversation-membership privacy. It treats transport failures and HTTP 5xx responses as failures rather than authorization denials. Successful empty RLS results are accepted as denials only for read checks or when the before/after mutation snapshot proves that no change occurred. The fixture set must be disposable and refreshed for each run because lifecycle tests intentionally consume pending states.

## Frontend preservation

`index.html` was inspected but not modified. The local FriendRequests demo state, existing follow toggle, notification reader, conversation loader, direct-conversation RPC call, and message insertion path remain intact. Because connected friend-request and message-request flows are not present in the frontend, this hardening is deliberately implemented at the database/RPC boundary and does not fabricate replacement screens or data.

## Validation and current classification

Static validation must include Python compilation, migration/source inspection, insecure identity-parameter scans, obsolete-policy scans, `git diff --check`, and an explicit check that `index.html` is unchanged. The isolated multi-identity runtime suite has not passed in this environment because a disposable staging project and complete fixture/token set are not available. Therefore Prompt 1.4 remains **PARTIAL**, as does the prior Prompt 1.3 status. It must not be reclassified as complete based on source checks alone.

## Rollback considerations

Because the migration is additive and not applied to production, rollback is a controlled staging operation: remove the new policies/triggers/functions and restore the prior grants only in the isolated staging database after capturing its schema state. Production rollback is not applicable to this source-only checkpoint. Any future staging execution must use disposable identities and records and must verify database state before and after every unauthorized mutation.
