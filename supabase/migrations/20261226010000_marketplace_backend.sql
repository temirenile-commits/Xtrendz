-- Xtrendz Market backend. Extends market_listings and the existing wallet ledger. All money is in kobo.
-- Checkout stays off until: update public.market_settings set checkout_enabled = true;

create table public.market_settings (
  id boolean primary key default true check (id),
  checkout_enabled boolean not null default false,
  fee_percent integer not null default 10 check (fee_percent between 0 and 50),
  app_delivery_fee_minor bigint not null default 150000 check (app_delivery_fee_minor between 0 and 100000000),
  express_fee_minor bigint not null default 250000 check (express_fee_minor between 0 and 100000000),
  pass_price_per_day_minor bigint not null default 50000 check (pass_price_per_day_minor between 100 and 100000000),
  pass_simulation boolean not null default true,  -- testing: passes are granted without taking money
  auto_release_days integer not null default 7 check (auto_release_days >= 1)
);
insert into public.market_settings default values;

create table public.market_shops (
  owner_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  about text not null default '' check (char_length(about) <= 1000),
  location text not null default '' check (char_length(location) <= 80),
  delivery_by text not null default 'app' check (delivery_by in ('app','own')),  -- Xtrendz delivery agent or the seller's own
  created_at timestamptz not null default now()
);

create table public.market_seller_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  days integer not null check (days between 1 and 30),
  amount_minor bigint not null check (amount_minor >= 0),
  simulated boolean not null,
  idempotency_key text not null,
  starts_at timestamptz not null, ends_at timestamptz not null,
  created_at timestamptz not null default now(), unique (user_id, idempotency_key));
create index market_seller_passes_active on public.market_seller_passes (user_id, ends_at desc);

-- a seller is someone the admin approved, or someone with a running seller pass
create function private.market_can_sell(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = p_user and role = 'seller')
      or exists (select 1 from public.market_seller_passes where user_id = p_user and ends_at > now()) $$;
revoke all on function private.market_can_sell(uuid) from public, anon;
grant execute on function private.market_can_sell(uuid) to authenticated;

alter table public.market_listings
  add column category text not null default 'Fashion' check (category in ('Fashion','Phones','Beauty','Home','Gaming','Books','Groceries','Art')),
  add column stock integer not null default 0 check (stock >= 0),
  add column delivery_fee_minor bigint not null default 0 check (delivery_fee_minor between 0 and 100000000),
  add column variants jsonb not null default '{}' check (jsonb_typeof(variants) = 'object'),
  add column media text[] not null default '{}' check (cardinality(media) <= 8),
  add column updated_at timestamptz not null default now();
create index market_listings_browse on public.market_listings (status, category, created_at desc);
create index market_listings_seller on public.market_listings (seller_id);

-- the admin reason rule stays for staff edits; seller saves and stock changes from the functions below skip it
drop trigger staff_row_guard on public.market_listings;
create trigger staff_row_guard before update on public.market_listings for each row
  when (coalesce(current_setting('market.internal', true), '') <> 'on')
  execute function private.staff_row_guard();

create table public.market_wishlist (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.market_listings(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, listing_id));
create table public.market_shop_follows (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  shop_id uuid not null references public.market_shops(owner_id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, shop_id));
create table public.market_cart (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.market_listings(id) on delete cascade,
  options jsonb not null default '{}', qty integer not null default 1 check (qty between 1 and 99),
  saved_for_later boolean not null default false,
  created_at timestamptz not null default now(), primary key (user_id, listing_id, options));

