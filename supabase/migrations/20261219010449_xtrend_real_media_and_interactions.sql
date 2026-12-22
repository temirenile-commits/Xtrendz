-- Durable media relations and privacy-aware post metadata
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS anonymous_mode text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS anonymous_group_name text,
  ADD COLUMN IF NOT EXISTS is_reel boolean NOT NULL DEFAULT false;

DO $$ BEGIN
  ALTER TABLE public.posts ADD CONSTRAINT posts_anonymous_mode_check CHECK (anonymous_mode IN ('none','anonymous','group_anonymous'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  media_id uuid NOT NULL REFERENCES public.user_media(id) ON DELETE RESTRICT,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, media_id)
);
ALTER TABLE public.post_media ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS post_media_visible_read ON public.post_media;
CREATE POLICY post_media_visible_read ON public.post_media FOR SELECT TO public USING (
  EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id)
);
DROP POLICY IF EXISTS post_media_owner_insert ON public.post_media;
CREATE POLICY post_media_owner_insert ON public.post_media FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.author_id = auth.uid())
  AND EXISTS (SELECT 1 FROM public.user_media m WHERE m.id = media_id AND m.owner_id = auth.uid())
);
DROP POLICY IF EXISTS post_media_owner_delete ON public.post_media;
CREATE POLICY post_media_owner_delete ON public.post_media FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.author_id = auth.uid())
);

CREATE TABLE IF NOT EXISTS public.post_reposts (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
ALTER TABLE public.post_reposts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS post_reposts_read ON public.post_reposts;
CREATE POLICY post_reposts_read ON public.post_reposts FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS post_reposts_self_write ON public.post_reposts;
CREATE POLICY post_reposts_self_write ON public.post_reposts FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.saved_posts (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS saved_posts_self ON public.saved_posts;
CREATE POLICY saved_posts_self ON public.saved_posts FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.post_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 120),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, reporter_id)
);
ALTER TABLE public.post_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS post_reports_self_insert ON public.post_reports;
CREATE POLICY post_reports_self_insert ON public.post_reports FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
DROP POLICY IF EXISTS post_reports_self_read ON public.post_reports;
CREATE POLICY post_reports_self_read ON public.post_reports FOR SELECT TO authenticated USING (reporter_id = auth.uid() OR has_role('moderator'::user_role) OR has_role('admin'::user_role));

CREATE TABLE IF NOT EXISTS public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  media_id uuid REFERENCES public.user_media(id) ON DELETE SET NULL,
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 2000),
  audience audience_type NOT NULL DEFAULT 'public',
  status content_status NOT NULL DEFAULT 'published',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS stories_visible_read ON public.stories;
CREATE POLICY stories_visible_read ON public.stories FOR SELECT TO public USING (
  status = 'published'::content_status AND expires_at > now() AND (
    audience = 'public'::audience_type OR owner_id = auth.uid() OR
    (audience = 'followers'::audience_type AND EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = auth.uid() AND f.following_id = owner_id)) OR
    (audience = 'friends'::audience_type AND EXISTS (SELECT 1 FROM public.friend_requests r WHERE r.status = 'accepted'::request_status AND ((r.sender_id = auth.uid() AND r.recipient_id = owner_id) OR (r.sender_id = owner_id AND r.recipient_id = auth.uid()))))
  )
);
DROP POLICY IF EXISTS stories_owner_write ON public.stories;
CREATE POLICY stories_owner_write ON public.stories FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- View used by the frontend. Anonymous posts expose a stable label but not the author identity.
DROP VIEW IF EXISTS public.feed_posts;
CREATE VIEW public.feed_posts WITH (security_invoker = true) AS
SELECT p.id,
  CASE WHEN p.anonymous_mode = 'none' OR p.author_id = auth.uid() THEN p.author_id ELSE NULL::uuid END AS author_id,
  p.body, p.audience, p.status, p.location, p.anonymous_mode, p.anonymous_group_name, p.is_reel, p.created_at, p.updated_at,
  CASE WHEN p.anonymous_mode = 'none' OR p.author_id = auth.uid() THEN pr.username ELSE NULL::text END AS author_username,
  CASE WHEN p.anonymous_mode = 'none' OR p.author_id = auth.uid() THEN pr.display_name ELSE CASE WHEN p.anonymous_mode = 'group_anonymous' THEN COALESCE(p.anonymous_group_name,'Anonymous group') ELSE 'Anonymous' END END AS author_display_name,
  CASE WHEN p.anonymous_mode = 'none' OR p.author_id = auth.uid() THEN pr.avatar_url ELSE NULL::text END AS author_avatar_url,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('id',pm.id,'media_id',pm.media_id,'bucket_id',um.bucket_id,'object_path',um.object_path,'mime_type',um.mime_type,'byte_size',um.byte_size,'visibility',um.visibility) ORDER BY pm.sort_order, pm.created_at)
    FROM public.post_media pm JOIN public.user_media um ON um.id = pm.media_id WHERE pm.post_id = p.id), '[]'::jsonb) AS media
FROM public.posts p LEFT JOIN public.profiles pr ON pr.id = p.author_id;
GRANT SELECT ON public.feed_posts TO anon, authenticated;

-- Authenticated viewers may read post media only when they can see the associated published post.
DROP POLICY IF EXISTS post_media_audience_read ON storage.objects;
CREATE POLICY post_media_audience_read ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'post-media' AND EXISTS (
    SELECT 1 FROM public.user_media um JOIN public.posts p ON p.id = um.related_id
    WHERE um.bucket_id = storage.objects.bucket_id AND um.object_path = storage.objects.name AND um.feature = 'post' AND p.status = 'published'::content_status AND (
      p.author_id = auth.uid() OR p.audience = 'public'::audience_type OR
      (p.audience = 'followers'::audience_type AND EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = auth.uid() AND f.following_id = p.author_id)) OR
      (p.audience = 'friends'::audience_type AND EXISTS (SELECT 1 FROM public.friend_requests r WHERE r.status = 'accepted'::request_status AND ((r.sender_id = auth.uid() AND r.recipient_id = p.author_id) OR (r.sender_id = p.author_id AND r.recipient_id = auth.uid()))))
    )
  )
);
