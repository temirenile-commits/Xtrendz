-- Xtrend Stage 1, Prompt 1.3.
-- Prepared for review; do not apply to production without approval.
-- Centralize content visibility and prevent views, comments, interactions, or media
-- metadata from bypassing post authorization.

drop function if exists private.can_view_post(uuid, uuid);
drop function if exists private.can_view_comment(uuid, uuid);

create or replace function private.can_view_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.posts p
     where p.id = p_post_id
       and not exists (
         select 1
           from public.blocks b
          where (b.blocker_id = p.author_id and b.blocked_id = (select auth.uid()))
             or (b.blocker_id = (select auth.uid()) and b.blocked_id = p.author_id)
       )
       and (
         (p.author_id = (select auth.uid()) and p.status in ('draft','published','hidden','processing'))
         or (p.status = 'published' and p.audience = 'public')
         or (
           p.status = 'published'
           and p.audience = 'followers'
           and exists (
             select 1 from public.follows f
              where f.follower_id = (select auth.uid()) and f.following_id = p.author_id
           )
         )
         or (
           p.status = 'published'
           and p.audience = 'friends'
           and exists (
             select 1 from public.friend_requests r
              where r.status = 'accepted'
                and ((r.sender_id = (select auth.uid()) and r.recipient_id = p.author_id)
                  or (r.sender_id = p.author_id and r.recipient_id = (select auth.uid())))
           )
         )
       )
  )
$$;

create or replace function private.can_view_comment(p_comment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.comments c
     where c.id = p_comment_id
       and c.status = 'published'
       and private.can_view_post(c.post_id)
  )
$$;

create or replace function private.can_view_story(p_story_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.stories s
     where s.id = p_story_id
       and s.status = 'published'
       and s.expires_at > now()
       and not exists (
         select 1
           from public.blocks b
          where (b.blocker_id = s.owner_id and b.blocked_id = (select auth.uid()))
             or (b.blocker_id = (select auth.uid()) and b.blocked_id = s.owner_id)
       )
       and (
         s.owner_id = (select auth.uid())
         or s.audience = 'public'
         or (s.audience = 'followers' and exists (
           select 1 from public.follows f
            where f.follower_id = (select auth.uid()) and f.following_id = s.owner_id
         ))
         or (s.audience = 'friends' and exists (
           select 1 from public.friend_requests r
            where r.status = 'accepted'
              and ((r.sender_id = (select auth.uid()) and r.recipient_id = s.owner_id)
                or (r.sender_id = s.owner_id and r.recipient_id = (select auth.uid())))
         ))
       )
  )
$$;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
revoke all on function private.can_view_post(uuid) from public;
revoke all on function private.can_view_comment(uuid) from public;
revoke all on function private.can_view_story(uuid) from public;
grant execute on function private.can_view_post(uuid) to anon, authenticated;
grant execute on function private.can_view_comment(uuid) to anon, authenticated;
grant execute on function private.can_view_story(uuid) to anon, authenticated;

alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.comment_likes enable row level security;
alter table public.post_media enable row level security;
alter table public.post_reposts enable row level security;
alter table public.saved_posts enable row level security;
alter table public.post_reports enable row level security;
alter table public.user_media enable row level security;
alter table public.stories enable row level security;
alter table storage.objects enable row level security;

-- Views must execute with the caller's RLS policies rather than the view owner.
alter view public.feed_posts set (security_invoker = true, security_barrier = true);

drop policy if exists stories_visible_read on public.stories;
create policy stories_visible_read
on public.stories for select to public
using ((select private.can_view_story(id)));

drop policy if exists posts_visible_read on public.posts;
create policy posts_visible_read
on public.posts for select to public
using ((select private.can_view_post(id)));

drop policy if exists comments_visible_read on public.comments;
create policy comments_visible_read
on public.comments for select to public
using ((select private.can_view_comment(id)));

drop policy if exists comments_self_insert on public.comments;
create policy comments_self_insert
on public.comments for insert to authenticated
with check (
  author_id = (select auth.uid())
  and (select private.can_view_post(post_id))
);

drop policy if exists comments_owner_update on public.comments;
create policy comments_owner_update
on public.comments for update to authenticated
using (
  (author_id = (select auth.uid()) and (select private.can_view_post(post_id)))
  or has_role('moderator'::user_role)
  or has_role('admin'::user_role)
)
with check (
  (author_id = (select auth.uid()) and (select private.can_view_post(post_id)))
  or has_role('moderator'::user_role)
  or has_role('admin'::user_role)
);

drop policy if exists comments_owner_delete on public.comments;
create policy comments_owner_delete
on public.comments for delete to authenticated
using (
  (author_id = (select auth.uid()) and (select private.can_view_post(post_id)))
  or has_role('moderator'::user_role)
  or has_role('admin'::user_role)
);

drop policy if exists comment_likes_read on public.comment_likes;
create policy comment_likes_read
on public.comment_likes for select to public
using ((select private.can_view_comment(comment_id)));