create table public.market_orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 10501) unique,
  checkout_key text not null,
  buyer_id uuid not null references public.profiles(id),
  seller_id uuid not null references public.profiles(id),
  status text not null default 'paid' check (status in ('paid','processing','dispatched','out_for_delivery','delivered','completed','cancelled','refunded','disputed')),
  subtotal_minor bigint not null check (subtotal_minor > 0),
  delivery_minor bigint not null check (delivery_minor >= 0),
  total_minor bigint not null check (total_minor = subtotal_minor + delivery_minor),
  fee_minor bigint not null check (fee_minor >= 0 and fee_minor <= subtotal_minor),
  method text not null check (method in ('Standard','Express','Pickup')),
  delivery_by text not null check (delivery_by in ('app','own')),
  recipient text not null, phone text not null, address text not null, note text not null default '',
  created_at timestamptz not null default now(), delivered_at timestamptz, closed_at timestamptz,
  unique (buyer_id, checkout_key, seller_id), check (buyer_id <> seller_id));
create index market_orders_buyer on public.market_orders (buyer_id, created_at desc);
create index market_orders_seller on public.market_orders (seller_id, created_at desc);
create table public.market_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.market_orders(id) on delete cascade,
  listing_id uuid references public.market_listings(id) on delete set null,
  title text not null, price_minor bigint not null, qty integer not null check (qty > 0), options jsonb not null default '{}');
create index market_order_items_order on public.market_order_items (order_id);
create table public.market_order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.market_orders(id) on delete cascade,
  status text not null, actor_id uuid, note text not null default '', created_at timestamptz not null default now());
create index market_order_events_order on public.market_order_events (order_id);

create table public.market_reviews (
  order_id uuid not null references public.market_orders(id) on delete cascade,
  listing_id uuid not null references public.market_listings(id) on delete cascade,
  buyer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5), body text not null default '' check (char_length(body) <= 1000),
  created_at timestamptz not null default now(), primary key (order_id, listing_id));
create index market_reviews_listing on public.market_reviews (listing_id);
create table public.market_questions (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.market_listings(id) on delete cascade,
  asker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 3 and 140),
  answer text check (char_length(answer) <= 500), created_at timestamptz not null default now());
