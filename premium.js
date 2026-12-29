/* Premium on the app's own pages (My Premium, Xtrend Store, checkout, paywall). Plans and membership come from the server. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const button=(box,label,run,cls='fol')=>{const b=el('button',cls,label);b.type='button';b.style.margin='6px 6px 0 0';b.style.padding='10px 18px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b);return b};
const card=(box,title)=>{const c=el('div','glass card');if(title)c.append(el('b','',title));box.append(c);return c};
const field=(box,hint,type)=>{const i=el(type==='area'?'textarea':type==='select'?'select':'input');if(type&&type!=='area'&&type!=='select')i.type=type;if(hint){i.placeholder=hint;i.setAttribute('aria-label',hint)}i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border-radius:12px';box.append(i);return i};
const head=(box,text)=>{const d=el('div','mh2');d.append(el('b','',text));box.append(d)};
const failed=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '))};
let serial=0;
const holder=draw=>{const id='xtpg'+(++serial);setTimeout(async function run(){const box=$(id);if(!box)return;
  if(!XDB.live()){box.textContent='';card(box).append(el('p','','Sign in to see this page.'));return}
  const next=el('div');try{await draw(next,run);box.textContent='';box.append(...next.childNodes)}catch(e){box.textContent='';const c=card(box);c.append(el('p','',e.message||'Could not load'));button(c,'Retry',run)}},30);
  return "<div id='"+id+"'><div class='glass card' style='text-align:center'>Loading...</div></div>"};

let status=null,at=0;
CFG.premium=[];
const plansNow=()=>XDB.rest('premium_plans?select=id,tier,name,price_kobo,days&active=is.true&order=price_kobo');
async function sync(){
  at=Date.now();
  const before=JSON.stringify([CFG.premium,ENT.premiumUntil]);
  const [s,plans]=await Promise.all([rpc('premium_status'),plansNow()]);status=s;
  CFG.premium=plans.map(p=>({id:p.id,tier:p.tier,name:(p.tier==='business'?'Business: ':'')+p.name,days:p.days,price:p.price_kobo/100,kobo:p.price_kobo,on:1}));
  ENT.premiumUntil=s.membership?Date.parse(s.membership.expires_at):s.premium?m_NOW()+365*DAY:0;
  API.saveEnt(ENT);entCheck();
  return before!==JSON.stringify([CFG.premium,ENT.premiumUntil]);
}
const mine=S.MyPremium;
/* plans sit right under the status card, above the feature list */
S.MyPremium=a=>mine(a).replace(/<span class='sc'[^>]*>Demo: expire my passes now<\/span>/,'').replace("<div class='mh2'>",()=>plansPart()+"<div class='mh2'>");
const plansPart=()=>holder(async(box,redraw)=>{
  await sync();
  const m=status.membership;
  if(m)card(box).append(el('p','',(m.tier==='business'?'Premium Business':'Premium')+' until '+new Date(m.expires_at).toLocaleDateString()));
  card(box).append(el('p','','Premium: no home or live ads, anonymous posts, going live, private groups, and view once and XDrop posts on the feed.'));
  head(box,m?'Extend your pass':'Choose a pass');
  if(!CFG.premium.length)card(box).append(el('p','','No plans are on sale yet.'));
  CFG.premium.forEach(p=>{const c=card(box,p.name+' \u00b7 '+durT(p.days));c.append(el('br'));button(c,'Buy for '+ngn(p.kobo),()=>openS('StoreCheckout',0,'premium|'+p.id),'btn')});
  if(!status.super)return;
  head(box,'Super admin');
  const c=card(box);c.append(el('p','',status.enforce?'Premium rules are ON: free users are limited.':'Premium rules are OFF: everyone can still use these features.'));
  CFG.premium.forEach(p=>button(c,'Remove '+p.name,async()=>{if(!confirm('Stop selling '+p.name+'?'))return;await rpc('premium_admin',{p_action:'remove',p:{id:p.id}});await redraw()}));
  button(c,'Add a plan',async()=>{
    const tier=(prompt('Type: user or business','user')||'').trim().toLowerCase();if(!tier)return;
    const name=prompt('Plan name','Monthly');if(!name)return;
    const naira=Number(prompt('Price in naira'));const days=Number(prompt('Number of days','30'));
    if(!(naira>0)||!(days>0))throw new Error('Enter a price and a number of days');
    await rpc('premium_admin',{p_action:'add',p:{tier,name,price_kobo:Math.round(naira*100),days}});await redraw();
  });
  button(c,status.enforce?'Turn rules OFF':'Turn rules ON',async()=>{
    if(!status.enforce&&!confirm('Free users will lose anonymous posts, going live and private groups. Continue?'))return;
    await rpc('premium_admin',{p_action:'enforce',p:{on:!status.enforce}});await redraw();
  });
});
/* checkout for a Premium pass: paid from the wallet with the wallet PIN */
const checkout=S.StoreCheckout;
S.StoreCheckout=a=>{
  if(!String(a).startsWith('premium|'))return checkout(a);
  const id=String(a).split('|')[1],key=crypto.randomUUID();
  return holder(async box=>{
    await sync();
    const p=CFG.premium.find(x=>x.id===id),c=card(box);
    if(!p){c.append(el('p','','This plan is no longer offered.'));button(c,'See plans',()=>openS('XtrendStore'));return}
    c.append(el('h3','','Xtrend Premium \u00b7 '+p.name));
    [['Time',durT(p.days)],['Paid from','Your Xtrend wallet'],['Total',ngn(p.kobo)]].forEach(([k,v])=>{const r=el('div','sum');r.append(el('span','',k),el('b','',v));c.append(r)});
    const pin=field(c,'Your 6-digit wallet PIN','password');pin.inputMode='numeric';pin.maxLength=6;pin.autocomplete='new-password';
    button(c,'Pay '+ngn(p.kobo),async()=>{
      failed(await rpc('premium_buy',{p_plan:p.id,p_idempotency_key:key,p_pin:pin.value}));
      toast('Premium is active');await sync();openS('MyPremium',1);
    },'btn');
  });
};
/* the store and the paywall draw from CFG.premium: redraw once if the server has something newer */
setInterval(()=>{
  if(!XDB.live())return;
  if(Date.now()-at>(/^(XtrendStore|Paywall)$/.test(String(CUR))&&!CFG.premium.length?5000:60000))
    sync().then(changed=>{if(changed&&/^(XtrendStore|Paywall|SettingsHome)$/.test(String(CUR)))openS(CUR,1)}).catch(e=>console.warn(e));
  /* Premium members see no sample adverts */
  if(status&&status.premium)document.querySelectorAll('#main .card').forEach(c=>{if(c.textContent.includes('Sample ad'))c.style.display='none'});
},1000);
})();
