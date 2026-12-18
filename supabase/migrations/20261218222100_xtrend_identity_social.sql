create extension if not exists pgcrypto;

create type public.account_status as enum ('active','suspended','blocked','deleted');
create type public.user_role as enum ('user','creator','seller','moderator','admin');
create type public.audience_type as enum ('public','friends','followers','private');
create type public.content_status as enum ('draft','published','hidden','deleted','processing');
create type public.request_status as enum ('pending','accepted','declined','cancelled','blocked');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  bio text not null default '' check (char_length(bio) <= 500),
  avatar_url text,
  verified_at timestamptz,
  account_status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  profile_visibility public.audience_type not null default 'public',
  follow_approval_required boolean not null default false,
  allow_message_requests boolean not null default true,
  allow_calls boolean not null default true,
  story_default_audience public.audience_type not null default 'public',
  notification_preferences jsonb not null default '{}'::jsonb,
  appearance jsonb not null default '{}'::jsonb,
  chat_background text,
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.user_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status public.request_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (sender_id, recipient_id),
  check (sender_id <> recipient_id)
);

create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 10000),
  audience public.audience_type not null default 'public',
  status public.content_status not null default 'published',
  location text,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_comment_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  status public.content_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  notification_type text not null,
  entity_type text,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index follows_following_idx on public.follows(following_id);
create index posts_author_created_idx on public.posts(author_id, created_at desc);
create index posts_created_idx on public.posts(created_at desc);
create index comments_post_created_idx on public.comments(post_id, created_at);
create index notifications_recipient_created_idx on public.notifications(recipient_id, created_at desc);

create or replace function public.has_role(p_role public.user_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = p_role);
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.profile_settings for each row execute function public.touch_updated_at();
create trigger posts_touch before update on public.posts for each row execute function public.touch_updated_at();
create trigger comments_touch before update on public.comments for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare base_username text; candidate text; n integer := 0;
begin
  base_username := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'username', split_part(coalesce(new.email,''),'@',1), 'user'), '[^a-zA-Z0-9_]', '', 'g'));
  if length(base_username) < 3 then base_username := 'user'; end if;
  candidate := left(base_username, 24);
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1; candidate := left(base_username, 24) || n::text;
  end loop;
  insert into public.profiles(id, username, display_name) values (new.id, candidate, coalesce(new.raw_user_meta_data->>'display_name', candidate));
  insert into public.profile_settings(user_id) values (new.id);
  insert into public.user_roles(user_id, role) values (new.id, 'user');
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.profile_settings enable row level security;
alter table public.user_roles enable row level security;
alter table public.follows enable row level security;
alter table public.friend_requests enable row level security;
alter table public.blocks enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.notifications enable row level security;

create policy profiles_public_read on public.profiles for select using (account_status = 'active' or id = auth.uid() or public.has_role('admin'));
create policy profiles_self_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy settings_self_all on public.profile_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy roles_self_read on public.user_roles for select using (user_id = auth.uid() or public.has_role('admin'));
create policy follows_read on public.follows for select using (follower_id = auth.uid() or following_id = auth.uid() or not exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and (b.blocked_id = follower_id or b.blocked_id = following_id)));
create policy follows_self_insert on public.follows for insert with check (follower_id = auth.uid());
create policy follows_self_delete on public.follows for delete using (follower_id = auth.uid());
create policy requests_participant_read on public.friend_requests for select using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy requests_sender_insert on public.friend_requests for insert with check (sender_id = auth.uid());
create policy requests_participant_update on public.friend_requests for update using (sender_id = auth.uid() or recipient_id = auth.uid()) with check (sender_id = auth.uid() or recipient_id = auth.uid());
create policy blocks_self_all on public.blocks for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
create policy posts_visible_read on public.posts for select using (status = 'published' and (audience = 'public' or author_id = auth.uid() or (audience = 'followers' and exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = author_id)) or (audience = 'friends' and exists (select 1 from public.friend_requests r where r.status = 'accepted' and ((r.sender_id = auth.uid() and r.recipient_id = author_id) or (r.sender_id = author_id and r.recipient_id = auth.uid()))))));
create policy posts_owner_insert on public.posts for insert with check (author_id = auth.uid());
create policy posts_owner_update on public.posts for update using (author_id = auth.uid() or public.has_role('moderator') or public.has_role('admin')) with check (author_id = auth.uid() or public.has_role('moderator') or public.has_role('admin'));
create policy posts_owner_delete on public.posts for delete using (author_id = auth.uid() or public.has_role('moderator') or public.has_role('admin'));
create policy post_likes_read on public.post_likes for select using (true);
create policy post_likes_self_write on public.post_likes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy comments_visible_read on public.comments for select using (exists (select 1 from public.posts p where p.id = post_id and (p.status = 'published' or p.author_id = auth.uid())));
create policy comments_self_insert on public.comments for insert with check (author_id = auth.uid());
create policy comments_owner_update on public.comments for update using (author_id = auth.uid() or public.has_role('moderator') or public.has_role('admin')) with check (author_id = auth.uid() or public.has_role('moderator') or public.has_role('admin'));
create policy comments_owner_delete on public.comments for delete using (author_id = auth.uid() or public.has_role('moderator') or public.has_role('admin'));
create policy comment_likes_read on public.comment_likes for select using (true);
create policy comment_likes_self_write on public.comment_likes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_self_all on public.notifications for all using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

alter publication supabase_realtime add table public.follows;
alter publication supabase_realtime add table public.friend_requests;
alter publication supabase_realtime add table public.posts;
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.notifications;
