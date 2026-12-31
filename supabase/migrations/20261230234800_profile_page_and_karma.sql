create table public.profile_karma (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  item text not null,
  description text not null default '' check (char_length(description) <= 200),
  assigned_at timestamptz not null default now()
);
alter table public.profile_karma enable row level security;
revoke all on public.profile_karma from anon, authenticated;

create function private.karma_for(u uuid) returns public.profile_karma
language plpgsql security definer set search_path = '' as $$
declare k public.profile_karma;
  items text[] := array['🦊 Fox','🐢 Tortoise','🦅 Eagle','🐘 Elephant','🐬 Dolphin','🦁 Lion','🐝 Bee','🦉 Owl','🐙 Octopus','🦋 Butterfly','🐺 Wolf','🦒 Giraffe',
    '🌵 Cactus','🌻 Sunflower','🎋 Bamboo','🍀 Clover','🌴 Palm tree','🍄 Mushroom','🌹 Rose','🌳 Baobab',
    '🥭 Mango','🍍 Pineapple','🌶️ Pepper','🍯 Honey','🥥 Coconut','🍉 Watermelon','🍩 Doughnut','🍚 Jollof rice','🥑 Avocado','🍋 Lemon',
    '🧭 Compass','🕯️ Candle','🔑 Key','⏳ Hourglass','🪁 Kite','⚓ Anchor','🔭 Telescope','🥁 Drum','☂️ Umbrella','💎 Gem','🪞 Mirror','🎈 Balloon'];
begin
  insert into public.profile_karma(user_id, item) values (u, items[1 + floor(random() * array_length(items, 1))::int])
    on conflict (user_id) do nothing;
  select * into k from public.profile_karma where user_id = u;
  return k;
end $$;

create function public.profile_page(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); p public.profiles; k public.profile_karma;
begin
  if me is null then return null; end if;
  select * into p from public.profiles where account_status = 'active' and username::text = lower(btrim(p_name)) limit 1;
  if p.id is null then
    select * into p from public.profiles where account_status = 'active' and display_name = btrim(p_name) order by created_at limit 1;
  end if;
  if p.id is null or private.users_blocked(me, p.id) then return null; end if;
  k := private.karma_for(p.id);
  return jsonb_build_object('id', p.id, 'username', p.username, 'name', coalesce(p.display_name, p.username::text), 'bio', p.bio,
    'avatar', p.avatar_url, 'verified', p.verified_at is not null, 'me', p.id = me,
    'karma', k.item, 'karma_text', k.description,
    'followers', (select count(*) from public.follows where following_id = p.id),
    'following', (select count(*) from public.follows where follower_id = p.id),
    'mutuals', (select count(*) from public.profiles x where x.id not in (me, p.id) and private.are_friends(me, x.id) and private.are_friends(p.id, x.id)),
    'friend', private.are_friends(me, p.id),
    'i_follow', exists (select 1 from public.follows where follower_id = me and following_id = p.id),
    'request', (select jsonb_build_object('id', f.id, 'mine', f.sender_id = me) from public.friend_requests f where f.status::text = 'pending'
        and ((f.sender_id = me and f.recipient_id = p.id) or (f.sender_id = p.id and f.recipient_id = me)) limit 1),
    'message', (select jsonb_build_object('status', m.status, 'mine', m.sender_id = me) from public.message_requests m
        where (m.sender_id = me and m.recipient_id = p.id) or (m.sender_id = p.id and m.recipient_id = me)
        order by (m.sender_id = me) desc limit 1));
end $$;

create function public.profile_people(p_user uuid, p_kind text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or private.users_blocked(me, p_user) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('username', q.username, 'name', coalesce(q.display_name, q.username::text))) from (
    select x.username, x.display_name from public.profiles x
    where x.account_status = 'active' and not private.users_blocked(me, x.id) and case p_kind
      when 'followers' then exists (select 1 from public.follows f where f.follower_id = x.id and f.following_id = p_user)
      when 'following' then exists (select 1 from public.follows f where f.follower_id = p_user and f.following_id = x.id)
      when 'mutuals' then x.id not in (me, p_user) and private.are_friends(me, x.id) and private.are_friends(p_user, x.id)
      else false end
    order by x.display_name limit 100) q), '[]'::jsonb);
end $$;

create function public.karma_describe(p_text text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  perform private.karma_for(auth.uid());
  update public.profile_karma set description = btrim(coalesce(p_text, '')) where user_id = auth.uid();
end $$;

revoke all on function private.karma_for(uuid) from public, anon, authenticated;
revoke all on function public.profile_page(text), public.profile_people(uuid, text), public.karma_describe(text) from public, anon;
grant execute on function public.profile_page(text), public.profile_people(uuid, text), public.karma_describe(text) to authenticated;
notify pgrst, 'reload schema';