drop policy if exists comment_likes_self_write on public.comment_likes;
create policy comment_likes_self_write
on public.comment_likes for all to authenticated
using (
  user_id = (select auth.uid())
  and (select private.can_view_comment(comment_id))
)
with check (
  user_id = (select auth.uid())
  and (select private.can_view_comment(comment_id))
);

drop policy if exists post_likes_read on public.post_likes;
create policy post_likes_read
on public.post_likes for select to public
using ((select private.can_view_post(post_id)));

drop policy if exists post_likes_self_write on public.post_likes;
create policy post_likes_self_write
on public.post_likes for all to authenticated
using (
  user_id = (select auth.uid())
  and (select private.can_view_post(post_id))
)
with check (
  user_id = (select auth.uid())
  and (select private.can_view_post(post_id))
);

drop policy if exists post_media_visible_read on public.post_media;
create policy post_media_visible_read
on public.post_media for select to public
using ((select private.can_view_post(post_id)));

drop policy if exists post_media_owner_insert on public.post_media;
create policy post_media_owner_insert
on public.post_media for insert to authenticated
with check (
  exists (
    select 1 from public.posts p
     where p.id = post_id and p.author_id = (select auth.uid())
  )
  and exists (
    select 1 from public.user_media m
     where m.id = media_id and m.owner_id = (select auth.uid())
  )
);

drop policy if exists post_media_owner_delete on public.post_media;
create policy post_media_owner_delete
on public.post_media for delete to authenticated
using (exists (
  select 1 from public.posts p
   where p.id = post_id and p.author_id = (select auth.uid())
));

drop policy if exists post_reposts_read on public.post_reposts;
create policy post_reposts_read
on public.post_reposts for select to authenticated
using ((select private.can_view_post(post_id)));

drop policy if exists post_reposts_self_write on public.post_reposts;
create policy post_reposts_self_write
on public.post_reposts for all to authenticated
using (
  user_id = (select auth.uid())
  and (select private.can_view_post(post_id))
)
with check (
  user_id = (select auth.uid())
  and (select private.can_view_post(post_id))
);

drop policy if exists saved_posts_self on public.saved_posts;
create policy saved_posts_self
on public.saved_posts for all to authenticated
using (
  user_id = (select auth.uid())
  and (select private.can_view_post(post_id))
)
with check (
  user_id = (select auth.uid())
  and (select private.can_view_post(post_id))
);

drop policy if exists post_reports_self_insert on public.post_reports;
create policy post_reports_self_insert
on public.post_reports for insert to authenticated
with check (
  reporter_id = (select auth.uid())
  and (select private.can_view_post(post_id))
);

drop policy if exists post_reports_self_read on public.post_reports;
create policy post_reports_self_read
on public.post_reports for select to authenticated
using (
  reporter_id = (select auth.uid())
  or has_role('moderator'::user_role)
  or has_role('admin'::user_role)
);

-- Keep media metadata aligned with post visibility when it is attached to a post.
drop policy if exists user_media_public_read on public.user_media;
create policy user_media_public_read
on public.user_media for select to public
using (
  (visibility = 'public' and feature not in ('post', 'story'))
  or (feature = 'post' and related_id is not null
      and (select private.can_view_post(related_id)))
  or (feature = 'story' and exists (
    select 1 from public.stories s
     where s.media_id = user_media.id
       and (select private.can_view_story(s.id))
  ))
);

-- Storage object access must use the same post authorization predicate.
drop policy if exists post_media_audience_read on storage.objects;
create policy post_media_audience_read
on storage.objects for select to public
using (
  bucket_id = 'post-media'
  and exists (
    select 1
      from public.user_media um
     where um.bucket_id = objects.bucket_id
       and um.object_path = objects.name
       and um.feature = 'post'
       and um.related_id is not null
       and (select private.can_view_post(um.related_id))
  )
);

drop policy if exists story_media_audience_read on storage.objects;
create policy story_media_audience_read
on storage.objects for select to public
using (
  bucket_id = 'story-media'
  and exists (
    select 1
      from public.user_media um
      join public.stories s on s.media_id = um.id
     where um.bucket_id = objects.bucket_id
       and um.object_path = objects.name
       and um.feature = 'story'
       and (select private.can_view_story(s.id))
  )
);

-- Remove broad anonymous mutation grants while retaining public RLS-governed reads.
revoke insert, update, delete, truncate, references, trigger on table
  public.posts, public.comments, public.post_likes, public.comment_likes,
  public.post_media, public.post_reposts, public.saved_posts, public.post_reports,
  public.user_media, public.follows, public.friend_requests, public.blocks
from anon;

revoke insert, update, delete, truncate, references, trigger on table public.stories from anon;

revoke truncate, references, trigger on table
  public.posts, public.comments, public.post_likes, public.comment_likes,
  public.post_media, public.post_reposts, public.saved_posts, public.post_reports,
  public.user_media, public.follows, public.friend_requests, public.blocks
from authenticated;

revoke insert, update, delete, truncate, references, trigger on table storage.objects from anon;
