-- Advertising: member ads (premium, reviewed, then paid from the wallet), staff ads and an ad network. Only reachable through the functions below.
create table public.ads(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid references public.profiles(id) on delete cascade,
 tier text,
 title text not null check (char_length(title) between 3 and 60),
 body text not null default '' check (char_length(body)<=90),
 url text not null check (url ~* '^https://[^ ]+$' and char_length(url)<=300),
 image text check (image is null or (image ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' and char_length(image)<=200000)),
 days int not null check (days between 1 and 365),
 price_kobo bigint not null default 0 check (price_kobo>=0),
 status text not null default 'pending' check (status in ('pending','approved','active','paused','rejected','ended')),
 note text not null default '',
 starts_at timestamptz, ends_at timestamptz,
 views bigint not null default 0, clicks bigint not null default 0,
 reviewed_by uuid, created_at timestamptz not null default now());
create index ads_owner on public.ads(owner_id);
create index ads_live on public.ads(status,ends_at);
create table public.ad_rates(
 tier text primary key check (tier in ('user','creator','seller','business','news','music','podcast','movies')),
 price_per_day_kobo bigint not null default 0 check (price_per_day_kobo between 0 and 100000000),
 enabled boolean not null default false,
 require_premium boolean not null default true,
 check (not enabled or price_per_day_kobo>0));
insert into public.ad_rates(tier) values ('user'),('creator'),('seller'),('business'),('news'),('music'),('podcast'),('movies');
create table public.ad_network(
 id boolean primary key default true check (id),
 enabled boolean not null default false,
 client_id text not null default '' check (client_id='' or client_id ~ '^ca-pub-[0-9]{10,20}$'),
 slot_id text not null default '' check (slot_id='' or slot_id ~ '^[0-9]{6,20}$'));
insert into public.ad_network default values;
alter table public.ads enable row level security;
alter table public.ad_rates enable row level security;
alter table public.ad_network enable row level security;

create function public.ad_state() returns jsonb language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then null else jsonb_build_object(
  'advertise', private.has_feature(auth.uid(),'advertise'),
  'rates', (select coalesce(jsonb_agg(jsonb_build_object('tier',tier,'price',price_per_day_kobo,'require_premium',require_premium)),'[]') from public.ad_rates where enabled and private.can_buy_tier(auth.uid(),tier)),
  'ads', (select coalesce(jsonb_agg(to_jsonb(a)-'image'-'owner_id'-'reviewed_by' order by a.created_at desc),'[]') from public.ads a where owner_id=auth.uid())) end $$;

create function public.ad_submit(p jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r public.ad_rates; d int:=(p->>'days')::int; i uuid;
begin
 if me is null or not exists(select 1 from public.profiles where id=me and account_status='active') then raise exception 'Sign in first' using errcode='42501'; end if;
 select * into r from public.ad_rates where tier=p->>'tier' and enabled;
 if r.tier is null or not private.can_buy_tier(me,r.tier) then raise exception 'Advertising is not open for this account type'; end if;
 if r.require_premium and not private.has_feature(me,'advertise') then raise exception 'Get a Premium plan with advertising first' using errcode='42501'; end if;
 if d is null or d not between 1 and 90 then raise exception 'Choose 1 to 90 days'; end if;
 if (select count(*) from public.ads where owner_id=me and status in ('pending','approved'))>=5 then raise exception 'You already have 5 ads waiting'; end if;
 insert into public.ads(owner_id,tier,title,body,url,image,days,price_kobo)
 values(me,r.tier,btrim(p->>'title'),btrim(coalesce(p->>'body','')),btrim(p->>'url'),nullif(p->>'image',''),d,r.price_per_day_kobo*d) returning id into i;
 return i;
end $$;

create function public.ad_cancel(p_ad uuid) returns void language sql security definer set search_path='' as $$
 update public.ads set status='ended' where id=p_ad and owner_id=auth.uid() and status in ('pending','approved') $$;

create function public.ad_pay(p_ad uuid,p_idempotency_key text,p_pin text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=wallet.me(); w wallet.wallets; a public.ads; chk jsonb;
begin
 if coalesce(char_length(p_idempotency_key),0) not between 16 and 80 then raise exception 'Bad request'; end if;
 select * into w from wallet.wallets where user_id=me for no key update;
 if w.id is null or w.status<>'active' then raise exception 'Your wallet is not available'; end if;
 select * into a from public.ads where id=p_ad and owner_id=me for update;
 if a.id is null then raise exception 'Ad not found'; end if;
 if a.status='active' then return jsonb_build_object('ok',true); end if;
 if a.status<>'approved' then raise exception 'This ad is not waiting for payment'; end if;
 if (select balance from wallet.ledger_accounts where wallet_id=w.id and kind='available')<a.price_kobo then raise exception 'Insufficient balance'; end if;
 chk:=wallet.check_pin(me,p_pin); if chk is not null then return chk; end if;
 perform wallet.post('premium_buy',wallet.new_ref('xta'),me,'ad:'||a.id,w.id,null,a.price_kobo,0,'Advertising: '||a.title,null,
  jsonb_build_array(jsonb_build_object('a',wallet.account(w.id,'available'),'v',-a.price_kobo),jsonb_build_object('a',(select id from wallet.ledger_accounts where kind='fees' limit 1),'v',a.price_kobo)));
 update public.ads set status='active',starts_at=now(),ends_at=now()+make_interval(days=>a.days) where id=a.id;
 return jsonb_build_object('ok',true);
end $$;

create function public.ad_feed() returns jsonb language sql volatile security definer set search_path='' as $$
 select case when auth.uid() is null or exists(select 1 from public.premium_memberships m where m.user_id=auth.uid() and m.expires_at>now() and (m.features is null or 'no_ads'=any(m.features)))
  then jsonb_build_object('ads','[]'::jsonb,'network',null)
  else jsonb_build_object(
   'ads',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select id,title,body,url,image from public.ads where status='active' and (ends_at is null or ends_at>now()) order by random() limit 8) q),
   'network',(select jsonb_build_object('client_id',client_id,'slot_id',slot_id) from public.ad_network where enabled and client_id<>'' and slot_id<>'')) end $$;

create function public.ad_hit(p_ad uuid,p_click boolean) returns void language sql security definer set search_path='' as $$
 update public.ads set views=views+(case when p_click then 0 else 1 end), clicks=clicks+(case when p_click then 1 else 0 end)
 where id=p_ad and status='active' and auth.uid() is not null $$;

create function public.ad_admin(p_action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ads; d int;
begin
 perform private.need(case when p_action in ('rate','network') then 3 else 2 end);
 if p_action='review' then
  update public.ads set status=case when (p->>'approve')::boolean then 'approved' else 'rejected' end, note=left(coalesce(p->>'note',''),300), reviewed_by=auth.uid()
   where id=(p->>'id')::uuid and status='pending' returning * into a;
  if a.id is null then raise exception 'Already reviewed'; end if;
 elsif p_action='create' then
  d:=coalesce((p->>'days')::int,30);
  insert into public.ads(title,body,url,image,days,status,starts_at,ends_at,reviewed_by)
   values(btrim(p->>'title'),btrim(coalesce(p->>'body','')),btrim(p->>'url'),nullif(p->>'image',''),d,'active',now(),now()+make_interval(days=>d),auth.uid());
 elsif p_action in ('pause','resume','end') then
  update public.ads set status=case p_action when 'pause' then 'paused' when 'resume' then 'active' else 'ended' end
   where id=(p->>'id')::uuid and status = any(case p_action when 'pause' then array['active'] when 'resume' then array['paused'] else array['active','paused','approved','pending'] end);
  if not found then raise exception 'That ad can no longer be changed'; end if;
 elsif p_action='rate' then
  update public.ad_rates set price_per_day_kobo=(p->>'price_kobo')::bigint, enabled=(p->>'enabled')::boolean, require_premium=(p->>'require_premium')::boolean where tier=p->>'tier';
  if not found then raise exception 'Unknown account type'; end if;
 elsif p_action='network' then
  update public.ad_network set enabled=(p->>'enabled')::boolean, client_id=btrim(coalesce(p->>'client_id','')), slot_id=btrim(coalesce(p->>'slot_id','')) where id;
 elsif p_action<>'list' then raise exception 'Unknown action'; end if;
 if p_action<>'list' then perform private.log_admin('ads '||p_action, coalesce(p->>'id',p->>'tier',p->>'title',''), 'Advertising'); end if;
 return jsonb_build_object(
  'ads',(select coalesce(jsonb_agg(to_jsonb(q)),'[]') from (select x.*, u.username from public.ads x left join public.profiles u on u.id=x.owner_id order by (x.status='pending') desc, x.created_at desc limit 200) q),
  'rates',(select jsonb_agg(to_jsonb(r) order by r.tier) from public.ad_rates r),
  'network',(select to_jsonb(n) from public.ad_network n));
end $$;

/* Suspended accounts cannot sign in, so an appeal is sent without a session. It answers the same whether or not the account exists. */
create function public.appeal_send(p_email text,p_message text) returns void language plpgsql security definer set search_path='' as $$
declare u public.profiles;
begin
 if char_length(btrim(coalesce(p_message,''))) not between 10 and 1500 then raise exception 'Write between 10 and 1500 characters'; end if;
 select p.* into u from auth.users a join public.profiles p on p.id=a.id where lower(a.email)=lower(btrim(p_email)) and p.account_status in ('suspended','blocked');
 if u.id is null or exists(select 1 from public.appeals where user_id=u.id and status='open') then return; end if;
 insert into public.appeals(user_id,message,status) values(u.id,left('@'||u.username||' ('||u.account_status||'): '||btrim(p_message),2000),'open');
end $$;

revoke all on function public.ad_state(), public.ad_submit(jsonb), public.ad_cancel(uuid), public.ad_pay(uuid,text,text), public.ad_feed(), public.ad_hit(uuid,boolean), public.ad_admin(text,jsonb), public.appeal_send(text,text) from public, anon;
grant execute on function public.ad_state(), public.ad_submit(jsonb), public.ad_cancel(uuid), public.ad_pay(uuid,text,text), public.ad_feed(), public.ad_hit(uuid,boolean), public.ad_admin(text,jsonb) to authenticated;
grant execute on function public.appeal_send(text,text) to anon, authenticated;

create or replace function public.premium_admin(p_action text, p jsonb) returns void language plpgsql security definer set search_path='' as $function$
declare f text[];
begin
 if not exists(select 1 from private.super_admin where user_id=auth.uid()) then raise exception 'Super admin only' using errcode='42501'; end if;
 if p_action='add' then
  select array_agg(x) into f from jsonb_array_elements_text(coalesce(p->'features','[]'::jsonb)) x;
  if f is null or not f <@ array['no_ads','anonymous_posts','go_live','private_groups','view_once_xdrop','subscriber_content','advertise'] then raise exception 'Choose at least one feature'; end if;
  insert into public.premium_plans(tier,name,price_kobo,days,features) values(p->>'tier',btrim(p->>'name'),(p->>'price_kobo')::bigint,(p->>'days')::int,f);
 elsif p_action='remove' then update public.premium_plans set active=false where id=(p->>'id')::uuid;
 elsif p_action='enforce' then update public.premium_config set enforce=(p->>'on')::boolean where id;
 else raise exception 'Unknown action'; end if;
 perform private.log_admin('premium '||p_action, coalesce(p->>'name',p->>'id',p->>'on'), 'Premium settings');
end $function$;
