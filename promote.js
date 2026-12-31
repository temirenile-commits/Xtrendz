/* Advertising for members, sponsored cards, the ad network slot, reporting, suspension appeals and published policies. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const h=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const naira=k=>'\u20a6'+(Number(k||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const TIERS={user:'My personal account',business:'Verified business',creator:'Verified creator',seller:'Seller',news:'Verified news channel',music:'Verified musician',podcast:'Verified podcast',movies:'Verified movie publisher'};
const STATUS={pending:'Waiting for review',approved:'Approved: pay to start',active:'Running',paused:'Paused by Xtrendz',rejected:'Not approved',ended:'Ended'};
const say=e=>toast((e&&e.message)||'Something went wrong');
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`.xpr label{display:block;margin:10px 0 0}.xpr input,.xpr select,.xpr textarea{display:block;width:100%;box-sizing:border-box;padding:10px;margin-top:4px;border-radius:10px;border:1px solid #8884;background:#fff;color:#111}.xpr button{margin:10px 8px 0 0}.xpr pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}.xnet{min-height:100px;overflow:hidden}`}));

/* ---- sponsored cards: market-promos.js asks here first ---- */
let ads=[],network=null,at=0,turn=0,loading=false;
const seen=new Set();
async function load(){
  if(!XDB.live()||loading||Date.now()-at<120000)return;
  loading=true;at=Date.now();
  try{const d=await rpc('ad_feed');ads=d.ads||[];network=d.network}catch(e){console.warn(e)}
  loading=false;
}
window.xtSponsored=()=>{
  if(!ads.length)return null;
  const a=ads[turn++%ads.length];
  if(!seen.has(a.id)){seen.add(a.id);rpc('ad_hit',{p_ad:a.id,p_click:false}).catch(()=>{})}
  return {title:a.title,note:'Sponsored'+(a.body?' \u00b7 '+a.body:''),art:a.image?"url('"+a.image+"') center/cover":'linear-gradient(135deg,#e11d2e,#7c3aed)',
    open:()=>{rpc('ad_hit',{p_ad:a.id,p_click:true}).catch(()=>{});window.open(a.url,'_blank','noopener')}};
};
function placeHome(){
  const feed=$('feedx');
  if(!feed||CUR!=='HomeFeed'||feed.children.length<3)return;
  if(ads.length&&window.xtAd&&!feed.querySelector('.xt-promo')){
    const c=document.createElement('div');c.className='glass card xt-promo';xtAd.fill(c,xtSponsored());
    feed.insertBefore(c,feed.children[2]);
  }
  if(network&&!feed.querySelector('.xnet')){
    const c=document.createElement('div');c.className='glass card xnet';
    const ins=document.createElement('ins');ins.className='adsbygoogle';ins.style.display='block';
    ins.dataset.adClient=network.client_id;ins.dataset.adSlot=network.slot_id;ins.dataset.adFormat='auto';ins.dataset.fullWidthResponsive='true';
    c.append(ins);feed.insertBefore(c,feed.children[Math.min(7,feed.children.length)]||null);
    if(!$('xadsense'))document.head.appendChild(Object.assign(document.createElement('script'),{id:'xadsense',async:true,crossOrigin:'anonymous',src:'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+encodeURIComponent(network.client_id)}));
    (window.adsbygoogle=window.adsbygoogle||[]).push({});
  }
}

/* ---- Advertise page ---- */
const shrink=file=>new Promise((ok,no)=>{
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,480/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',.75))};
  im.onerror=()=>no(new Error('That picture could not be read'));im.src=url;
});
let state=null;
async function draw(){
  const box=$('xpads');if(!box)return;
  state=await rpc('ad_state');
  if(!box.isConnected)return;
  const rates=state.rates,locked=rates.length&&rates.every(r=>r.require_premium)&&!state.advertise;
  const form=!rates.length?"<div class='glass card'>Advertising is not open for your account type yet.</div>"
    :locked?"<div class='glass card'>Advertising needs a Premium plan that includes it.<br><button class='btn' data-xp='premium'>See Premium plans</button></div>"
    :`<div class='glass card xpr'><b>New advert</b><small style='display:block;color:var(--mut)'>Xtrendz reviews it first. You pay from your wallet only after it is approved.</small>
      <label>Advertise as<select id='xpT'>${rates.map(r=>`<option value='${h(r.tier)}'>${h(TIERS[r.tier])} \u00b7 ${naira(r.price)} a day</option>`).join('')}</select></label>
      <label>Title<input id='xpN' maxlength='60'></label><label>Short line<input id='xpB' maxlength='90'></label><label>Link (https://)<input id='xpU' inputmode='url' placeholder='https://'></label>
      <label>Picture (optional)<input id='xpI' type='file' accept='image/*'></label><label>Number of days<input id='xpD' type='number' min='1' max='90' value='7'></label>
      <p id='xpC'></p><button class='btn' data-xp='send'>Send for review</button></div>`;
  box.innerHTML=form+state.ads.map(a=>`<div class='glass card xpr'><b>${h(a.title)}</b><small style='display:block;color:var(--mut)'>${h(STATUS[a.status])} \u00b7 ${a.days} days \u00b7 ${naira(a.price_kobo)}</small>${a.note?`<p>${h(a.note)}</p>`:''}${a.status==='active'||a.status==='ended'?`<p>${a.views} views \u00b7 ${a.clicks} clicks${a.ends_at?' \u00b7 ends '+h(new Date(a.ends_at).toLocaleDateString()):''}</p>`:''}
    ${a.status==='approved'?`<label>Wallet PIN<input type='password' inputmode='numeric' maxlength='6' id='pin${a.id}'></label><button class='btn' data-xp='pay' data-id='${a.id}'>Pay ${naira(a.price_kobo)} and start</button>`:''}${a.status==='pending'||a.status==='approved'?`<button class='fol' data-xp='cancel' data-id='${a.id}'>Withdraw</button>`:''}</div>`).join('');
  const cost=()=>{const r=rates.find(x=>x.tier===$('xpT').value),d=Number($('xpD').value);$('xpC').textContent=r&&d>0?'Total: '+naira(r.price*d):''};
  if($('xpT')){$('xpT').onchange=cost;$('xpD').oninput=cost;cost()}
}
const keys={};
const ERR={pin_not_set:'Set a wallet PIN first',wrong_pin:'Wrong PIN',pin_locked:'PIN locked. Try again later'};
const ACT={
  premium:async()=>openS('XtrendStore'),
  send:async()=>{const f=$('xpI').files[0];
    await rpc('ad_submit',{p:{tier:$('xpT').value,title:$('xpN').value.trim(),body:$('xpB').value.trim(),url:$('xpU').value.trim(),days:Number($('xpD').value),image:f?await shrink(f):''}});
    toast('Sent for review');await draw()},
  pay:async id=>{const a=state.ads.find(x=>x.id===id);if(!confirm('Pay '+naira(a.price_kobo)+' from your wallet?'))return;
    keys[id]=keys[id]||crypto.randomUUID();
    const r=await rpc('ad_pay',{p_ad:id,p_idempotency_key:keys[id],p_pin:$('pin'+id).value});
    if(r.ok===false)throw new Error(ERR[r.error]||r.error);
    toast('Your advert is running');await draw()},
  cancel:async id=>{if(!confirm('Withdraw this advert?'))return;await rpc('ad_cancel',{p_ad:id});await draw()},
};
let busy=false;
document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('[data-xp]');if(!b||busy)return;
  busy=true;try{await ACT[b.dataset.xp](b.dataset.id)}catch(x){say(x)}busy=false;
});
S.XtAds=()=>{setTimeout(()=>{if(!XDB.live()){const b=$('xpads');if(b)b.textContent='Sign in to advertise.';return}draw().catch(say)},30);return "<h3 style='text-align:center'>Advertise</h3><div id='xpads'>Loading...</div>"};

/* ---- published policies ---- */
S.XtPolicies=()=>{setTimeout(async()=>{
  const box=$('xppol');if(!box)return;
  try{const rows=await XDB.rest('policies?select=title,area,body,effective_date&status=eq.published&order=area');
    box.innerHTML=rows.map(p=>`<details class='glass card xpr'><summary><b>${h(p.title)}</b> <small>${h(p.area)}</small></summary><pre>${h(p.body)}</pre></details>`).join('')||"<div class='glass card'>No policies have been published yet.</div>"}
  catch(e){box.textContent='Could not load policies.'}
},30);return "<h3 style='text-align:center'>Policies</h3><div id='xppol'>Loading...</div>"};

/* ---- reports ---- */
window.xtReport=async(type,target)=>{
  const details=(prompt('What is wrong? (at least 5 characters)')||'').trim();if(!details)return;
  if(details.length<5)return toast('Write at least 5 characters');
  try{await XDB.rest('content_reports','POST',{reporter_id:AUTH.uid(),target_type:type,target:String(target).slice(0,300),details:details.slice(0,2000)},'return=minimal');toast('Report sent')}catch(e){say(e)}
};
let movie='';
const open=window.openS;
window.openS=function(k,np,i,...r){if(k==='WatchMovie')movie=String(i);return open.call(this,k,np,i,...r)};
function placeReport(){
  const box=$('xmw'),v=box&&box.querySelector('video');
  if(!v||box.querySelector('.xprep'))return;
  const b=document.createElement('button');b.className='fol xprep';b.textContent='Report this movie';
  const title=(box.querySelector('b')||{}).textContent||'Movie';
  b.onclick=()=>xtReport('movie',title+' ('+movie+')');box.append(b);
}

/* ---- appeal from the sign-in screen: suspended accounts cannot sign in ---- */
function placeAppeal(){
  const pw=$('lp');if(!pw||$('xpappeal'))return;
  const a=document.createElement('button');a.id='xpappeal';a.type='button';a.className='fol';a.textContent='Account suspended? Appeal';a.style.marginTop='10px';
  a.onclick=async()=>{
    const email=($('li').value||'').trim()||(prompt('Email of the suspended account')||'').trim();if(!email)return;
    const text=(prompt('Why should the suspension be lifted? (at least 10 characters)')||'').trim();if(!text)return;
    if(text.length<10)return toast('Write at least 10 characters');
    try{await rpc('appeal_send',{p_email:email,p_message:text});toast('If that account is suspended, your appeal has been sent')}catch(e){say(e)}
  };
  (pw.closest('.fld')||pw).parentElement.append(a);
}

setInterval(()=>{load();placeHome();placeReport();placeAppeal()},1500);
})();
