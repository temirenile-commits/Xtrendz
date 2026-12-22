create table if not exists public.rtc_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  channel_name text not null unique,
  session_type text not null check (session_type in ('voice_1to1','video_1to1','group_video','live')),
  status text not null default 'active' check (status in ('active','ended')),
  audience_count integer not null default 0 check (audience_count >= 0),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.rtc_session_members (
  session_id uuid not null references public.rtc_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('publisher','audience')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (session_id, user_id)
);

alter table public.rtc_sessions enable row level security;
alter table public.rtc_session_members enable row level security;

create policy "rtc sessions readable by members or live audiences"
  on public.rtc_sessions for select to authenticated
  using (owner_id = auth.uid() or exists (
    select 1 from public.rtc_session_members m
    where m.session_id = rtc_sessions.id and m.user_id = auth.uid()
  ) or session_type = 'live');

create policy "rtc owners create sessions"
  on public.rtc_sessions for insert to authenticated
  with check (owner_id = auth.uid());

create policy "rtc owners update sessions"
  on public.rtc_sessions for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "rtc members readable"
  on public.rtc_session_members for select to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.rtc_sessions s
    where s.id = rtc_session_members.session_id and s.owner_id = auth.uid()
  ));

create policy "users join sessions"
  on public.rtc_session_members for insert to authenticated
  with check (user_id = auth.uid());

create policy "users leave sessions"
  on public.rtc_session_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter publication supabase_realtime add table public.rtc_sessions;
alter publication supabase_realtime add table public.rtc_session_members;
