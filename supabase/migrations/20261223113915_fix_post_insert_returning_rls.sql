-- APPLIED to the live database on 2026-12-23 with owner approval.
-- Posting failed with "new row violates row-level security policy": the app asks for the new row back
-- (RETURNING), and can_view_post() cannot see a row that is still being inserted.
-- Let authors pass on the row's own columns. Visibility for everyone else is unchanged.
alter policy posts_visible_read on public.posts using (
  (author_id = (select auth.uid()) and status in ('draft','published','hidden','processing'))
  or (select private.can_view_post(posts.id))
);
