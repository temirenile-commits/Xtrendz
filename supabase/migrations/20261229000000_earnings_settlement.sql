-- 14-day earnings settlement. NOT APPLIED. Tested on the project inside a rolled-back transaction.
create table public.earn_config(category text primary key check(category in ('news','podcast','music','movies')), publisher_percent numeric(5,2) not null default 60 check(publisher_percent between 0 and 100), min_unique int not null default 20 check(min_unique>=1), viewer_cap int not null default 30 check(viewer_cap>=1), enabled boolean not null default true);
insert into public.earn_config(category) values('news'),('podcast'),('music'),('movies');
create table public.earn_weights(action text primary key, points int not null check(points between 0 and 100), enabled boolean not null default true);
insert into public.earn_weights(action,points) values('view',1),('like',2),('comment',3),('save',3),('share',5),('completion',5);
create table public.earn_periods(id uuid primary key default gen_random_uuid(), category text not null references public.earn_config, starts date not null, ends date generated always as (starts+14) stored, revenue_kobo bigint not null check(revenue_kobo>=0), source_note text not null, pool_kobo bigint, total_points bigint, status text not null default 'open' check(status in ('open','draft','paid')), created_at timestamptz not null default now(), paid_at timestamptz, unique(category,starts));
create table public.earn_lines(period_id uuid references public.earn_periods on delete cascade, publisher uuid references public.profiles(id), points bigint not null, unique_viewers int not null, detail jsonb not null, amount_kobo bigint not null default 0, held text, transaction_id uuid references wallet.transactions(id), primary key(period_id,publisher));
alter table public.earn_config enable row level security; alter table public.earn_weights enable row level security; alter table public.earn_periods enable row level security; alter table public.earn_lines enable row level security;
revoke all on public.earn_config,public.earn_weights,public.earn_periods,public.earn_lines from anon,authenticated;

/* one row per real action. Only licensed or rights-declared catalogue counts; Spotify is never included. */
create function private.earn_events(cat text, a timestamptz, b timestamptz) returns table(publisher uuid, viewer uuid, content uuid, action text) language sql stable security definer set search_path='' as $$
 with p as (select n.post_id id, c.owner_id o from public.news_items n join public.news_channels c on c.id=n.channel_id and c.status='verified' join public.posts x on x.id=n.post_id and x.status::text='published' where cat='news')
 select p.o,e.viewer_id,p.id,'view' from p join public.engagement_events e on e.content_type='post' and e.content_id=p.id and e.seconds>=5 and e.first_at>=a and e.first_at<b
 union select p.o,l.user_id,p.id,'like' from p join public.post_likes l on l.post_id=p.id and l.created_at>=a and l.created_at<b
 union select p.o,m.author_id,p.id,'comment' from p join public.comments m on m.post_id=p.id and m.status::text='published' and char_length(btrim(m.body))>=10 and m.created_at>=a and m.created_at<b
 union select p.o,s.user_id,p.id,'save' from p join public.saved_posts s on s.post_id=p.id and s.created_at>=a and s.created_at<b
 union select p.o,s.user_id,p.id,'share' from p join public.post_shares s on s.post_id=p.id and s.created_at>=a and s.created_at<b
 union select sh.owner_id,g.user_id,ep.id,v.action from public.podcast_episodes ep join public.podcast_shows sh on sh.id=ep.show_id and sh.status='published' join public.podcast_listening_progress g on g.episode_id=ep.id and g.updated_at>=a and g.updated_at<b
   cross join (values('view'),('completion')) v(action) where cat='podcast' and ep.rights_declared and ep.status='published' and g.position_seconds>=60 and (v.action='view' or g.completed)
 union select sh.owner_id,s.user_id,ep.id,'save' from public.podcast_episodes ep join public.podcast_shows sh on sh.id=ep.show_id and sh.status='published' join public.podcast_episode_saves s on s.episode_id=ep.id and s.created_at>=a and s.created_at<b where cat='podcast' and ep.rights_declared and ep.status='published'
 union select ar.owner_id,s.user_id,t.id,v.action from public.music_stream_events s join public.music_tracks t on t.id=s.track_id and t.status='published' join public.music_artists ar on ar.id=t.artist_id and ar.verified
   cross join (values('view'),('completion')) v(action) where cat='music' and s.counted and s.created_at>=a and s.created_at<b and exists(select 1 from public.music_rights r where r.track_id=t.id) and (v.action='view' or s.ms_played>=t.duration_ms*0.9)
 union select mv.uploader_id,w.user_id,mv.id,'view' from public.movies mv join public.movie_views w on w.movie_id=mv.id and w.viewed_on>=a::date and w.viewed_on<b::date where cat='movies' and mv.rights_confirmed and mv.status='approved'
