# Xtrend Prompt 1.3 content visibility audit

Updated 2026-12-20. This is a read-only audit of the live XTREND content system and a source-level prepared correction. No production migration, data change, or Edge Function deployment was performed.

## Scope inspected

The audit covered live `profiles`, `profile_settings`, `follows`, `friend_requests`, `blocks`, `posts`, `post_likes`, `comments`, `comment_likes`, `user_media`, `post_media`, `post_reposts`, `saved_posts`, `post_reports`, `storage.buckets`, `storage.objects`, the `feed_posts` view, RLS policies, table privileges, triggers, and the frontend post/comment/media access paths in `index.html`.

The implemented audience enum is `public`, `followers`, `friends`, and `private`. No close-friends or custom-audience feature exists in the inspected schema or frontend.

## Initial findings

- `posts_visible_read` and related access paths duplicated audience logic; author access to drafts and hidden posts also required an explicit lifecycle rule.
- `comments_visible_read` allowed comments when the parent post was merely published, without requiring the caller to satisfy the post's audience, allowing direct comment and reply retrieval outside the post's visibility.
- `post_media_visible_read` checked only that a post existed, exposing post-media metadata through direct REST queries regardless of post audience.
- `post_likes_read`, `comment_likes_read`, and `post_reposts_read` were unrestricted reads, exposing interaction metadata for restricted content.
- `feed_posts` was a view owned by `postgres` without `security_invoker`, creating a potential RLS bypass through the frontend's feed endpoint. Its media aggregation could expose restricted post metadata.
- The `post_media_audience_read` storage policy did not use one centralized post-visibility predicate and had no explicit private-audience branch.
- Anonymous roles retained broad direct table DML grants even though RLS policies were intended to prevent unauthorized writes.
- The first prepared helper signature accepted a caller-supplied user ID, and its private schema permissions were incomplete for policy execution.
- Story media was not linked to the live `stories.media_id`, audience, and expiry rules; a generic non-post media exception could expose story metadata.
- The frontend directly queried the `feed_posts`, `comments`, `post_likes`, `post_media`, `user_media`, `saved_posts`, and `post_reposts` paths; security therefore cannot rely on frontend filtering.

## Prepared correction

`supabase/migrations/20261220160000_harden_content_visibility.sql` adds restricted, stable `private.can_view_post`, `private.can_view_comment`, and `private.can_view_story` predicates with safe search paths and fully qualified references. The helpers derive identity from `auth.uid()` rather than accepting a caller-supplied user ID. They enforce publication status, author draft/hidden access, public/follower/friend/private audience rules, story expiry, and blocks in either direction.

The migration then:

- Enables caller RLS on `feed_posts` with `security_invoker` and `security_barrier`.
- Aligns post, comment, reply, post-media, post-like, comment-like, repost, saved-post, report, user-media, and storage-object reads with the same authorization predicates.
- Binds comment creation to both `auth.uid()` and post visibility.
- Preserves ownership and moderator/admin mutation controls.
- Revokes anonymous mutation privileges while retaining RLS-governed public reads.
- Grants only the private-schema usage and helper execution needed by the RLS policies; helper calls cannot impersonate another user.
- Links story media through `stories.media_id`, enforcing story audience and expiration for both metadata and storage objects.
- Drops and recreates `stories_visible_read` for `public.stories` with `private.can_view_story(id)` for both anonymous and authenticated callers, preventing an older permissive SELECT policy from bypassing story status, expiry, audience, owner, and block checks.
- Explicitly revokes anonymous `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, and `TRIGGER` privileges on `public.stories` without changing authenticated story mutation privileges.
- Does not add unsupported close-friends or custom-audience behavior.

## Regression harness

`scripts/test_content_visibility_authorization.py` is staging-only and requires disposable fixtures for anonymous access, owner, authorized viewer, unauthorized viewer, follower, friend, non-friend, blocker, blocked user, public/private/followers/friends/draft/hidden posts, public/follower/friend/private/expired stories, dedicated blocker and blocked-owner stories, private comment/reply IDs, and public/private post/story media paths. The private story fixture must be owner-accessible for the owner read and storage checks. It covers direct REST and feed-view access, relationship and both-direction block visibility, lifecycle visibility, nested comments/replies, interaction metadata, impersonated comment creation, unauthorized comment/reply/post mutations with before/after state checks, and actual post/story Storage endpoint retrieval. Empty successful mutation responses are treated as possible RLS-filtered denials only after the target record is verified unchanged; network failures and server errors fail the assertion.

The harness has not executed because the Supabase organization cannot create another free project. No pass, fail, or skip totals are claimed.

## Deployment status

The migration and harness are prepared in GitHub but have not been applied to production or staging. Prompt 1.3 is **PARTIAL** pending independent review, isolated staging deployment, and actual multi-identity runtime regression results. Prompt 1.1 and Prompt 1.2 remain **PARTIAL**. Prompt 1.4 has not started.
