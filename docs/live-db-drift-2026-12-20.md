# Live database vs repo drift (checked 2026-12-20)

Project `ucsjrhltxcpqwcyoptfg`.

## In repo, NOT applied to live (all marked "do not apply without approval/staging")
- `20261220150000_harden_rtc_authorization.sql` (revokes direct RTC table writes; frontend does not yet call the new RPCs)
- `20261220160000_harden_content_visibility.sql`
- `20261220170000_harden_friend_message_request_security.sql`

Effect: live `post_media_visible_read` only checks that a post exists, `stories_visible_read` has no block check, and no `story_media_audience_read` storage policy exists.

## Applied to live, MISSING from repo
- `20261218231823 xtrend_rtc_sessions`
- `20261218234337 xtrend_demo_social_messaging_seed_v3`
- `20261219002106 xtrend_feature_storage`
- `20261219010449 xtrend_real_media_and_interactions`

Export these into `supabase/migrations/` so the repo can rebuild the database.

## New, unapplied
- `20261220180000_stories_views_and_lifecycle.sql` depends on `20261220160000`.