$$;

create function private.earn_calculate(pid uuid) returns void language plpgsql security definer set search_path='' as $$
declare p public.earn_periods; c public.earn_config; pool bigint; total bigint;
begin
 select * into p from public.earn_periods where id=pid for update;
 if p.id is null or p.status='paid' or p.ends>current_date then raise exception 'This period cannot be calculated yet'; end if;
 select * into c from public.earn_config where category=p.category;
 delete from public.earn_lines where period_id=pid;
 insert into public.earn_lines(period_id,publisher,points,unique_viewers,detail,held)
 with e as (select distinct x.publisher,x.viewer,x.content,x.action from private.earn_events(p.category,p.starts,p.ends) x
    join public.profiles v on v.id=x.viewer and v.account_status='active' and v.created_at<p.ends-1 where x.viewer<>x.publisher),
 pv as (select e.publisher,e.viewer,least(sum(w.points),c.viewer_cap) pts from e join public.earn_weights w on w.action=e.action and w.enabled group by 1,2),
 d as (select publisher,jsonb_object_agg(action,n) j from (select publisher,action,count(*) n from e group by 1,2) z group by 1)
 select pid,pv.publisher,sum(pv.pts),count(*),d.j,case when count(*)<c.min_unique then 'Too few different people' when u.account_status<>'active' then 'Account not active' end
 from pv join d using(publisher) join public.profiles u on u.id=pv.publisher group by pv.publisher,d.j,u.account_status having sum(pv.pts)>0;
 pool:=floor(p.revenue_kobo*c.publisher_percent/100);
 select coalesce(sum(points),0) into total from public.earn_lines where period_id=pid and held is null;
 if total>0 then update public.earn_lines set amount_kobo=floor(pool::numeric*points/total) where period_id=pid and held is null; end if;
 update public.earn_periods set status='draft',pool_kobo=pool,total_points=total where id=pid;
end $$;

alter table wallet.transactions drop constraint transactions_type_check;
alter table wallet.transactions add constraint transactions_type_check check (type in ('deposit','transfer','withdrawal_hold','withdrawal_release','withdrawal_settle','withdrawal_reversal','deposit_reversal','reversal','market_hold','market_release','market_refund','market_pass','gift_hold','gift_claim','gift_refund','premium_buy','creator_sale','earnings'));

create function private.earn_pay(pid uuid) returns void language plpgsql security definer set search_path='' as $$
declare p public.earn_periods; l record; w wallet.wallets; fees uuid; due bigint; tid uuid;
begin
 select * into p from public.earn_periods where id=pid for update;
 if p.status is distinct from 'draft' then raise exception 'Calculate this period first'; end if;
 select id into fees from wallet.ledger_accounts where kind='fees' limit 1;
 select coalesce(sum(amount_kobo),0) into due from public.earn_lines where period_id=pid and held is null;
 if (select balance from wallet.ledger_accounts where id=fees for update)<due then raise exception 'The platform account does not hold enough money for this payout'; end if;
 for l in select * from public.earn_lines where period_id=pid and held is null and amount_kobo>0 order by publisher loop
  select * into w from wallet.wallets where user_id=l.publisher;
  if w.id is null then perform wallet.ensure('user',l.publisher); select * into w from wallet.wallets where user_id=l.publisher; end if;
  if w.status<>'active' then update public.earn_lines set held='Wallet not active' where period_id=pid and publisher=l.publisher; continue; end if;
  tid:=wallet.post('earnings',wallet.new_ref('xte'),l.publisher,'earn:'||pid||':'||l.publisher,null,w.id,l.amount_kobo,0,initcap(p.category)||' earnings '||p.starts,null,
   jsonb_build_array(jsonb_build_object('a',fees,'v',-l.amount_kobo),jsonb_build_object('a',wallet.account(w.id,'available'),'v',l.amount_kobo)));
  update public.earn_lines set transaction_id=tid where period_id=pid and publisher=l.publisher;
 end loop;
 update public.earn_periods set status='paid',paid_at=now() where id=pid;
