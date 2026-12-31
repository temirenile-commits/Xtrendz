/* Staff controls that used to sit in the main app, plus every price, gathered into three departments:
   Approvals, Badges & Access and Pricing & Fees (payouts stay under Wallet). Loaded after live.js.
   The server checks every call; the tabs shown here only mirror those checks. */
(()=>{
const API='https://ucsjrhltxcpqwcyoptfg.supabase.co';
const rest=(q,m,b)=>xtApi('/rest/v1/'+q,m,b),rpc=(f,a={})=>rest('rpc/'+f,'POST',a);
const naira=k=>'\u20a6'+(Number(k||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const day=v=>new Date(v).toLocaleDateString();
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.sec{margin:4px 0 14px}.sec h3{margin:0 0 2px}.sec p{margin:0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px;align-items:start}.grid .box{margin:0}
.fl{display:block;margin:10px 0}.fl>span{display:block;color:var(--mu);font-size:12px;margin-bottom:3px}.fl input,.fl select{width:100%}
.ck{display:flex;gap:8px;align-items:flex-start;padding:5px 0}.box h3{margin-top:2px}
.item{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;padding:12px 0;border-bottom:1px solid var(--ln)}.item:last-child{border:0}.item>div:first-child{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}.item b{display:block}.item .row{margin:0}
.price{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--ln)}.price:last-child{border:0}
@media(max-width:800px){#app{grid-template-columns:minmax(0,1fr)!important}main,#app>div{min-width:0}}
nav h4{text-transform:uppercase;font-size:11px;letter-spacing:.08em}video{width:100%;max-height:55vh;background:#000;border-radius:8px}`}));

/* ---- navigation: group departments by what they are for ---- */
const ORDER=[['Overview',['dashboard','approvals']],['People',['users','badges','staff']],['Safety & content',['moderation','content','communities','live']],
  ['Media',['music','movies','news','discovery']],['Money',['pricing','wallet','marketplace','advertisements']],['System',['policies','audit-logs','settings']]];
D.approvals=['','Approvals','','Creators & sellers','','',''];
D.badges=['','Badges & Access','','Premium access','','',''];
D.pricing=['','Pricing & Fees','','Price list','','',''];
for(const k of ['approvals','badges','pricing'])T[k]=[];
const all={...D};for(const k in D)delete D[k];
for(const [group,keys] of ORDER)for(const k of keys)if(all[k]){all[k][0]=group;D[k]=all[k];delete all[k]}
Object.assign(D,all);
/* applications are decided in Approvals */
/* only tabs with something behind them are listed */
const TABS={dashboard:'Attention,Admin activity',users:'All,Suspended,Banned,Appeals,Creators,Sellers',
  moderation:'All reports,Posts,Reels,Accounts,Movies,Marketplace,Podcasts,Appeals',content:'Posts,Reels,Stories,Comments,Hashtags',communities:'All,Members',
  music:'Overview,Artists,Tracks,Albums,Playlists,Licences,Royalties',movies:'All,Pending,Approved,Rejected',live:'Active,Ended,History',
  news:'All,Channels,Publisher applications,Categories',discovery:'Hashtags',staff:'Staff','audit-logs':'All'};
for(const k in TABS)D[k][3]=TABS[k];
const walletTabs='Overview,All wallets,User wallets,Group wallets,Transactions,Deposits,Withdrawals,Approvals,Bank accounts,Reconciliation,Audit,Limits,Reported transfers';

function tabsFor(level){
  const s=level===3;
  D.wallet[3]=walletTabs+(s?',Payouts':'');
  D.approvals[3]=['Creators & sellers',s&&'Verification & studio','News channels','Movies'].filter(Boolean).join(',');
  D.badges[3]=(s?['Badges','Premium access','Official team','Verification targets']:['Premium access']).join(',');
  D.pricing[3]=(s?['Price list','Premium plans','Marketplace fees','Creator sales','Engagement rates']:['Price list','Marketplace fees']).join(',');
}

/* ---- small building blocks ---- */
const sec=(t,d)=>`<div class="sec"><h3>${t}</h3><p class="mu">${d}</p></div>`;
const none=t=>`<div class="empty"><p class="mu">${t}</p></div>`;
const field=(id,label,attrs='',value='')=>`<label class="fl"><span>${label}</span><input id="${id}" ${attrs} value="${esc(value??'')}"></label>`;
const pick=(id,label,options,value)=>`<label class="fl"><span>${label}</span><select id="${id}">${options.map(([v,l])=>`<option value="${esc(v)}"${v===value?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
const btn=(label,act,i,cls='')=>`<button class="${cls}" data-c="${act}"${i===undefined?'':` data-i="${i}"`}>${label}</button>`;
const item=(title,info,buttons)=>`<div class="item"><div><b>${esc(title)}</b><span class="mu">${esc(info||'')}</span></div><div class="row">${buttons}</div></div>`;
const queue=(rows,empty)=>rows.length?`<div class="box">${rows.join('')}</div>`:none(empty);
const v=id=>document.getElementById(id).value.trim();
const need=(ok,msg)=>{if(!ok)throw new Error(msg)};
const amount=(id,label)=>{const n=Number(v(id));need(v(id)!==''&&n>=0,'Enter a number for '+label);return n};

const FEATURES={no_ads:'No home or live ads',anonymous_posts:'Anonymous posts',go_live:'Going live',private_groups:'Private groups',view_once_xdrop:'View once and XDrop on the feed',subscriber_content:'Selling subscriber content (verified creators)',advertise:'Advertising (adverts are reviewed and paid separately)'};
const TIERS={user:'Normal users',business:'Verified businesses',creator:'Verified creators',news:'Verified news channels',music:'Verified musicians',podcast:'Verified podcasts',movies:'Verified movie publishers'};
const BADGES=[['official','Xtrendz official'],['news','Verified news channel'],['creator','Verified creator'],['podcast','Verified podcast'],['music','Verified musician'],['movies','Verified movie publisher'],['business','Premium business'],['premium','Premium'],['group','Verified group']];
const MODES=[['off','Off'],['verified','All verified creators'],['premium','Verified creators with a premium plan']];
/* [setting, label, kind]; money is stored in kobo and typed in naira */
const MARKET=[['Sales and delivery',[['fee_percent','Platform fee on each sale (%, 0 to 50)','n'],['app_delivery_fee_minor','App delivery fee (\u20a6)','m'],['express_fee_minor','Express delivery fee (\u20a6)','m'],['auto_release_days','Days before a delivered order pays out','n'],['checkout_enabled','Checkout is open to buyers','b']]],
  ['Seller pass',[['pass_price_per_day_minor','Price per day (\u20a6)','m'],['pass_simulation','Passes are free (test mode)','b']]]];
let data={},turn=0;

/* ---- screens: each returns HTML and keeps what its buttons need in data ---- */
const VIEWS={
approvals:{
  async 'Creators & sellers'(){
    data.rows=(await rpc('admin_list',{p_view:'applications',p_search:$('#q').value.trim()})).filter(a=>a.status==='pending');
    return sec('Creator and seller applications','Approving gives the account that role straight away.')+
      queue(data.rows.map((a,i)=>item('@'+a.username+' wants to be a '+a.type,a.details,btn('Approve','role-yes',i,'pri')+btn('Reject','role-no',i))),'No applications waiting.');
  },
  async 'Verification & studio'(){
    data.rows=(await rpc('studio_overview')).pending;
    return sec('Verification and studio applications','Badge requests and music studio access. A note is sent with your decision.')+
      queue(data.rows.map((a,i)=>item('@'+a.name+' \u00b7 '+a.kind,a.details+' \u00b7 score '+a.score,btn('Approve','ver-yes',i,'pri')+btn('Reject','ver-no',i))),'No applications waiting.');
  },
  async 'News channels'(){
    data.rows=await rest('news_channels?select=id,name,handle,about,status&status=in.(pending,verified,suspended)&order=status.asc,created_at.asc&limit=100');
    return sec('News channels','Pending channels come first. Verified channels can be suspended.')+
      queue(data.rows.map((c,i)=>item(c.name+' \u00b7 '+c.status,'@'+c.handle+' \u00b7 '+(c.about||''),
        c.status==='verified'?btn('Suspend','ch-suspended',i):btn('Verify','ch-verified',i,'pri')+(c.status==='pending'?btn('Reject','ch-rejected',i):''))),'No channels to review.');
  },
  async 'Movies'(){
    data.rows=await rest('movies?select=id,title,genre,synopsis,status,video_path&status=in.(pending,approved)&order=status.desc,created_at.asc&limit=100');
    return sec('Movies','Watch a movie before you approve it. Live movies can be taken down.')+
      queue(data.rows.map((m,i)=>item(m.title+' \u00b7 '+(m.status==='approved'?'live':m.status),m.genre+' \u00b7 '+(m.synopsis||''),
        btn('Watch','mv-watch',i)+(m.status==='pending'?btn('Approve','mv-approved',i,'pri')+btn('Reject','mv-rejected',i):btn('Take down','mv-removed',i)))),'No movies to review.');
  }
},
badges:{
  async 'Badges'(){
    const list=await rpc('badge_list'),label=Object.fromEntries(BADGES);
    return sec('Badges','The badge appears beside the display name across the app.')+
      `<div class="grid"><div class="box"><h3>Give or remove a badge</h3>${pick('bdK','Badge',BADGES)}${field('bdN','Username (or group name for a group badge)','autocomplete="off"')}<div class="row">${btn('Give badge','badge-on',undefined,'pri')+btn('Remove badge','badge-off')}</div></div>
      <div class="box"><h3>Badges showing now</h3>${list.map(r=>item(r.display_name,(r.username?'@'+r.username+' \u00b7 ':'')+(label[r.badge]||r.badge),'')).join('')||'<p class="mu">None yet.</p>'}</div></div>`;
  },
  async 'Premium access'(){
    return sec('Premium access','Give an account Premium without payment, or end it.')+
      `<div class="grid"><div class="box">${field('prN','Username','autocomplete="off"')}${field('prD','Number of days','type="number" min="1" max="3660"','30')}<div class="row">${btn('Give Premium','prem-on',undefined,'pri')+btn('Remove Premium','prem-off')}</div></div></div>`;
  },
  async 'Official team'(){
    return sec('Official Xtrendz team','Team members carry the official badge, help run Xtrendz Official and answer support chats.')+
      `<div class="grid"><div class="box">${field('ofN','Username','autocomplete="off"')}<div class="row">${btn('Add to team','off-on',undefined,'pri')+btn('Remove from team','off-off')}</div></div></div>`;
  },
  async 'Verification targets'(){
    data.rows=(await rpc('verification_progress')).rules;
    return sec('Verification targets','The engagement score an account needs for each badge.')+
      `<div class="grid">${data.rows.map((r,i)=>`<div class="box"><h3>${esc(r.badge)}</h3>${field('vt'+i,'Target score (empty for none)','type="number" min="1"',r.threshold)}<label class="ck"><input type="checkbox" id="va${i}" ${r.auto?'checked':''}> Verify automatically at the target</label>${btn('Save','target',i)}</div>`).join('')}</div>`;
  }
},
pricing:{
  async 'Price list'(){
    const s=xtMe()===3;
    const [[m],plans,creator,earn]=await Promise.all([rest('market_settings?select=*'),rest('premium_plans?select=*&active=is.true&order=price_kobo'),rpc('creator_overview'),s?rpc('earn_admin',{p_action:'list'}):null]);
    const rows=a=>a.map(([k,x])=>`<div class="price"><span>${esc(k)}</span><b>${esc(x)}</b></div>`).join('')||'<p class="mu">Nothing set.</p>';
    const card=(t,a)=>`<div class="box"><h3>${t}</h3>${rows(a)}</div>`;
    return sec('Price list','Every live price and rate in one place. Change them in the other tabs.')+'<div class="grid">'+
      card('Premium plans',plans.map(p=>[p.name+' ('+p.days+' days)',naira(p.price_kobo)]))+
      card('Marketplace',[['Fee on each sale',m.fee_percent+'%'],['App delivery',naira(m.app_delivery_fee_minor)],['Express delivery',naira(m.express_fee_minor)],['Seller pass, per day',naira(m.pass_price_per_day_minor)+(m.pass_simulation?' (free: test mode)':'')]])+
      card('Creator sales',[['Platform commission',creator.fee==null?'Not set':creator.fee+'%']])+
      (earn?card('Paid to publishers per engagement unit',(earn.config||[]).map(c=>[c.category,c.price_kobo>0?naira(c.price_kobo):c.publisher_percent+'% of revenue'])):'')+'</div>';
  },
  async 'Premium plans'(){
    const [plans,status]=await Promise.all([rest('premium_plans?select=*&active=is.true&order=price_kobo'),rpc('premium_status')]);
    data.rows=plans;data.enforce=status.enforce;
    return sec('Premium plans','What people can buy, and what each plan unlocks.')+
      queue(plans.map((p,i)=>item(p.name+' \u00b7 '+naira(p.price_kobo),(TIERS[p.tier]||p.tier)+' \u00b7 '+p.days+' days \u00b7 '+((p.features||[]).map(f=>FEATURES[f]||f).join(', ')||'All features'),btn('Stop selling','plan-remove',i))),'No plans yet.')+
      `<div class="grid"><div class="box"><h3>New plan</h3>${pick('pmT','Who can buy it',Object.entries(TIERS))}${field('pmN','Plan name','maxlength="40"')}${field('pmP','Price (\u20a6)','type="number" min="1"')}${field('pmD','Days','type="number" min="1"','30')}
      <p class="mu">Features it unlocks</p>${Object.entries(FEATURES).map(([k,l])=>`<label class="ck"><input type="checkbox" class="pmF" value="${k}"> ${l}</label>`).join('')}<div class="row">${btn('Create plan','plan-add',undefined,'pri')}</div></div>
      <div class="box"><h3>Premium rules</h3><p>${status.enforce?'<b>ON.</b> Free users are limited.':'<b>OFF.</b> Everyone can use the premium features.'}</p>${btn('Turn rules '+(status.enforce?'off':'on'),'plan-enforce')}</div></div>`;
  },
  async 'Marketplace fees'(){
    const [m]=await rest('market_settings?select=*');data.cfg=m;
    return sec('Marketplace fees','Sale fees, delivery charges and the seller pass. Changes are recorded in the audit log.')+
      '<div class="grid">'+MARKET.map(([t,list])=>`<div class="box"><h3>${t}</h3>${list.map(([k,l,type])=>type==='b'?`<label class="ck"><input type="checkbox" id="mk_${k}" ${m[k]?'checked':''}> ${l}</label>`:field('mk_'+k,l,`type="number" min="0" step="${type==='m'?'0.01':'1'}"`,type==='m'?m[k]/100:m[k])).join('')}</div>`).join('')+
      `</div><div class="row">${btn('Save marketplace prices','market',undefined,'pri')}</div>`;
  },
  async 'Creator sales'(){
    const [c,mode]=await Promise.all([rpc('creator_overview'),rpc('admin_subscriber_mode',{p_mode:null})]);
    return sec('Creator sales','The commission on paid creator content, and who may sell subscriptions.')+
      `<div class="grid"><div class="box"><h3>Platform commission</h3>${field('crF','Percent (0 to 90)','type="number" min="0" max="90"',c.fee)}${btn('Save commission','commission',undefined,'pri')}</div>
      <div class="box"><h3>Subscriber content</h3>${pick('crM','Who can sell it',MODES,mode)}${btn('Save','sub-mode')}</div></div>`;
  },
  async 'Engagement rates'(){
    const d=await rpc('earn_admin',{p_action:'list'});data.config=d.config||[];data.weights=d.weights||[];
    return sec('Engagement rates','What publishers earn, and how much each kind of engagement counts.')+
      '<div class="grid">'+data.config.map((c,i)=>`<div class="box"><h3>${esc(c.category)}</h3>${field('ep'+i,'Price per unit (\u20a6). 0 uses the revenue share','type="number" min="0" step="0.01"',(c.price_kobo||0)/100)}${field('es'+i,'Publisher share of revenue (%)','type="number" min="0" max="100"',c.publisher_percent)}${field('em'+i,'Minimum different people','type="number" min="0"',c.min_unique)}${field('ec'+i,'Most points one person can give','type="number" min="0"',c.viewer_cap)}${btn('Save','rate',i)}</div>`).join('')+
      `<div class="box"><h3>Points per action</h3><p class="mu">0 turns an action off.</p>${data.weights.map((w,i)=>field('ew'+i,w.action,'type="number" min="0"',w.enabled?w.points:0)).join('')}${btn('Save points','weights')}</div></div>`;
  }
},
wallet:{
  async 'Payouts'(){
    const [d,live]=await Promise.all([rpc('earn_admin',{p_action:'list'}),rpc('earn_live')]);
    data.periods=d.periods||[];
    const bars=(t,rows)=>{const max=Math.max(1,...rows.map(r=>r[1]));return `<div class="box"><h3>${t}</h3>${rows.map(([k,x])=>`<div class="price"><span>${esc(k)}</span><b>${naira(x)}</b></div><div style="height:6px;border-radius:3px;background:var(--ac);width:${Math.max(1,x/max*100)}%"></div>`).join('')||'<p class="mu">Nothing yet.</p>'}</div>`};
    const done=data.periods.filter(p=>p.pool_kobo!=null),name=p=>p.category+' '+p.starts;
    return sec('Publisher payouts','Record the ad money received, calculate the 14-day period, then approve and pay.')+
      '<div class="grid">'+bars('Estimated payouts, last 14 days',live.map(r=>[r.category,r.estimate]))+bars('Paid to creators by period',done.map(p=>[name(p),p.pool_kobo]))+bars('Kept by the platform',done.map(p=>[name(p),Math.max(0,p.revenue_kobo-p.pool_kobo)]))+
      `<div class="box"><h3>Record ad revenue</h3>${pick('rvC','Category',['creator','news','podcast','music','movies'].map(x=>[x,x]))}${field('rvS','First day of the 14 days','type="date"')}${field('rvR','Net revenue actually received (\u20a6)','type="number" min="0" step="0.01"')}${field('rvN','Where this figure comes from')}${btn('Record','revenue',undefined,'pri')}</div></div><h3>Settlement periods</h3>`+
      (data.periods.map((p,i)=>`<div class="box">${item(name(p)+' to '+p.ends+' \u00b7 '+p.status,'Revenue '+naira(p.revenue_kobo)+(p.pool_kobo!=null?' \u00b7 payouts '+naira(p.pool_kobo):''),(p.status!=='paid'?btn('Calculate','calc',i):'')+(p.status==='draft'?btn('Approve and pay','pay',i,'pri'):''))}${(p.lines||[]).map(l=>`<div class="price"><span>@${esc(l.name)} \u00b7 ${l.points} points</span><b>${l.held?'held: '+esc(l.held):naira(l.amount_kobo)}</b></div>`).join('')}</div>`).join('')||none('No periods yet.'));
  }
}};

/* ---- actions. Returning false means nothing was changed. ---- */
const sure=m=>confirm(m);
const user=id=>{const n=v(id);need(n,'Enter a username');return n};
const ACT={
  'role-yes':i=>decideRole(i,true),'role-no':i=>decideRole(i,false),
  'ver-yes':i=>decideVer(i,true),'ver-no':i=>decideVer(i,false),
  'ch-verified':i=>channel(i,'verified','Verify'),'ch-rejected':i=>channel(i,'rejected','Reject'),'ch-suspended':i=>channel(i,'suspended','Suspend'),
  'mv-approved':i=>movie(i,'approved','Approve'),'mv-rejected':i=>movie(i,'rejected','Reject'),'mv-removed':i=>movie(i,'removed','Take down'),
  'mv-watch':async i=>{
    const m=data.rows[i];let url;
    if(m.video_path.includes('/b2-'))url=(await xtApi('/functions/v1/movie-storage','POST',{action:'play',id:m.id})).url;
    else url=API+'/storage/v1'+(await xtApi('/storage/v1/object/sign/movie-media/'+encodeURI(m.video_path),'POST',{expiresIn:3600})).signedURL;
    modal(`<h2>${esc(m.title)}</h2><video controls playsinline controlslist="nodownload" src="${esc(url)}"></video>`);return false;
  },
  'badge-on':()=>badge(true),'badge-off':()=>badge(false),
  'prem-on':async()=>{const n=user('prN'),days=Number(v('prD'));need(Number.isInteger(days)&&days>0&&days<=3660,'Days must be between 1 and 3660');if(!sure('Give '+n+' Premium for '+days+' days?'))return false;await rpc('admin_set_premium',{p_username:n,p_days:days})},
  'prem-off':async()=>{const n=user('prN');if(!sure('Remove Premium from '+n+'?'))return false;await rpc('admin_set_premium',{p_username:n,p_days:0})},
  'off-on':()=>team(true),'off-off':()=>team(false),
  target:async i=>{const r=data.rows[i],raw=v('vt'+i),n=raw?Number(raw):null;need(n===null||(Number.isInteger(n)&&n>0),'Enter a whole number');await rpc('verification_set',{p_badge:r.badge,p_threshold:n,p_auto:document.getElementById('va'+i).checked})},
  'plan-add':async()=>{
    const features=[...document.querySelectorAll('.pmF:checked')].map(x=>x.value),price=Math.round(+v('pmP')*100),days=+v('pmD');
    need(v('pmN')&&price>0&&days>0&&features.length,'Add a name, price, days and at least one feature');
    await rpc('premium_admin',{p_action:'add',p:{tier:v('pmT'),name:v('pmN'),price_kobo:price,days,features}});
  },
  'plan-remove':async i=>{if(!sure('Stop selling '+data.rows[i].name+'?'))return false;await rpc('premium_admin',{p_action:'remove',p:{id:data.rows[i].id}})},
  'plan-enforce':async()=>{if(!sure('Change the premium rules for everyone?'))return false;await rpc('premium_admin',{p_action:'enforce',p:{on:!data.enforce}})},
  market:async()=>{
    const changes={},list=[];
    for(const [,fields] of MARKET)for(const [k,l,t] of fields){
      const x=t==='b'?document.getElementById('mk_'+k).checked:t==='m'?Math.round(amount('mk_'+k,l)*100):amount('mk_'+k,l);
      if(x!==data.cfg[k]){changes[k]=x;list.push(l+': '+(t==='m'?naira(x):x))}
    }
    need(list.length,'Nothing changed.');
    const why=(prompt('Save these changes?\n'+list.join('\n')+'\n\nReason (at least 5 characters):')||'').trim();
    if(!why)return false;need(why.length>=5,'Write a reason of at least 5 characters.');
    await rpc('market_admin_settings',{p_changes:changes,p_reason:why});
  },
  commission:async()=>{const n=amount('crF','the commission');need(n<=90,'Commission must be 0 to 90');if(!sure('Set creator commission to '+n+'%?'))return false;await rpc('creator_save',{p_action:'fee',p:{percent:n}})},
  'sub-mode':async()=>{await rpc('admin_subscriber_mode',{p_mode:v('crM')})},
  rate:async i=>{const c=data.config[i];const p={category:c.category,price_kobo:Math.round(amount('ep'+i,'the price')*100),percent:amount('es'+i,'the share'),min_unique:amount('em'+i,'minimum people'),viewer_cap:amount('ec'+i,'the points limit')};if(!sure('Save the '+c.category+' rates?'))return false;await rpc('earn_admin',{p_action:'config',p})},
  weights:async()=>{
    const changed=data.weights.map((w,i)=>({w,n:amount('ew'+i,w.action)})).filter(x=>x.n!==(x.w.enabled?x.w.points:0));
    need(changed.length,'Nothing changed.');if(!sure('Save the new points?'))return false;
    for(const {w,n} of changed)await rpc('earn_admin',{p_action:'weight',p:{name:w.action,points:n,enabled:n>0}});
  },
  revenue:async()=>{
    const starts=v('rvS'),money=Math.round(amount('rvR','the revenue')*100),note=v('rvN');need(starts&&note,'Add the first day and where the figure comes from');
    if(!sure('Record '+naira(money)+' of '+v('rvC')+' revenue from '+starts+'?'))return false;
    await rpc('earn_admin',{p_action:'revenue',p:{category:v('rvC'),starts,revenue_kobo:money,note}});
  },
  calc:async i=>{await rpc('earn_admin',{p_action:'calculate',p:{id:data.periods[i].id}})},
  pay:async i=>{if(!sure('Pay these amounts into wallets? This cannot be undone here.'))return false;await rpc('earn_admin',{p_action:'pay',p:{id:data.periods[i].id}})}
};
async function decideRole(i,ok){const a=data.rows[i];if(!sure((ok?'Approve ':'Reject ')+'@'+a.username+' as a '+a.type+'?'))return false;await rpc('review_application',{p_id:a.id,p_approve:ok})}
async function decideVer(i,ok){const a=data.rows[i],note=prompt(ok?'Approve @'+a.name+'? Note (optional):':'Why are you rejecting @'+a.name+'?','');if(note===null)return false;await rpc('application_review',{p_id:a.id,p_approve:ok,p_note:note.trim()})}
async function channel(i,status,word){const c=data.rows[i];if(!sure(word+' '+c.name+'?'))return false;await rpc('review_news_channel',{p_id:c.id,p_status:status})}
async function movie(i,status,word){const m=data.rows[i];if(!sure(word+' '+m.title+'?'))return false;await rpc('review_movie',{p_id:m.id,p_status:status})}
async function badge(on){const k=v('bdK'),n=v('bdN');need(n,k==='group'?'Enter the group name':'Enter a username');if(!sure((on?'Give the ':'Remove the ')+k+' badge '+(on?'to ':'from ')+n+'?'))return false;await rpc('admin_set_badge',{p_username:n,p_badge:k,p_on:on})}
async function team(on){const n=user('ofN');if(!sure((on?'Add '+n+' to':'Remove '+n+' from')+' the official team?'))return false;await rpc('official_set',{p_username:n,p_on:on})}

const prev=render;
render=function(){
  if(xtMe())tabsFor(xtMe());
  prev();
  const tabs=$('main .tabs');if(!VIEWS[key]||!tabs||!xtMe()||!can(key))return;
  const view=VIEWS[key][D[key][3].split(',')[tab]];if(!view)return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="ctl"><div class="skel"></div><div class="skel"></div></div>');
  const box=$('#ctl'),t=++turn;data={};
  view().then(h=>{if(t===turn&&box.isConnected)box.innerHTML=h})
    .catch(e=>{if(t===turn&&box.isConnected)box.innerHTML='<div class="empty" role="alert"><h3>This screen did not load</h3><p class="mu">'+esc(e.message)+'</p></div>'});
};
let busy=false;
addEventListener('click',async e=>{
  const b=e.target.closest('[data-c]');if(!b||busy)return;
  e.stopPropagation();busy=true;b.disabled=true;
  try{if(await ACT[b.dataset.c](b.dataset.i===undefined?undefined:+b.dataset.i)!==false){toast('Saved');render()}}
  catch(x){toast(x.message)}
  busy=false;b.disabled=false;
},true);
})();
