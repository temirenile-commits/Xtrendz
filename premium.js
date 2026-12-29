/* Premium: buy a plan from the wallet; super admin sets plans and switches the privilege rules on. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(k/100);
let status=null,at=0;
const refresh=async()=>{status=await rpc('premium_status');at=Date.now()};
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='6px 6px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b)};
async function open(){
  const over=el('div'),card=el('div','glass card');
  over.style.cssText='position:fixed;inset:0;z-index:9980;background:#000c;display:flex;align-items:center;justify-content:center;padding:16px';
  card.style.cssText='width:100%;max-width:440px;max-height:92vh;overflow:auto;background:#10131b;color:#fff';
  over.append(card);document.body.append(over);card.textContent='Loading...';
  const draw=async()=>{
    await refresh();
    const plans=await XDB.rest('premium_plans?select=id,tier,name,price_kobo,days&active=is.true&order=price_kobo');
    card.textContent='';card.append(el('h3','','Xtrendz Premium'));
    const m=status.membership;
    if(m)card.append(el('p','',(m.tier==='business'?'Premium Business':'Premium')+' until '+new Date(m.expires_at).toLocaleDateString()));
    card.append(el('p','','Premium: no home or live ads, anonymous posts, going live, private groups, and view once and XDrop posts on the feed.'));
    if(!plans.length)card.append(el('p','','No plans are on sale yet.'));
    const pin=el('input');pin.type='password';pin.inputMode='numeric';pin.placeholder='Your 6-digit wallet PIN';pin.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;border-radius:12px';
    if(plans.length)card.append(pin);
    plans.forEach(p=>{
      const key=crypto.randomUUID(),label=(p.tier==='business'?'Business: ':'')+p.name+' \u00b7 '+ngn(p.price_kobo)+' / '+p.days+' days';
      button(card,label,async()=>{
        if(!confirm('Pay '+ngn(p.price_kobo)+' from your wallet?'))return;
        const r=await rpc('premium_buy',{p_plan:p.id,p_idempotency_key:key,p_pin:pin.value});
        if(r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));
        toast('Premium is active');await draw();
      });
      if(status.super)button(card,'Remove '+p.name,async()=>{await rpc('premium_admin',{p_action:'remove',p:{id:p.id}});await draw()});
    });
    if(status.super){
      card.append(el('hr'),el('b','','Super admin'),el('p','',status.enforce?'Premium rules are ON: free users are limited.':'Premium rules are OFF: everyone can still use these features.'));
      button(card,'Add a plan',async()=>{
        const tier=(prompt('Type: user or business','user')||'').trim().toLowerCase();if(!tier)return;
        const name=prompt('Plan name','Monthly');if(!name)return;
        const naira=Number(prompt('Price in naira'));const days=Number(prompt('Number of days','30'));
        if(!(naira>0)||!(days>0))throw new Error('Enter a price and a number of days');
        await rpc('premium_admin',{p_action:'add',p:{tier,name,price_kobo:Math.round(naira*100),days}});await draw();
      });
      button(card,status.enforce?'Turn rules OFF':'Turn rules ON',async()=>{
        if(!status.enforce&&!confirm('Free users will lose anonymous posts, going live and private groups. Continue?'))return;
        await rpc('premium_admin',{p_action:'enforce',p:{on:!status.enforce}});await draw();
      });
    }
    button(card,'Close',()=>over.remove());
  };
  await draw().catch(e=>{card.textContent=e.message||'Could not load';button(card,'Close',()=>over.remove())});
}
const go=el('button','fol','\u2b50 Premium');
go.style.cssText='position:fixed;right:12px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:690;padding:10px 14px;display:none';
go.onclick=open;document.body.append(go);
setInterval(()=>{
  go.style.display=XDB.live()&&/^(XtWallet|Settings|MyProfile)$/.test(String(CUR))?'block':'none';
  if(!XDB.live())return;
  if(Date.now()-at>60000){at=Date.now();refresh().catch(()=>{})}
  /* Premium members see no sample adverts */
  if(status&&status.premium)document.querySelectorAll('#main .card').forEach(c=>{if(c.textContent.includes('Sample ad'))c.style.display='none'});
},1000);
})();