create table public.market_reports (
  listing_id uuid not null references public.market_listings(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  created_at timestamptz not null default now(), primary key (listing_id, reporter_id));

-- access ---------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['market_settings','market_seller_passes','market_shops','market_wishlist','market_shop_follows','market_cart','market_orders','market_order_items','market_order_events','market_reviews','market_questions','market_reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;
revoke insert, update, delete, truncate on public.market_settings, public.market_seller_passes, public.market_orders, public.market_order_items, public.market_order_events from authenticated;
grant select on public.market_settings, public.market_seller_passes, public.market_shops, public.market_orders, public.market_order_items, public.market_order_events, public.market_reviews, public.market_questions to authenticated;
grant select on public.market_shops, public.market_reviews, public.market_questions to anon;

create policy market_settings_read on public.market_settings for select to authenticated using (true);
create policy market_passes_read on public.market_seller_passes for select to authenticated using (user_id = auth.uid() or public.staff_ok(2));
create policy market_shops_read on public.market_shops for select using (true);
create policy market_shops_add on public.market_shops for insert to authenticated with check (owner_id = auth.uid() and private.market_can_sell(auth.uid()));
create policy market_shops_edit on public.market_shops for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy market_wishlist_own on public.market_wishlist for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy market_follows_own on public.market_shop_follows for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy market_cart_own on public.market_cart for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy market_orders_read on public.market_orders for select to authenticated using (auth.uid() in (buyer_id, seller_id) or public.staff_ok(2));
create policy market_items_read on public.market_order_items for select to authenticated using (exists (select 1 from public.market_orders o where o.id = order_id));
create policy market_events_read on public.market_order_events for select to authenticated using (exists (select 1 from public.market_orders o where o.id = order_id));
create policy market_reviews_read on public.market_reviews for select using (true);
create policy market_reviews_add on public.market_reviews for insert to authenticated with check (buyer_id = auth.uid() and exists (
  select 1 from public.market_orders o join public.market_order_items i on i.order_id = o.id
  where o.id = market_reviews.order_id and o.buyer_id = auth.uid() and o.status = 'completed' and i.listing_id = market_reviews.listing_id));
create policy market_questions_read on public.market_questions for select using (exists (select 1 from public.market_listings l where l.id = listing_id));
create policy market_questions_ask on public.market_questions for insert to authenticated with check (asker_id = auth.uid() and answer is null and exists (
  select 1 from public.market_listings l where l.id = listing_id and l.status = 'approved' and not private.users_blocked(l.seller_id, auth.uid())));
revoke update on public.market_questions from authenticated;
grant update (answer) on public.market_questions to authenticated;
create policy market_questions_answer on public.market_questions for update to authenticated
  using (exists (select 1 from public.market_listings l where l.id = listing_id and l.seller_id = auth.uid()))
  with check (exists (select 1 from public.market_listings l where l.id = listing_id and l.seller_id = auth.uid()));
create policy market_reports_add on public.market_reports for insert to authenticated with check (reporter_id = auth.uid());
create policy market_reports_read on public.market_reports for select to authenticated using (reporter_id = auth.uid() or public.staff_ok(1));

-- selling ---------------------------------------------------------------
create function public.market_save_listing(p_id uuid, p_title text, p_description text, p_price_minor bigint, p_category text,
  p_stock integer, p_delivery_fee_minor bigint default 0, p_variants jsonb default '{}', p_media text[] default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := wallet.me(); l public.market_listings; v uuid;
begin
  if not private.market_can_sell(me) then raise exception 'You need a seller pass or seller approval to list products' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_title,''))) not between 3 and 60 then raise exception 'The name must be 3 to 60 characters'; end if;
  if char_length(coalesce(p_description,'')) > 2000 then raise exception 'The description is too long'; end if;
  if p_price_minor is null or p_price_minor not between 10000 and 100000000000 then raise exception 'Set a price of at least 100 naira'; end if;
  if exists (select 1 from unnest(coalesce(p_media,'{}')) m where split_part(m,'/',1) <> me::text) then
    raise exception 'Photos must be your own uploads' using errcode = '42501'; end if;
  perform set_config('market.internal', 'on', true);
  if p_id is null then
    insert into public.market_listings(seller_id,title,description,price_minor,category,stock,delivery_fee_minor,variants,media)
    values (me,btrim(p_title),coalesce(p_description,''),p_price_minor,p_category,p_stock,coalesce(p_delivery_fee_minor,0),coalesce(p_variants,'{}'),coalesce(p_media,'{}')) returning id into v;
  else
    select * into l from public.market_listings where id = p_id and seller_id = me for update;
    if l.id is null or l.status = 'removed' then raise exception 'Listing not found'; end if;
    -- a change to what buyers see goes back to review; stock and delivery fee do not
    update public.market_listings set title = btrim(p_title), description = coalesce(p_description,''), price_minor = p_price_minor,
      category = p_category, stock = p_stock, delivery_fee_minor = coalesce(p_delivery_fee_minor,0), variants = coalesce(p_variants,'{}'),
      media = coalesce(p_media,'{}'), updated_at = now(),
      status = case when (l.title,l.description,l.price_minor,l.category,l.variants,l.media) is distinct from
        (btrim(p_title),coalesce(p_description,''),p_price_minor,p_category,coalesce(p_variants,'{}'),coalesce(p_media,'{}')) then 'pending' else l.status end
    where id = p_id returning id into v;
  end if;
  perform set_config('market.internal', '', true);
  return v;
end $$;

