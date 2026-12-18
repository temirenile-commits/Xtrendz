# Xtrendz

Xtrendz is the Xtrend social platform frontend and Supabase backend foundation.

## Current foundation

- `Xtrend.html` preserves the existing mobile-first prototype interface.
- `supabase/migrations/20261218222100_xtrend_identity_social.sql` provides Auth-linked profiles, follows, friend requests, blocks, posts, likes, comments, notifications, RLS, and Realtime publication entries.
- `supabase/migrations/20261218222200_xtrend_messaging.sql` provides conversations, group membership, messages, attachments, receipts, message requests, RLS, indexes, and Realtime publication entries.
- `supabase/migrations/20261218222300_xtrend_follow_notifications.sql` creates server-side follow notifications and hardens the timestamp trigger search path.
- The frontend now uses Supabase PostgREST and Realtime when configured with an authenticated session for feed loading, post creation, likes, comments, deletion, and profile Follow/unfollow.

## Environment

The frontend must be configured with the Supabase project URL and publishable/anon key through `window.XTREND_SUPABASE`. Never expose a service-role key in the browser.

## Remaining implementation order

1. Seed real Auth identities and demo content server-side.
2. Add media/storage, stories/reels, groups/calls, music/live, marketplace, creators, payments, and administration migrations in small reviewable slices.
3. Add Edge Functions for payments, privileged administration, media processing, and seed provisioning.
4. Replace the remaining local prototype state with Supabase/API reads and mutations.
5. Add integration and RLS tests for each module.