end $$;
revoke all on function private.earn_events(text,timestamptz,timestamptz),private.earn_calculate(uuid),private.earn_pay(uuid) from public,anon,authenticated;

create function public.earn_admin(p_action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from private.super_admin where user_id=auth.uid()) then raise exception 'Super admin only' using errcode='42501'; end if;
 if p_action='revenue' then
  if exists(select 1 from public.earn_periods where category=p->>'category' and daterange(starts,ends) && daterange((p->>'starts')::date,(p->>'starts')::date+14) and starts<>(p->>'starts')::date) then raise exception 'This overlaps another 14-day period'; end if;
  insert into public.earn_periods(category,starts,revenue_kobo,source_note) values(p->>'category',(p->>'starts')::date,(p->>'revenue_kobo')::bigint,p->>'note')
  on conflict(category,starts) do update set revenue_kobo=excluded.revenue_kobo,source_note=excluded.source_note,status='open' where public.earn_periods.status<>'paid';
 elsif p_action='calculate' then perform private.earn_calculate((p->>'id')::uuid);
 elsif p_action='pay' then perform private.earn_pay((p->>'id')::uuid);
 elsif p_action='config' then update public.earn_config set publisher_percent=(p->>'percent')::numeric,min_unique=(p->>'min_unique')::int,viewer_cap=(p->>'viewer_cap')::int where category=p->>'category';
 elsif p_action='weight' then update public.earn_weights set points=(p->>'points')::int,enabled=(p->>'enabled')::boolean where action=p->>'name';
 elsif p_action<>'list' then raise exception 'Unknown action'; end if;
 if p_action<>'list' then perform private.log_admin('earnings '||p_action,coalesce(p->>'category',p->>'id',p->>'name'),left(p::text,300)); end if;
 return jsonb_build_object('config',(select jsonb_agg(to_jsonb(c)) from public.earn_config c),'weights',(select jsonb_agg(to_jsonb(w)) from public.earn_weights w),
  'periods',(select coalesce(jsonb_agg(to_jsonb(q)||jsonb_build_object('lines',(select coalesce(jsonb_agg(to_jsonb(l)||jsonb_build_object('name',u.username)),'[]') from public.earn_lines l join public.profiles u on u.id=l.publisher where l.period_id=q.id))),'[]') from (select * from public.earn_periods order by starts desc limit 12) q));
end $$;
create function public.my_earnings() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x order by x->>'starts' desc),'[]') from (select jsonb_build_object('category',p.category,'starts',p.starts,'ends',p.ends,'status',p.status,'points',l.points,'viewers',l.unique_viewers,'detail',l.detail,'amount',l.amount_kobo,'held',l.held) x from public.earn_lines l join public.earn_periods p on p.id=l.period_id where l.publisher=auth.uid()) q $$;
revoke all on function public.earn_admin(text,jsonb),public.my_earnings() from public,anon;
grant execute on function public.earn_admin(text,jsonb),public.my_earnings() to authenticated;

/* calculates drafts every day for finished periods; paying stays a super admin decision */
select cron.schedule('xt-earnings','20 1 * * *',$$select private.earn_calculate(id) from public.earn_periods where status='open' and ends<=current_date$$);
