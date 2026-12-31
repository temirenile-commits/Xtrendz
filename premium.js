/* Premium on the app's own pages (My Premium, Xtrend Store, checkout, paywall). Plans are managed in the admin dashboard. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const button=(box,label,run,cls='fol')=>{const b=el('button',cls,label);b.type='button';b.style.margin='6px 6px 0 0';b.style.padding='10px 18px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b);return b};
const card=(box,title)=>{const c=el('div','glass card');if(title)c.append(el('b','',title));box.append(c);return c};
const field=(box,hint,type)=>{const i=el('input');i.type=type;i.placeholder=hint;i.setAttribute('aria-label',hint);i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border-radius:12px';box.append(i);return i};
const failed=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '))};
const FEATURES={no_ads:'No home or live ads',anonymous_posts:'Anonymous posts',go_live:'Going live',private_groups:'Private groups',view_once_xdrop:'View once and XDrop on the feed',advertise:'Advertising'};
const TIERS={user:'Premium',business:'Premium Business',creator:'Creator',news:'News channel',music:'Musician',podcast:'Podcast',movies:'Movie publisher',seller:'Seller'};
let serial=0;
const holder=draw=>{const id='xtpg'+(++serial);setTimeout(async function run(){const box=$(id);if(!box)return;
  if(!XDB.live()){box.textContent='';card(box).append(el('p','','Sign in to see this page.'));return}
  const next=el('div');try{await draw(next,run);box.textContent='';box.append(...next.childNodes)}catch(e){box.textContent='';const c=card(box);c.append(el('p','',e.message||'Could not load'));button(c,'Retry',run)}},30);
  return "<div id='"+id+"'><div class='glass card' style='text-align:center'>Loading...</div></div>"};

let status=null,at=0;
CFG.premium=[];
const plansNow=()=>XDB.rest('premium_plans?select=id,tier,name,price_kobo,days,features&active=is.true&order=price_kobo');
async function sync(){
  at=Date.now();
  const before=JSON.stringify([CFG.premium,ENT.premiumUntil]);
  const [s,plans]=await Promise.all([rpc('premium_status'),plansNow()]);status=s;
  /* only the plan types this account may buy */
  const can=s.eligible||['user'];
  CFG.premium=plans.filter(p=>can.includes(p.tier)).map(p=>({id:p.id,tier:p.tier,name:(p.tier==='user'?'':TIERS[p.tier]+': ')+p.name,days:p.days,price:p.price_kobo/100,kobo:p.price_kobo,features:p.features,on:1}));
  ENT.premiumUntil=s.membership?Date.parse(s.membership.expires_at):s.premium?m_NOW()+365*DAY:0;
  API.saveEnt(ENT);entCheck();
  return before!==JSON.stringify([CFG.premium,ENT.premiumUntil]);
}
const mine=S.MyPremium;
S.MyPremium=a=>mine(a).replace(/<span class='sc'[^>]*>Demo: expire my passes now<\/span>/,'').replace("<div class='mh2'>",()=>plansPart()+"<div class='mh2'>");
const plansPart=()=>holder(async box=>{
  await sync();
  const m=status.membership;
  if(m)card(box).append(el('p','',(TIERS[m.tier]||'Premium')+' until '+new Date(m.expires_at).toLocaleDateString()));
  const h=el('div','mh2');h.append(el('b','',m?'Extend your pass':'Choose a pass'));box.append(h);
  if(!CFG.premium.length)card(box).append(el('p','','No plans are on sale for your account yet.'));
  CFG.premium.forEach(p=>{const c=card(box,p.name+' \u00b7 '+durT(p.days));
    (p.features||Object.keys(FEATURES)).forEach(f=>c.append(el('div','','\u2713 '+(FEATURES[f]||f))));
    button(c,'Buy for '+ngn(p.kobo),()=>openS('StoreCheckout',0,'premium|'+p.id),'btn')});
});
/* checkout for a Premium pass: paid from the wallet with the wallet PIN */
const checkout=S.StoreCheckout;
S.StoreCheckout=a=>{
  if(!String(a).startsWith('premium|'))return checkout(a);
  const id=String(a).split('|')[1],key=crypto.randomUUID();
  return holder(async box=>{
    await sync();
    const p=CFG.premium.find(x=>x.id===id),c=card(box);
    if(!p){c.append(el('p','','This plan is not available to your account.'));button(c,'See plans',()=>openS('XtrendStore'));return}
    c.append(el('h3','','Xtrend \u00b7 '+p.name));
    [['Time',durT(p.days)],['Paid from','Your Xtrend wallet'],['Total',ngn(p.kobo)]].forEach(([k,v])=>{const r=el('div','sum');r.append(el('span','',k),el('b','',v));c.append(r)});
    const pin=field(c,'Your 6-digit wallet PIN','password');pin.inputMode='numeric';pin.maxLength=6;pin.autocomplete='new-password';
    button(c,'Pay '+ngn(p.kobo),async()=>{
      failed(await rpc('premium_buy',{p_plan:p.id,p_idempotency_key:key,p_pin:pin.value}));
      toast('Premium is active');await sync();openS('MyPremium',1);
    },'btn');
  });
};

/* seller pass is offered only after the seller application is approved */
let seller=null,sellerAt=0;
async function sellerState(){
  sellerAt=Date.now();
  const me=AUTH.uid();
  const [roles,apps]=await Promise.all([XDB.rest('user_roles?select=role&user_id=eq.'+me),XDB.rest('role_applications?select=status&kind=eq.seller&user_id=eq.'+me+'&order=created_at.desc&limit=1')]);
  seller=roles.some(r=>r.role==='seller')?'approved':(apps[0]&&apps[0].status)||'none';
}
function gateSeller(){
  const buys=[...document.querySelectorAll('button')].filter(b=>/seller pass\s*\u00b7/i.test(b.textContent));
  if(!buys.length)return;
  if(Date.now()-sellerAt>10000)sellerState().catch(e=>console.warn(e));
  if(!seller||seller==='approved')return;
  buys.forEach(b=>{
    b.style.display='none';
    [...b.parentElement.querySelectorAll('button'),...((b.previousElementSibling&&b.previousElementSibling.querySelectorAll('button'))||[])].forEach(x=>{if(/^1 (day|week|month)$/i.test(x.textContent.trim()))x.style.display='none'});
    if(b.parentElement.querySelector('.xtapply'))return;
    const go=el('button','btn xtapply',seller==='pending'?'Application under review':'Apply to sell');
    go.type='button';go.style.cssText='width:100%;padding:14px';go.onclick=e=>{e.stopPropagation();openS('MyActivity',0,'seller')};
    b.after(go);
  });
}
setInterval(()=>{
  if(!XDB.live())return;
  gateSeller();
  /* the fixed feature list is gone: each plan card shows what it includes */
  if(CUR==='MyPremium')document.querySelectorAll('.mh2').forEach(h=>{if(/included features/i.test(h.textContent)){h.style.display='none';if(h.nextElementSibling)h.nextElementSibling.style.display='none'}});
  if(Date.now()-at>(/^(XtrendStore|Paywall)$/.test(String(CUR))&&!CFG.premium.length?5000:60000))
    sync().then(changed=>{if(changed&&/^(XtrendStore|Paywall|SettingsHome)$/.test(String(CUR)))openS(CUR,1)}).catch(e=>console.warn(e));
  if(status&&status.premium&&(status.features||[]).includes('no_ads'))document.querySelectorAll('#main .card').forEach(c=>{if(c.textContent.includes('Sample ad'))c.style.display='none'});
},500);
})();