create function public.market_remove_listing(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := wallet.me();
begin
  perform set_config('market.internal', 'on', true);
  update public.market_listings set status = 'removed', updated_at = now() where id = p_id and seller_id = me;
  if not found then raise exception 'Listing not found'; end if;
  perform set_config('market.internal', '', true);
end $$;

-- buying ----------------------------------------------------------------
alter table wallet.transactions drop constraint transactions_type_check;
alter table wallet.transactions add constraint transactions_type_check check (type = any (array['deposit','transfer','withdrawal_hold','withdrawal_release','withdrawal_settle','withdrawal_reversal','deposit_reversal','reversal','market_hold','market_release','market_refund','market_pass']));

create function public.market_buy_seller_pass(p_days integer, p_idempotency_key text, p_pin text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := wallet.me(); cfg public.market_settings; src wallet.wallets; x public.market_seller_passes; chk jsonb; bal bigint; cost bigint; start timestamptz;
begin
  if coalesce(char_length(p_idempotency_key),0) not between 16 and 60 then raise exception 'Bad idempotency key'; end if;
  if p_days is null or p_days not between 1 and 30 then raise exception 'Choose 1 to 30 days'; end if;
  perform wallet.ensure('user', me);
  select * into src from wallet.wallets where user_id = me for no key update;
  select * into x from public.market_seller_passes where user_id = me and idempotency_key = p_idempotency_key;
  if x.id is not null then return jsonb_build_object('ok', true, 'duplicate', true, 'ends_at', x.ends_at, 'simulated', x.simulated); end if;
  select * into cfg from public.market_settings;
  cost := case when cfg.pass_simulation then 0 else p_days * cfg.pass_price_per_day_minor end;
  if not cfg.pass_simulation then
    if src.status <> 'active' then raise exception 'Your wallet is restricted'; end if;
    chk := wallet.check_pin(me, p_pin);
    if chk is not null then return chk; end if;
    select balance into bal from wallet.ledger_accounts where wallet_id = src.id and kind = 'available' for no key update;
    if bal < cost then raise exception 'Insufficient balance'; end if;
    perform wallet.post('market_pass', wallet.new_ref('xtm'), me, 'mkt:pass:'||p_idempotency_key, src.id, null, cost, 0, 'Seller pass, '||p_days||' days', null,
      jsonb_build_array(jsonb_build_object('a', wallet.account(src.id,'available'), 'v', -cost),
                        jsonb_build_object('a', wallet.account(null,'fees'), 'v', cost)));
  end if;
  -- a new pass is added after the running one
  select greatest(coalesce(max(ends_at), now()), now()) into start from public.market_seller_passes where user_id = me;
  insert into public.market_seller_passes(user_id,days,amount_minor,simulated,idempotency_key,starts_at,ends_at)
    values (me,p_days,cost,cfg.pass_simulation,p_idempotency_key,start,start + make_interval(days => p_days)) returning * into x;
  return jsonb_build_object('ok', true, 'ends_at', x.ends_at, 'simulated', x.simulated, 'amount', cost);
end $$;

-- prices, commission and switches, changed by an admin only; pass the fields to change
create function public.market_admin_settings(p_changes jsonb, p_reason text) returns public.market_settings
language plpgsql security definer set search_path = '' as $$
declare r public.market_settings;
begin
  if not coalesce(public.staff_ok(2), false) then raise exception 'Admins only' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason,''))) < 5 then raise exception 'Give a reason of at least 5 characters'; end if;
  if exists (select 1 from jsonb_object_keys(p_changes) k where k not in
    ('checkout_enabled','fee_percent','app_delivery_fee_minor','express_fee_minor','pass_price_per_day_minor','pass_simulation','auto_release_days')) then
    raise exception 'Unknown setting'; end if;
  select * into r from public.market_settings for update;
  r := jsonb_populate_record(r, p_changes);
  update public.market_settings set checkout_enabled = r.checkout_enabled, fee_percent = r.fee_percent,
    app_delivery_fee_minor = r.app_delivery_fee_minor, express_fee_minor = r.express_fee_minor,
    pass_price_per_day_minor = r.pass_price_per_day_minor, pass_simulation = r.pass_simulation, auto_release_days = r.auto_release_days
    where id returning * into r;
  perform private.log_admin('marketplace: settings '||p_changes::text, 'market_settings', p_reason);
  return r;
end $$;
revoke all on function public.market_buy_seller_pass(integer,text,text), public.market_admin_settings(jsonb,text) from public, anon;
grant execute on function public.market_buy_seller_pass(integer,text,text), public.market_admin_settings(jsonb,text) to authenticated;

