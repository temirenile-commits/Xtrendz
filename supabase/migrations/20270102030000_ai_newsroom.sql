-- AI Newsroom: drafts written by free OpenRouter models, published into the existing News system only after an admin approves.
-- Clients can only read (admins) and call the admin functions below. The worker (service role) does the writing.
insert into public.news_categories(slug,name,tag,sort) values
 ('africa','Africa','africanews',9),('science','Science','sciencenews',10),('education','Education','educationnews',11)
on conflict (slug) do nothing;

create table public.ai_news_settings(
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  interval_minutes int not null default 300 check (interval_minutes between 60 and 1440),
  daily_request_limit int not null default 40 check (daily_request_limit between 0 and 1000),
  stories_per_run int not null default 5 check (stories_per_run between 1 and 20),
  preferred_models text[] not null default '{}',
  next_collect_at timestamptz not null default now());
insert into public.ai_news_settings default values;

create table public.ai_news_drafts(
  id uuid primary key default gen_random_uuid(),
  status text not null default 'queued' check (status in ('queued','pending_review','needs_verification','saved','approved','published','rejected','failed')),
  category text not null references public.news_categories(slug),
  fingerprint text not null unique,
  topic text not null,
  headline text check (char_length(headline) <= 160),
  body text check (char_length(body) <= 7000),
  sources jsonb not null default '[]',
  outlets int not null default 1,
  flags jsonb not null default '[]',
  image jsonb,
  image_options jsonb not null default '[]',
  model text,
  research_note text check (char_length(research_note) <= 500),
  attempts int not null default 0,
  locked_at timestamptz,
  approved_by uuid references public.profiles(id), approved_at timestamptz,
  rejected_reason text,
  post_id uuid references public.posts(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (status not in ('approved','published') or (approved_by is not null and approved_at is not null)));
create index ai_news_drafts_status on public.ai_news_drafts(status, created_at desc);

create table public.ai_news_seen(url text primary key, seen_at timestamptz not null default now());

create table public.ai_news_jobs(
  id uuid primary key default gen_random_uuid(),
  status text not null default 'running' check (status in ('running','done','failed')),
  started_at timestamptz not null default now(), finished_at timestamptz,
  summary jsonb not null default '{}');
create unique index ai_news_one_running on public.ai_news_jobs(status) where status = 'running';

create table public.ai_news_usage(
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  model text not null, ok boolean, http_status int, tokens int, cost numeric, note text, draft_id uuid);
create index ai_news_usage_at on public.ai_news_usage(at desc);

do $$ declare t text; begin
  foreach t in array array['ai_news_settings','ai_news_drafts','ai_news_seen','ai_news_jobs','ai_news_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['ai_news_settings','ai_news_drafts','ai_news_jobs','ai_news_usage'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format($p$create policy %I on public.%I for select to authenticated using ((select public.has_role('admin')))$p$, t||'_admin_read', t);
  end loop;
end $$;

create table private.ai_news_cron(id boolean primary key default true check (id), secret text not null);
insert into private.ai_news_cron values (true, replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''));

create function private.ai_news_admin() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_role('admin') then raise exception 'admin only' using errcode = '42501'; end if;
end $$;

create function public.ai_news_save_settings(p_enabled boolean, p_interval int, p_daily int, p_per_run int, p_models text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.ai_news_admin();
  if exists (select 1 from unnest(coalesce(p_models,'{}')) m where m !~ '^[A-Za-z0-9._/-]+:free$') then
    raise exception 'Only model IDs ending in :free are allowed'; end if;
  update public.ai_news_settings set enabled = p_enabled, daily_request_limit = p_daily, stories_per_run = p_per_run,
    preferred_models = coalesce(p_models,'{}'),
    next_collect_at = case when interval_minutes <> p_interval then now() + make_interval(mins => p_interval) else next_collect_at end,
    interval_minutes = p_interval where id;
  perform private.log_admin('ai_news_settings', 'ai_news', format('enabled %s, every %s min, %s requests/day', p_enabled, p_interval, p_daily));
end $$;

-- Every admin decision on a draft. Editing or new research always withdraws an earlier approval.
create function public.ai_news_review(p_id uuid, p_action text, p_headline text default null, p_body text default null,
  p_category text default null, p_note text default null, p_image int default null) returns text
language plpgsql security definer set search_path = '' as $$
declare d public.ai_news_drafts; s text;
begin
  perform private.ai_news_admin();
  select * into d from public.ai_news_drafts where id = p_id for update;
  if not found then raise exception 'Draft not found'; end if;
  if d.status = 'published' then raise exception 'This story is already published'; end if;
  if d.status = 'queued' and p_action <> 'reject' then raise exception 'This story is still being written'; end if;
  if p_action = 'edit' then
    if coalesce(char_length(btrim(p_headline)),0) < 3 or coalesce(char_length(btrim(p_body)),0) < 100 then raise exception 'Add a headline and at least 100 characters of text'; end if;
    update public.ai_news_drafts set headline = btrim(p_headline), body = btrim(p_body), category = coalesce(p_category, category),
      image = case when p_image is null then image when p_image < 0 then null else image_options->p_image end,
      status = case when status in ('approved','rejected','failed') then 'pending_review' else status end,
      approved_by = null, approved_at = null, updated_at = now() where id = p_id;
  elsif p_action = 'approve' then
    if d.headline is null or d.body is null then raise exception 'There is no article to approve'; end if;
    update public.ai_news_drafts set status = 'approved', approved_by = auth.uid(), approved_at = now(), updated_at = now() where id = p_id;
  elsif p_action in ('reject','save') then
    update public.ai_news_drafts set status = case p_action when 'reject' then 'rejected' else 'saved' end,
      rejected_reason = case p_action when 'reject' then left(p_note,500) end, approved_by = null, approved_at = null, updated_at = now() where id = p_id;
  elsif p_action = 'research' then
    update public.ai_news_drafts set status = 'queued', research_note = left(coalesce(p_note,''),500), attempts = 0, locked_at = null,
      approved_by = null, approved_at = null, updated_at = now() where id = p_id;
  else raise exception 'Unknown action';
  end if;
  select status into s from public.ai_news_drafts where id = p_id;
  perform private.log_admin('ai_news_'||p_action, p_id::text, left('AI newsroom: ' || coalesce(nullif(p_note,''), p_headline, d.headline, d.topic), 200));
  return s;
end $$;

-- Reserve one request against the daily and per-minute limits before calling the model.
create function public.ai_news_reserve(p_model text, p_draft uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  if p_model !~ ':free$' then raise exception 'paid models are not allowed'; end if;
  perform pg_advisory_xact_lock(hashtext('ai_news_usage'));
  if (select count(*) from public.ai_news_usage where at >= (date_trunc('day', now() at time zone 'utc') at time zone 'utc'))
       >= (select daily_request_limit from public.ai_news_settings) then return null; end if;
  if (select count(*) from public.ai_news_usage where at > now() - interval '1 minute') >= 15 then return null; end if;
  insert into public.ai_news_usage(model, draft_id) values (p_model, p_draft) returning id into n;
  return n;
end $$;

create function public.ai_news_claim() returns setof public.ai_news_drafts
language sql security definer set search_path = '' as $$
  update public.ai_news_drafts set locked_at = now(), attempts = attempts + 1
  where id = (select id from public.ai_news_drafts where status = 'queued' and (locked_at is null or locked_at < now() - interval '10 minutes')
              order by (research_note is not null) desc, outlets desc, created_at desc limit 1 for update skip locked)
  returning *
$$;

create function public.ai_news_cron_ok(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select 1 from private.ai_news_cron where secret = p_secret) $$;

-- Publishing uses the existing posts, media and news_items tables, under the existing Xtrendz News channel.
create function public.ai_news_publish(p_id uuid, p_admin uuid, p_post uuid, p_path text, p_mime text, p_size bigint) returns uuid
language plpgsql security definer set search_path = '' as $$
declare d public.ai_news_drafts; c public.news_channels; m uuid; t text; credit text := ''; src text;
begin
  if not (exists (select 1 from public.user_roles where user_id = p_admin and role::text = 'admin')
       or exists (select 1 from private.super_admin where user_id = p_admin)) then raise exception 'admin only' using errcode = '42501'; end if;
  select * into d from public.ai_news_drafts where id = p_id for update;
  if not found or d.status <> 'approved' or d.approved_by is null then raise exception 'Only an approved story can be published'; end if;
  select * into c from public.news_channels where handle = 'xtrendznews' and status = 'verified';
  if not found then raise exception 'The Xtrendz News channel is not available'; end if;
  select tag into t from public.news_categories where slug = d.category;
  if p_path is not null and d.image is not null then
    credit := case when coalesce((d.image->>'ai')::boolean,false) then 'Image: AI-generated illustration, not a real photograph.'
      else 'File photo: ' || coalesce(d.image->>'author','unknown') || ' · ' || coalesce(d.image->>'license','') || ' · ' || coalesce(d.image->>'page','') end;
  end if;
  select string_agg(distinct '• ' || (x->>'outlet') || ': ' || (x->>'url'), E'\n') into src from jsonb_array_elements(d.sources) x;
  insert into public.posts(id, author_id, body, audience, status) values (p_post, c.owner_id,
    left(concat_ws(E'\n\n', d.headline, d.body, nullif(credit,''), E'Sources:\n' || src, 'Written with AI assistance and approved by an Xtrendz editor.', '#news #' || t), 10000),
    'public', 'published');
  if p_path is not null then
    insert into public.user_media(owner_id, bucket_id, object_path, feature, related_id, visibility, mime_type, byte_size)
      values (c.owner_id, 'post-media', p_path, 'post', p_post, 'private', p_mime, p_size) returning id into m;
    insert into public.post_media(post_id, media_id, sort_order) values (p_post, m, 0);
  end if;
  insert into public.news_items(channel_id, category, kind, headline, post_id) values (c.id, d.category, 'article', d.headline, p_post);
  update public.ai_news_drafts set status = 'published', post_id = p_post, published_at = now(), updated_at = now() where id = p_id;
  insert into public.admin_audit_log(staff_id, action, target, reason) values (p_admin, 'ai_news_publish', p_id::text, left('AI newsroom: ' || d.headline, 200));
  return p_post;
end $$;

-- Cron: wake the worker only when a collection is due or stories are waiting.
create function private.ai_news_tick() returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.ai_news_settings where enabled and next_collect_at <= now())
     or exists (select 1 from public.ai_news_settings s where s.enabled and exists (select 1 from public.ai_news_drafts where status = 'queued')) then
    perform net.http_post(url := 'https://ucsjrhltxcpqwcyoptfg.supabase.co/functions/v1/ai-newsroom',
      headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select secret from private.ai_news_cron)),
      body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 5000);
  end if;
end $$;

revoke all on function private.ai_news_admin(), private.ai_news_tick(),
  public.ai_news_save_settings(boolean,int,int,int,text[]), public.ai_news_review(uuid,text,text,text,text,text,int),
  public.ai_news_reserve(text,uuid), public.ai_news_claim(), public.ai_news_cron_ok(text),
  public.ai_news_publish(uuid,uuid,uuid,text,text,bigint) from public, anon, authenticated;
grant execute on function public.ai_news_save_settings(boolean,int,int,int,text[]), public.ai_news_review(uuid,text,text,text,text,text,int) to authenticated;
grant execute on function public.ai_news_reserve(text,uuid), public.ai_news_claim(), public.ai_news_cron_ok(text),
  public.ai_news_publish(uuid,uuid,uuid,text,text,bigint) to service_role;

select cron.schedule('ai-newsroom', '*/10 * * * *', 'select private.ai_news_tick()');
