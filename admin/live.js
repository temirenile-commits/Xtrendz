/* Feeds the uploaded admin design with live data. The design files are unchanged. */
(()=>{
const API='https://ucsjrhltxcpqwcyoptfg.supabase.co',PUB='sb_publishable_AnPu_lAAuWlZOd2BbVWUzg_P5hSFWuk';
let tok=sessionStorage.xtadm||'',level=0,stats={},turn=0,recs=[],timer;
async function api(path,method='GET',body){
  const r=await fetch(API+path,{method,headers:{apikey:PUB,Authorization:'Bearer '+(tok||PUB),'Content-Type':'application/json',Prefer:'return=representation'},body:body&&JSON.stringify(body)});
  const t=await r.text(),j=t?JSON.parse(t):null;
  if(!r.ok){if(r.status===401&&tok)out();throw new Error(j&&(j.message||j.msg||j.error_description)||'Request failed')}
  return j;
}
const rpc=(f,a={})=>api('/rest/v1/rpc/'+f,'POST',a);
const L=(v,where)=>({v,where}),Tb=t=>({table:t});
const has=r=>x=>String(x.roles||'').includes(r),is=(k,s)=>x=>x[k]===s;
/* department -> tab -> source. Tabs not listed have no backend yet. */
const SRC={
dashboard:{Attention:L('applications',is('status','pending')),'Admin activity':L('audit')},
users:{All:L('users'),Verification:L('applications'),Suspended:L('users',is('status','suspended')),Banned:L('users',is('status','blocked')),Creators:L('users',has('creator')),Sellers:L('users',has('seller')),Appeals:Tb('appeals')},
moderation:{'All reports':L('reports'),Posts:L('reports',is('type','Post')),Reels:L('reports',is('type','Reel')),Accounts:{table:'content_reports',where:x=>x.target_type==='user'},Movies:{table:'content_reports',where:x=>x.target_type==='movie'},Marketplace:Tb('market_reports'),Podcasts:Tb('podcast_reports'),Appeals:Tb('appeals')},
content:{Posts:L('posts'),Reels:L('reels'),Stories:L('stories'),Comments:L('comments'),Hashtags:L('hashtags')},
communities:{All:L('communities'),Members:L('members')},
wallet:{Overview:L('transactions'),'All wallets':L('wallets'),'User wallets':L('wallets',is('type','user')),'Group wallets':L('wallets',is('type','group')),Transactions:L('transactions'),Deposits:L('deposits'),Withdrawals:L('withdrawals'),Approvals:Tb('approval_requests'),'Bank accounts':L('banks'),Reconciliation:L('reconciliation'),Audit:L('wallet_audit'),Limits:L('wallet_settings')},
music:{Overview:L('tracks'),Artists:L('artists'),Tracks:L('tracks'),Albums:L('albums'),Playlists:L('playlists'),Licences:L('licences'),Royalties:L('royalties')},
movies:{All:L('movies'),Pending:L('movies',is('status','pending')),Approved:L('movies',is('status','approved')),Rejected:L('movies',is('status','rejected'))},
live:{Active:L('live',is('status','active')),Ended:L('live',x=>x.status!=='active'),History:L('live')},
news:{All:L('news'),Channels:L('channels'),'Publisher applications':L('channels',is('status','pending')),Categories:L('news_categories')},
discovery:{Hashtags:L('trending_tags')},
marketplace:{Listings:Tb('market_listings')},
advertisements:{Campaigns:Tb('ad_campaigns')},
policies:{Overview:Tb('policies'),Guidelines:Tb('policies')},
staff:{Staff:L('staff')},
'audit-logs':{All:L('audit')}};
const tabName=()=>D[key][3].split(',')[tab];
const show=v=>v===null||v===''?'-':typeof v==='object'?JSON.stringify(v):/^\d{4}-\d\d-\d\dT/.test(v)?new Date(v).toLocaleString():String(v);
const fields=r=>Object.entries(r).filter(([k])=>!/(^id$|_id$|_path$)/.test(k));
const title=r=>show(r.name||r.title||r.headline||r.username||r.author||r.host||r.community||r.owner||r.reference||r.action||r.reason||r.tag||r.kind||'Record');
const state=r=>show(r.status??r.post_status??r.visibility??r.kind??'');
const sub=r=>fields(r).filter(([,v])=>v!==null&&v!=='').slice(1,4).map(([,v])=>show(v).slice(0,80)).join(', ');
/* [label, call(reason), needs reason] */
function actions(r,s){
  const a=[],A=(l,f,p)=>a.push([l,t=>rpc(f,{...p,p_reason:t}),1]),B=(l,f,p)=>a.push([l,()=>rpc(f,p),0]),
    S=(...to)=>to.filter(x=>x!==r.status).forEach(status=>a.push([status,note=>api('/rest/v1/'+s.table+'?id=eq.'+r.id,'PATCH',{status,note}).then(d=>{if(!d.length)throw new Error('Not allowed for your role')}),1]));
  const v=s.v,t=s.table;
  if(v==='users'&&level>1){A(r.verified?'Remove verification':'Verify','admin_set_verified',{p_user:r.id,p_on:!r.verified});
    if(r.status==='active'){A('Suspend','admin_set_user_status',{p_user:r.id,p_status:'suspended'});A('Ban','admin_set_user_status',{p_user:r.id,p_status:'blocked'})}else A('Restore','admin_set_user_status',{p_user:r.id,p_status:'active'});
    A('Revoke sessions','admin_revoke_sessions',{p_user:r.id})}
  if(v==='applications'&&r.status==='pending'){B('Approve','review_application',{p_id:r.id,p_approve:true});B('Reject','review_application',{p_id:r.id,p_approve:false})}
  if(v==='reports'&&r.status==='open'){A('Remove post','admin_resolve_report',{p_report:r.id,p_remove:true});A('Dismiss','admin_resolve_report',{p_report:r.id,p_remove:false})}
  if(v==='posts'||v==='reels')A(r.status==='deleted'?'Restore':'Remove','admin_set_post',{p_post:r.id,p_remove:r.status!=='deleted'});
  if(v==='comments')A(r.status==='published'?'Remove':'Restore','admin_set_comment',{p_comment:r.id,p_remove:r.status==='published'});
  if(v==='live'&&r.status==='active')A('End broadcast','admin_end_live',{p_session:r.id});
  if(v==='communities')A(r.status==='active'?'Archive':'Restore','admin_archive_community',{p_id:r.id,p_archive:r.status==='active'});
  if(v==='movies')['approved','rejected','removed'].filter(x=>x!==r.status).forEach(x=>B({approved:'Approve',rejected:'Reject',removed:'Remove'}[x],'review_movie',{p_id:r.id,p_status:x}));
  if(v==='channels')['verified','rejected','suspended'].filter(x=>x!==r.status).forEach(x=>B({verified:'Verify',rejected:'Reject',suspended:'Suspend'}[x],'review_news_channel',{p_id:r.id,p_status:x}));
  if(v==='staff')B('Revoke','set_staff',{p_email:r.email,p_role:r.role,p_on:false});
  if(t==='content_reports'&&r.status==='open')S('resolved','dismissed');
  if(t==='appeals'&&r.status==='open')S('upheld','rejected');
  if(t==='approval_requests'&&r.status==='pending')S('approved','rejected');
  if(t==='market_listings')S('approved','rejected','removed');
  if(t==='ad_campaigns')S('active','paused','ended');
  if(t==='policies')S('published','retired');
  return a;
}
const line=(r,i)=>`<button class="line" data-rec="${i}"><span><b>${esc(title(r))}</b><span class="mu">${esc(sub(r))}</span></span><span class="tag">${esc(state(r))}</span></button>`;
const card=(r,i,art)=>`<button class="card" data-rec="${i}">${art?`<span class="art">${art}</span>`:''}<b>${esc(title(r))}</b><span class="mu">${esc(sub(r))}</span><span class="tag">${esc(state(r))}</span></button>`;
function layout(list){
  if(asTable&&list.length){const k=fields(list[0]).map(x=>x[0]);return `<div class="wrap"><table><thead><tr>${k.map(c=>`<th>${esc(c.replace(/_/g,' '))}</th>`).join('')}</tr></thead><tbody>${list.map((r,i)=>`<tr data-rec="${i}" tabindex="0">${k.map(c=>`<td>${esc(show(r[c]).slice(0,60))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
  if(!list.length)return '<div class="empty"><h3>Nothing to show</h3><p class="mu">No records yet.</p></div>';
  const art={content:'▦',communities:'◎',music:'♫',movies:'▶',live:'● Live'}[key];
  if(art)return `<div class="cards ${key}">${list.map((r,i)=>card(r,i,art)).join('')}</div>`;
  if(key==='news'||key==='advertisements'){const cols=[...new Set(list.map(state))];return `<div class="board">${cols.map(c=>`<section class="box"><h3>${esc(c)||'Items'}</h3>${list.map((r,i)=>state(r)===c?card(r,i):'').join('')}</section>`).join('')}</div>`}
  if(key==='users')return `<div class="box">${list.map((r,i)=>`<button class="line" data-rec="${i}"><span class="row"><span class="card" style="width:44px;text-align:center">${esc(title(r)[0])}</span><span><b>${esc(title(r))}</b><span class="mu">${esc(sub(r))}</span></span></span><span class="tag">${esc(state(r))}</span></button>`).join('')}</div>`;
  if(key==='audit-logs')return `<div class="time">${list.map(line).join('')}</div>`;
  return `<div class="box">${list.map(line).join('')}</div>`;
}
let asTable=false,page=0,last='';
function chrome(){
  const b=$('#bell');b.textContent='Alerts '+((stats['Open reports']||0)+(stats['Pending approvals']||0));
  document.querySelectorAll('nav a').forEach(a=>a.textContent=a.textContent.replace(/ \(\d+\)$/,''));
}
const prev=render;
render=function(){
  if(!tok||!level){signed=false;prev();return login()}
  signed=true;if(last!==key+tab){last=key+tab;page=0}
  D[key][2]=key==='dashboard'?Object.entries(stats).map(([k,v])=>k.replace(/,/g,'')+' '+v).join(','):'';
  prev();chrome();
  const tabs=$('main .tabs');if(!tabs||!can(key))return;
  const banner=$('main .demo'),s=SRC[key]&&SRC[key][tabName()],t=++turn;
  if(banner)banner.remove();
  while(tabs.nextSibling)tabs.nextSibling.remove();
  if(key==='settings')return tabs.insertAdjacentHTML('afterend',`<div class="box">${tabName()==='Appearance'?'<button id="theme">Change theme</button>':tabName()==='Security'?'<p>Two-step setup and staff department limits are on the <a href="/admin/classic.html">classic dashboard</a>.</p>':'<p class="mu">Not connected yet.</p>'}</div>`);
  if(!s)return tabs.insertAdjacentHTML('afterend','<div class="empty"><h3>Not connected yet</h3><p class="mu">This screen is in the design, but there is no backend for it.</p></div>');
  tabs.insertAdjacentHTML('afterend','<div id="live"><div class="skel"></div><div class="skel"></div></div>');
  const box=$('#live'),q=$('#q').value.trim();
  clearTimeout(timer);timer=setTimeout(async()=>{
    try{
      let got=s.table?await api('/rest/v1/'+s.table+'?select=*&order=created_at.desc&limit=100'):await rpc('admin_list',{p_view:s.v,p_search:q,p_offset:page*25});
      const more=!s.table&&got.length>25;if(!s.table)got=got.slice(0,25);
      recs=got.filter(r=>(!s.where||s.where(r))&&(!s.table||JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))).map(r=>({r,s}));
      let extra='';
      if(key==='dashboard'&&tabName()==='Attention'){
        const series=await Promise.all(['users','posts','reels','comments','communities','views'].map(m=>rpc('admin_series',{p_metric:m})));
        extra='<div class="two">'+['User growth','Posts','Reels','Comments','Community growth','Views'].map((n,i)=>{const v=series[i].map(x=>Number(Object.values(x)[1])),max=Math.max(1,...v);return `<section><h3>${n} <span class="mu">30 days: ${v.reduce((a,c)=>a+c,0)}</span></h3><div class="bars">${v.map(x=>`<i style="height:${x/max*100}%"></i>`).join('')}</div></section>`}).join('')+'</div>';
      }
      if(t!==turn||!box.isConnected)return;
      box.innerHTML=`<div class="row"><button data-tv>${asTable?'Workspace view':'Table view'}</button>${key==='staff'?'<button data-add>Add staff</button>':''}</div>`+layout(recs.map(x=>x.r))+extra+
        (page||more?`<div class="row"><button data-pg="-1" ${page?'':'disabled'}>Previous</button>Page ${page+1}<button data-pg="1" ${more?'':'disabled'}>Next</button></div>`:'');
    }catch(e){if(t===turn&&box.isConnected)box.innerHTML=`<div class="empty" role="alert"><h3>This workspace did not load</h3><p class="mu">${esc(e.message)}</p><button class="pri" data-again>Try again</button></div>`}
  },q?300:0);
};
function panel(i){
  const {r,s}=recs[i];
  modal(`<h2>${esc(title(r))}</h2><dl class="kv">${fields(r).map(([k,v])=>`<dt>${esc(k.replace(/_/g,' '))}</dt><dd>${esc(show(v))}</dd>`).join('')}</dl><div class="row">${actions(r,s).map((a,j)=>`<button data-do="${i},${j}">${esc(a[0])}</button>`).join('')}</div>`);
  $('dialog').className='side';
}
function login(){
  $('nav').innerHTML='';
  $('main').innerHTML='<h1>Sign in to Xtrend Admin</h1><form id="signin" class="box"><p><input name="e" type="email" placeholder="Email" aria-label="Email" required></p><p><input name="p" type="password" placeholder="Password" aria-label="Password" required></p><button class="pri">Sign in</button></form><p><a href="/">Back to app</a></p>';
}
function out(){tok='';level=0;delete sessionStorage.xtadm;$('dialog').close();render()}
async function start(){
  const me=await rpc('my_admin');level=me.super?3:me.admin?2:me.mod?1:0;
  if(!level){out();throw new Error('This account is not staff')}
  role=level===3?'Platform Owner':level===2?'Platform Administrator':'Moderator';
  $('#role').hidden=true;stats=await rpc('admin_stats');render();
}
addEventListener('submit',async e=>{
  e.preventDefault();e.stopImmediatePropagation();const f=e.target;if(f.id!=='signin')return toast('Not connected yet. Nothing was saved.');
  try{
    const s=await api('/auth/v1/token?grant_type=password','POST',{email:f.e.value,password:f.p.value});tok=s.access_token;
    const m=(s.user.factors||[]).find(x=>x.status==='verified');
    if(m){const code=prompt('6-digit two-step code');const c=await api('/auth/v1/factors/'+m.id+'/challenge','POST',{});tok=(await api('/auth/v1/factors/'+m.id+'/verify','POST',{challenge_id:c.id,code:String(code).trim()})).access_token}
    sessionStorage.xtadm=tok;await start();
  }catch(x){tok='';toast(x.message)}
},true);
addEventListener('click',async e=>{
  const a=e.target.closest('nav a,dialog a');
  if(a&&a.hash){e.preventDefault();history.replaceState(null,'',a.hash);$('dialog').close();return route()}
  const b=e.target.closest('button,tr[data-rec]');if(!b)return;const s=b.dataset,stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(b.id==='out'){stop();await api('/auth/v1/logout?scope=local','POST').catch(()=>{});out()}
  else if(b.id==='bell'){stop();modal(`<h3>Alerts</h3><p>Open reports: ${esc(stats['Open reports']||0)}<br>Pending approvals: ${esc(stats['Pending approvals']||0)}</p>`)}
  else if('rec'in s){stop();panel(+s.rec)}
  else if('tv'in s){stop();asTable=!asTable;render()}
  else if('pg'in s){stop();page+=+s.pg;render()}
  else if('again'in s){stop();render()}
  else if('add'in s){stop();const email=prompt('Account email');if(!email)return;const r=prompt('Role: moderator or admin','moderator');if(!r)return;try{await rpc('set_staff',{p_email:email.trim(),p_role:r.trim(),p_on:true});render()}catch(x){toast(x.message)}}
  else if('do'in s){stop();const [i,j]=s.do.split(','),{r,s:src}=recs[i],[name,run,needs]=actions(r,src)[j];let why='';
    if(needs){why=(prompt(name+': write the reason (at least 5 characters)')||'').trim();if(why.length<5)return toast('Write a reason of at least 5 characters.')}else if(!confirm(name+'?'))return;
    try{await run(why);$('dialog').close();toast(name+': done');stats=await rpc('admin_stats');render()}catch(x){$('dialog').close();toast(x.message)}}
},true);
document.querySelector('header').insertAdjacentHTML('afterbegin','<button id="back" onclick="location.href=\'/\'">Back to app</button>');
tok?start().catch(e=>{out();toast(e.message)}):render();
})();