create function public.market_checkout(p_items jsonb, p_delivery jsonb, p_idempotency_key text, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := wallet.me(); cfg public.market_settings; src wallet.wallets; chk jsonb; bal bigint; need bigint := 0;
  it record; l public.market_listings; s record; o public.market_orders; lines jsonb := '[]';
  meth text := coalesce(p_delivery->>'method','Standard'); rcpt text := btrim(coalesce(p_delivery->>'name',''));
  tel text := btrim(coalesce(p_delivery->>'phone','')); addr text := btrim(coalesce(p_delivery->>'address',''));
  sub bigint; ship bigint; ids jsonb := '[]';
begin
  if coalesce(char_length(p_idempotency_key),0) not between 16 and 60 then raise exception 'Bad idempotency key'; end if;
  perform wallet.ensure('user', me);
  select * into src from wallet.wallets where user_id = me for no key update;  -- one checkout at a time per buyer
  if exists (select 1 from public.market_orders where buyer_id = me and checkout_key = p_idempotency_key) then
    return jsonb_build_object('ok', true, 'duplicate', true, 'orders',
      (select jsonb_agg(id) from public.market_orders where buyer_id = me and checkout_key = p_idempotency_key));
  end if;
  select * into cfg from public.market_settings;
  if not cfg.checkout_enabled then raise exception 'Checkout is not open yet'; end if;
  if src.status <> 'active' then raise exception 'Your wallet is restricted'; end if;
  if meth not in ('Standard','Express','Pickup') then raise exception 'Choose a delivery method'; end if;
  if char_length(rcpt) not between 2 and 80 or char_length(tel) not between 7 and 20 or char_length(addr) not between 5 and 300 then
    raise exception 'Fill in the recipient name, phone number and address'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Your cart is empty'; end if;

  -- listings are locked in id order; prices and stock come from the database, never from the caller
  for it in select (e->>'listing_id')::uuid as id, coalesce(e->'options','{}') as options, sum((e->>'qty')::int)::int as qty, min((e->>'qty')::int) as low
            from jsonb_array_elements(p_items) e group by 1, 2 order by 1 loop
    select * into l from public.market_listings where id = it.id for update;
    if l.id is null or l.status <> 'approved' then raise exception 'A product is no longer available'; end if;
    if l.seller_id = me then raise exception 'You cannot buy your own product'; end if;
    if private.users_blocked(me, l.seller_id) or not exists (select 1 from public.profiles where id = l.seller_id and account_status = 'active')
      or not private.market_can_sell(l.seller_id) then
      raise exception '% is not available', l.title; end if;
    if it.low is null or it.low < 1 or it.qty > 99 then raise exception 'Bad quantity'; end if;
    if it.qty + coalesce((select sum((x->>'qty')::int) from jsonb_array_elements(lines) x where x->>'listing' = l.id::text), 0) > l.stock then
      raise exception 'Not enough stock for %', l.title; end if;
    if (select count(*) from jsonb_object_keys(it.options)) <> (select count(*) from jsonb_object_keys(l.variants))
      or exists (select 1 from jsonb_each(l.variants) v where not coalesce(v.value ? (it.options->>v.key), false)) then
      raise exception 'Choose the options for %', l.title; end if;
    lines := lines || jsonb_build_object('listing', l.id, 'seller', l.seller_id, 'title', l.title, 'price', l.price_minor,
      'fee', case when coalesce((select delivery_by from public.market_shops where owner_id = l.seller_id),'app') = 'own'
                  then l.delivery_fee_minor else cfg.app_delivery_fee_minor end,
      'by', coalesce((select delivery_by from public.market_shops where owner_id = l.seller_id),'app'), 'qty', it.qty, 'options', it.options);
  end loop;

  for s in select (x->>'seller')::uuid as seller, sum((x->>'price')::bigint * (x->>'qty')::int) as sub, max((x->>'fee')::bigint) as fee
           from jsonb_array_elements(lines) x group by 1 loop
    need := need + s.sub + case meth when 'Pickup' then 0 when 'Express' then s.fee + cfg.express_fee_minor else s.fee end;
  end loop;
  chk := wallet.check_pin(me, p_pin);
  if chk is not null then return chk; end if;  -- returned, not raised, so failed attempts are counted
  select balance into bal from wallet.ledger_accounts where wallet_id = src.id and kind = 'available' for no key update;
  if bal < need then raise exception 'Insufficient balance'; end if;

  for s in select (x->>'seller')::uuid as seller, sum((x->>'price')::bigint * (x->>'qty')::int) as sub, max((x->>'fee')::bigint) as fee, max(x->>'by') as courier
           from jsonb_array_elements(lines) x group by 1 order by 1 loop
    sub := s.sub; ship := case meth when 'Pickup' then 0 when 'Express' then s.fee + cfg.express_fee_minor else s.fee end;
    insert into public.market_orders(checkout_key,buyer_id,seller_id,subtotal_minor,delivery_minor,total_minor,fee_minor,method,delivery_by,recipient,phone,address,note)
      values (p_idempotency_key,me,s.seller,sub,ship,sub+ship,sub*cfg.fee_percent/100,meth,s.courier,rcpt,tel,addr,left(coalesce(p_delivery->>'note',''),300))
      returning * into o;
    insert into public.market_order_items(order_id,listing_id,title,price_minor,qty,options)
      select o.id, (x->>'listing')::uuid, x->>'title', (x->>'price')::bigint, (x->>'qty')::int, x->'options'
      from jsonb_array_elements(lines) x where x->>'seller' = s.seller::text;
    insert into public.market_order_events(order_id,status,actor_id) values (o.id,'paid',me);
    perform wallet.post('market_hold', wallet.new_ref('xtm'), me, 'mkt:hold:'||o.id, src.id, src.id, o.total_minor, 0, 'Market order #'||o.number, null,
      jsonb_build_array(jsonb_build_object('a', wallet.account(src.id,'available'), 'v', -o.total_minor),
                        jsonb_build_object('a', wallet.account(src.id,'held'), 'v', o.total_minor)));
    perform private.notify(o.seller_id, me, 'market_new_order', 'market_order', o.id, jsonb_build_object('amount', o.total_minor, 'number', o.number));
    ids := ids || to_jsonb(o.id);
  end loop;

  perform set_config('market.internal', 'on', true);
  update public.market_listings m set stock = m.stock - q.qty from
    (select (x->>'listing')::uuid as id, sum((x->>'qty')::int)::int as qty from jsonb_array_elements(lines) x group by 1) q where m.id = q.id;
  perform set_config('market.internal', '', true);
  delete from public.market_cart c using jsonb_array_elements(lines) x
    where c.user_id = me and c.listing_id = (x->>'listing')::uuid and c.options = x->'options';
  return jsonb_build_object('ok', true, 'orders', ids, 'total', need);
end $$;

-- order lifecycle -------------------------------------------------------
create function private.market_settle(o public.market_orders, p_release boolean, p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b uuid; s uuid; cut bigint;
begin
  select id into b from wallet.wallets where user_id = o.buyer_id;
  if p_release then
    s := wallet.ensure('user', o.seller_id);
    -- Xtrendz keeps the commission, and the delivery price when its own agent delivers
    cut := o.fee_minor + case when o.delivery_by = 'app' then o.delivery_minor else 0 end;
    perform wallet.post('market_release', wallet.new_ref('xtm'), p_actor, 'mkt:close:'||o.id, b, s, o.total_minor, cut, 'Market order #'||o.number, null,
      jsonb_build_array(jsonb_build_object('a', wallet.account(b,'held'), 'v', -o.total_minor),
                        jsonb_build_object('a', wallet.account(s,'available'), 'v', o.total_minor - cut),
                        jsonb_build_object('a', wallet.account(null,'fees'), 'v', cut)));
  else
    perform wallet.post('market_refund', wallet.new_ref('xtm'), p_actor, 'mkt:close:'||o.id, b, b, o.total_minor, 0, 'Refund for order #'||o.number, null,
      jsonb_build_array(jsonb_build_object('a', wallet.account(b,'held'), 'v', -o.total_minor),
                        jsonb_build_object('a', wallet.account(b,'available'), 'v', o.total_minor)));
    perform set_config('market.internal', 'on', true);
    update public.market_listings m set stock = m.stock + q.qty from
      (select listing_id, sum(qty)::int as qty from public.market_order_items where order_id = o.id group by 1) q where m.id = q.listing_id;
    perform set_config('market.internal', '', true);
  end if;
end $$;
revoke all on function private.market_settle(public.market_orders, boolean, uuid) from public, anon, authenticated;

create function public.market_order_action(p_order uuid, p_action text, p_note text default '') returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := wallet.me(); o public.market_orders; nxt text; buyer boolean; seller boolean; days int; staff boolean := false;
  note text := left(btrim(coalesce(p_note,'')), 500);
begin
  select * into o from public.market_orders where id = p_order for update;
  buyer := o.buyer_id = me; seller := o.seller_id = me;
  if o.id is null or not (buyer or seller or public.staff_ok(2)) then raise exception 'Order not found' using errcode = '42501'; end if;
  if o.status in ('completed','cancelled','refunded') then raise exception 'This order is already closed'; end if;
  select auto_release_days into days from public.market_settings;

  if seller and ((p_action = 'processing' and o.status = 'paid') or (p_action = 'dispatched' and o.status in ('paid','processing'))
      or (p_action = 'out_for_delivery' and o.status = 'dispatched') or (p_action = 'delivered' and o.status in ('dispatched','out_for_delivery'))) then
    nxt := p_action;
  elsif (buyer or seller) and p_action = 'cancel' and o.status in ('paid','processing') then nxt := 'cancelled';
  elsif buyer and p_action = 'confirm' and o.status in ('dispatched','out_for_delivery','delivered') then nxt := 'completed';
  elsif seller and p_action = 'claim' and o.status = 'delivered' and o.delivered_at < now() - make_interval(days => days) then nxt := 'completed';
  elsif buyer and p_action = 'dispute' and o.status in ('processing','dispatched','out_for_delivery','delivered') then
    if char_length(note) < 5 then raise exception 'Say what went wrong'; end if;
    nxt := 'disputed';
  elsif o.status = 'disputed' and p_action in ('release','refund') and not (buyer or seller) and public.staff_ok(2) then
    if char_length(note) < 5 then raise exception 'Give a reason of at least 5 characters'; end if;
    staff := true; nxt := case p_action when 'release' then 'completed' else 'refunded' end;
  else raise exception 'That step is not available for this order';
  end if;

  if nxt = 'completed' then perform private.market_settle(o, true, me);
  elsif nxt in ('cancelled','refunded') then perform private.market_settle(o, false, me);
  end if;
  update public.market_orders set status = nxt,
    delivered_at = case when nxt = 'delivered' then now() else delivered_at end,
    closed_at = case when nxt in ('completed','cancelled','refunded') then now() else closed_at end where id = o.id;
  insert into public.market_order_events(order_id,status,actor_id,note) values (o.id,nxt,me,note);
  if staff then perform private.log_admin('marketplace: order '||nxt, o.id::text, note); end if;
  if not buyer then perform private.notify(o.buyer_id, me, 'market_order_'||nxt, 'market_order', o.id, jsonb_build_object('number', o.number)); end if;
  if not seller then perform private.notify(o.seller_id, me, 'market_order_'||nxt, 'market_order', o.id, jsonb_build_object('number', o.number)); end if;
  return nxt;
end $$;

revoke all on function public.market_save_listing(uuid,text,text,bigint,text,integer,bigint,jsonb,text[]),
  public.market_remove_listing(uuid), public.market_checkout(jsonb,jsonb,text,text), public.market_order_action(uuid,text,text) from public, anon;
grant execute on function public.market_save_listing(uuid,text,text,bigint,text,integer,bigint,jsonb,text[]),
  public.market_remove_listing(uuid), public.market_checkout(jsonb,jsonb,text,text), public.market_order_action(uuid,text,text) to authenticated;
