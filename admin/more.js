/* Advertisements, Settings and new approval requests. Loaded last. */
(()=>{
const rpc=(f,a={})=>xtApi('/rest/v1/rpc/'+f,'POST',a),auth=(q,m,b)=>xtApi('/auth/v1/'+q,m,b);
const naira=k=>'\u20a6'+(Number(k||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const TIERS={user:'Normal users',business:'Verified businesses',creator:'Verified creators',seller:'Sellers',news:'Verified news channels',music:'Verified musicians',podcast:'Verified podcasts',movies:'Verified movie publishers'};
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
html body.light{--bg:#f5f5f7!important;--pn:#fff!important;--ln:#dcdce2!important;--tx:#18181b!important;--mu:#62626b!important;--wn:#8a5300!important}html body.light{background:#f5f5f7;color:#18181b}
main a{color:var(--ac)}.item>div:first-child .mu{display:block}.fl textarea{width:100%;min-height:80px}.adpic{width:64px;height:64px;border-radius:8px;object-fit:cover}.qr{width:200px;height:200px;background:#fff;padding:8px;border-radius:8px}`}));
const theme=t=>document.body.classList.toggle('light',t==='light');
theme(store('xtadm_theme'));
addEventListener('click',e=>{if(e.target.id==='theme')setTimeout(()=>store('xtadm_theme',document.body.classList.contains('light')?'light':'dark'))});

D.advertisements[3]='Review queue';
D.settings[3]='Profile,Appearance,Security,Sessions,Preferences,System';
const sec=(t,d)=>`<div class="sec"><h3>${t}</h3><p class="mu">${d}</p></div>`;
const field=(id,label,attrs='',value='')=>`<label class="fl"><span>${label}</span><input id="${id}" ${attrs} value="${esc(value??'')}"></label>`;
const check=(id,label,on)=>`<label class="ck"><input type="checkbox" id="${id}" ${on?'checked':''}> ${label}</label>`;
const btn=(label,act,id,cls='')=>`<button class="${cls}" data-m="${act}"${id===undefined?'':` data-id="${esc(id)}"`}>${label}</button>`;
const v=id=>document.getElementById(id).value.trim(),on=id=>document.getElementById(id).checked;
const need=(ok,msg)=>{if(!ok)throw new Error(msg)};
const shrink=file=>new Promise((ok,no)=>{
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,480/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',.75))};
  im.onerror=()=>no(new Error('That picture could not be read'));im.src=url;
});
const list=()=>rpc('ad_admin',{p_action:'list'});
const adRow=a=>`<div class="item">${/^data:image\//.test(a.image||'')?`<img class="adpic" alt="" src="${esc(a.image)}">`:''}<div><b>${esc(a.title)} \u00b7 ${esc(a.status==='approved'?'awaiting payment':a.status)}</b><span class="mu">${esc(a.owner_id?'@'+a.username+' ('+(TIERS[a.tier]||a.tier)+') \u00b7 '+naira(a.price_kobo):'Xtrendz advert')} \u00b7 ${a.days} days \u00b7 ${a.views} views \u00b7 ${a.clicks} clicks</span><span class="mu">${esc(a.body)} ${esc(a.url)}</span></div><div class="row">${
  a.status==='pending'?btn('Approve','ad-yes',a.id,'pri')+btn('Reject','ad-no',a.id):''}${a.status==='active'?btn('Pause','ad-pause',a.id):''}${a.status==='paused'?btn('Resume','ad-resume',a.id):''}${['active','paused','approved'].includes(a.status)?btn('End','ad-end',a.id):''}</div></div>`;
const rows=(a,empty)=>a.length?`<div class="box">${a.map(adRow).join('')}</div>`:`<div class="empty"><p class="mu">${empty}</p></div>`;
const filtered=a=>{const q=$('#q').value.trim().toLowerCase();return a.filter(x=>(x.title+' '+(x.username||'')+' '+x.status).toLowerCase().includes(q))};
let me={},rates=[],turn=0;

const VIEWS={
advertisements:{
  async 'Review queue'(){return sec('Adverts waiting for review','Check the text, picture and link. An approved member advert starts once its owner pays.')+rows(filtered((await list()).ads.filter(a=>a.status==='pending')),'Nothing waiting.')},
  async 'All adverts'(){return sec('All adverts','Member and Xtrendz adverts with their results.')+rows(filtered((await list()).ads),'No adverts yet.')},
  async 'Create advert'(){return sec('Run your own advert','Xtrendz adverts start immediately and cost nothing.')+`<div class="grid"><div class="box">${field('adT','Title','maxlength="60"')}${field('adB','Short line','maxlength="90"')}${field('adU','Link','placeholder="https://"')}<label class="fl"><span>Picture (optional)</span><input id="adI" type="file" accept="image/*"></label>${field('adD','Number of days','type="number" min="1" max="365"',30)}${btn('Publish advert','ad-create',undefined,'pri')}</div></div>`},
  async 'Prices & rules'(){rates=(await list()).rates;return sec('Who can advertise, and what it costs','Set a price per day for each account type. Turn Premium off to let that type advertise by paying only. To sell the Premium side, add a plan with advertising under Pricing & Fees, or grant Premium under Badges & Access.')+`<div class="grid">${rates.map(r=>`<div class="box"><h3>${esc(TIERS[r.tier])}</h3>${field('rp-'+r.tier,'Price per day (\u20a6)','type="number" min="0" step="0.01"',r.price_per_day_kobo/100)}${check('re-'+r.tier,'Open for advertising',r.enabled)}${check('rr-'+r.tier,'Premium required first',r.require_premium)}<div class="row">${btn('Save','rate',r.tier)}</div></div>`).join('')}</div>`},
  async 'Ad network'(){const n=(await list()).network;return sec('Google AdSense','Adds a network advert to the home feed. Google must have approved this website before adverts appear.')+`<div class="grid"><div class="box">${field('nwC','Publisher ID','placeholder="ca-pub-0000000000000000"',n.client_id)}${field('nwS','Ad slot ID','inputmode="numeric"',n.slot_id)}${check('nwE','Show network adverts',n.enabled)}<div class="row">${btn('Save','network',undefined,'pri')}</div></div></div>`}
},
settings:{
  async Profile(){me=await auth('user');const [p]=await xtApi('/rest/v1/profiles?select=username,display_name,created_at&id=eq.'+me.id);
    return sec('Your staff profile','The account you are signed in with.')+`<div class="box"><dl class="kv"><dt>Name</dt><dd>${esc(p.display_name||p.username)}</dd><dt>Username</dt><dd>@${esc(p.username)}</dd><dt>Email</dt><dd>${esc(me.email)}</dd><dt>Role</dt><dd>${esc(role)}</dd><dt>Member since</dt><dd>${esc(new Date(p.created_at).toLocaleDateString())}</dd></dl></div>`},
  async Appearance(){const light=document.body.classList.contains('light');return sec('Appearance','Saved on this device.')+`<div class="box">${btn('Dark','theme','dark',light?'':'pri')} ${btn('Light','theme','light',light?'pri':'')}</div>`},
  async Security(){me=await auth('user');const has=(me.factors||[]).some(f=>f.status==='verified');
    return sec('Security','Protect this staff account.')+`<div class="grid"><div class="box"><h3>Two-step sign-in</h3>${has?'<p><b>On.</b> A code from your authenticator app is asked at every sign-in.</p>':'<p>Off. Use an authenticator app such as Google Authenticator.</p>'+btn('Set up','mfa',undefined,'pri')+'<div id="mfa"></div>'}</div>
    <div class="box"><h3>Change password</h3>${field('pw1','New password','type="password" autocomplete="new-password"')}${field('pw2','Repeat it','type="password" autocomplete="new-password"')}${btn('Change password','password')}</div>
    <div class="box"><h3>Staff department limits</h3><p class="mu">Set on the classic dashboard.</p><a href="/admin/classic.html">Open classic dashboard</a></div></div>`},
  async Sessions(){return sec('Sessions','Use these if you signed in on a device you no longer trust.')+`<div class="box">${btn('Sign out other devices','out','others','pri')} ${btn('Sign out everywhere','out','global')}</div>`},
  async Preferences(){const start=store('xtadm_start')||'dashboard';return sec('Preferences','Saved on this device.')+`<div class="box"><label class="fl"><span>Open this department after sign-in</span><select id="stP">${Object.keys(D).filter(can).map(k=>`<option value="${k}"${k===start?' selected':''}>${esc(D[k][1])}</option>`).join('')}</select></label>${btn('Save','start',undefined,'pri')}</div>`},
  async System(){
    const [stats,prem,[m],ads]=await Promise.all([rpc('admin_stats'),rpc('premium_status'),xtApi('/rest/v1/market_settings?select=checkout_enabled,pass_simulation'),xtMe()>1?list():null]);
    const line=(k,x)=>`<div class="price"><span>${k}</span><b>${esc(x)}</b></div>`;
    return sec('System','Live state of the service.')+`<div class="grid"><div class="box"><h3>Services</h3>${line('Database and sign-in','Working')+line('Premium rules',prem.enforce?'On':'Off')+line('Marketplace checkout',m.checkout_enabled?'Open':'Closed')+line('Seller passes',m.pass_simulation?'Free (test mode)':'Paid')+(ads?line('Ad network',ads.network.enabled?'On':'Off'):'')}</div><div class="box"><h3>Numbers</h3>${Object.entries(stats).map(([k,x])=>line(esc(k),x)).join('')}</div></div>`}
}};

const review=(id,approve)=>{const note=prompt(approve?'Note to the advertiser (optional)':'Why is it rejected?','');if(note===null)return false;need(approve||note.trim().length>=5,'Write a reason of at least 5 characters');return rpc('ad_admin',{p_action:'review',p:{id,approve,note:note.trim()}})};
const move=(id,a)=>confirm(a+' this advert?')&&rpc('ad_admin',{p_action:a.toLowerCase(),p:{id}});
const ACT={
  'ad-yes':id=>review(id,true),'ad-no':id=>review(id,false),
  'ad-pause':id=>move(id,'Pause'),'ad-resume':id=>move(id,'Resume'),'ad-end':id=>move(id,'End'),
  'ad-create':async()=>{
    const p={title:v('adT'),body:v('adB'),url:v('adU'),days:Number(v('adD'))},f=document.getElementById('adI').files[0];
    need(p.title.length>=3,'Add a title of at least 3 characters');need(/^https:\/\/\S+$/.test(p.url),'The link must start with https://');need(p.days>=1&&p.days<=365,'Days must be 1 to 365');
    p.image=f?await shrink(f):'';await rpc('ad_admin',{p_action:'create',p});
  },
  rate:async tier=>{const price=Math.round(Number(v('rp-'+tier))*100),enabled=on('re-'+tier);need(price>=0,'Enter a price');need(!enabled||price>0,'Set a price above 0 before opening');await rpc('ad_admin',{p_action:'rate',p:{tier,price_kobo:price,enabled,require_premium:on('rr-'+tier)}})},
  network:async()=>{const p={client_id:v('nwC'),slot_id:v('nwS'),enabled:on('nwE')};need(!p.client_id||/^ca-pub-\d{10,20}$/.test(p.client_id),'The publisher ID looks like ca-pub- followed by numbers');need(!p.slot_id||/^\d{6,20}$/.test(p.slot_id),'The slot ID is numbers only');need(!p.enabled||(p.client_id&&p.slot_id),'Add both IDs first');await rpc('ad_admin',{p_action:'network',p})},
  theme:t=>{theme(t);store('xtadm_theme',t)},
  start:()=>store('xtadm_start',v('stP')),
  password:async()=>{need(v('pw1').length>=8,'Use at least 8 characters');need(v('pw1')===v('pw2'),'The two passwords differ');await auth('user','PUT',{password:v('pw1')})},
  out:async scope=>{if(!confirm(scope==='global'?'Sign out on every device, including this one?':'Sign out all other devices?'))return false;await auth('logout?scope='+scope,'POST');if(scope==='global'){location.reload();return false}},
  mfa:async()=>{
    for(const f of (me.factors||[]).filter(f=>f.status!=='verified'))await auth('factors/'+f.id,'DELETE');
    const f=await auth('factors','POST',{factor_type:'totp',friendly_name:'Admin '+Date.now()});
    const qr=f.totp.qr_code.startsWith('data:')?f.totp.qr_code:'data:image/svg+xml;utf8,'+encodeURIComponent(f.totp.qr_code);
    document.getElementById('mfa').innerHTML=`<p>1. Scan this with your authenticator app, or type the key.</p><img class="qr" alt="QR code" src="${esc(qr)}"><p style="overflow-wrap:anywhere">${esc(f.totp.secret)}</p>${field('mfaC','2. Enter the 6-digit code','inputmode="numeric" maxlength="6"')}${btn('Turn on','mfa-verify',f.id,'pri')}`;
    return false;
  },
  'mfa-verify':async id=>{const c=await auth('factors/'+id+'/challenge','POST',{});await auth('factors/'+id+'/verify','POST',{challenge_id:c.id,code:v('mfaC')});alert('Two-step sign-in is on. Sign in again to continue.');location.reload();return false},
  request:async()=>{const details=v('arD');need(details.length>=5,'Describe the request in at least 5 characters');const u=await auth('user');await xtApi('/rest/v1/approval_requests','POST',{kind:v('arK'),details,requested_by:u.id})}
};

let started=false;
const prev=render;
render=function(){
  if(xtMe()){
    D.advertisements[3]=['Review queue','All adverts','Create advert',...(xtMe()===3?['Prices & rules','Ad network']:[])].join(',');
    if(!started){started=true;const s=store('xtadm_start');if(s&&D[s]&&!location.hash){history.replaceState(null,'','#'+s);return route()}}
  }
  prev();
  const tabs=$('main .tabs');if(!tabs||!xtMe()||!can(key))return;
  const name=D[key][3].split(',')[tab];
  if(key==='wallet'&&name==='Approvals'&&xtMe()>1)return tabs.insertAdjacentHTML('afterend',`<div class="box"><h3>New approval request</h3><label class="fl"><span>Type</span><select id="arK">${[['refund','Refund'],['withdrawal','Withdrawal'],['wallet_adjustment','Wallet adjustment'],['wallet_freeze','Wallet freeze'],['other','Other']].map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select></label><label class="fl"><span>What should happen, and why</span><textarea id="arD"></textarea></label>${btn('Send request','request',undefined,'pri')}<p class="mu">A second staff member decides it below. Deciding records the answer; the money action is still done in its own screen.</p></div>`);
  const view=VIEWS[key]&&VIEWS[key][name];if(!view)return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="more"><div class="skel"></div></div>');
  const box=$('#more'),t=++turn;
  view().then(h=>{if(t===turn&&box.isConnected)box.innerHTML=h})
    .catch(e=>{if(t===turn&&box.isConnected)box.innerHTML='<div class="empty" role="alert"><h3>This screen did not load</h3><p class="mu">'+esc(e.message)+'</p></div>'});
};
let busy=false;
addEventListener('click',async e=>{
  const b=e.target.closest('[data-m]');if(!b||busy)return;
  e.stopPropagation();busy=true;b.disabled=true;
  try{if(await ACT[b.dataset.m](b.dataset.id)!==false){toast('Done');render()}}
  catch(x){toast(x.message)}
  busy=false;b.disabled=false;
},true);
})();
