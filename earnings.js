/* Earnings: 14-day settlements. Publishers see their lines; the super admin records revenue, reviews and pays. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='6px 6px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b)};
const ask=(q,d)=>{const v=prompt(q,d==null?'':d);if(v===null||!v.trim())throw new Error('Cancelled');return v.trim()};
async function open(){
  const over=el('div'),card=el('div','glass card');
  over.style.cssText='position:fixed;inset:0;z-index:9980;background:#000c;display:flex;align-items:center;justify-content:center;padding:14px';
  card.style.cssText='width:100%;max-width:460px;max-height:92vh;overflow:auto;background:#10131b;color:#fff';
  over.append(card);document.body.append(over);card.textContent='Loading...';
  const draw=async()=>{
    const mine=await rpc('my_earnings'),st=await rpc('premium_status');
    const d=st.super?await rpc('earn_admin',{p_action:'list'}):null;
    const act=async(a,p)=>{await rpc('earn_admin',{p_action:a,p});await draw()};
    card.textContent='';card.append(el('h3','','Earnings (every 14 days)'));
    if(!mine.length)card.append(el('p','','No earnings yet.'));
    mine.forEach(m=>card.append(el('p','',m.category+' from '+m.starts+': '+m.points+' points, '+m.viewers+' people. '+(m.held?'Held: '+m.held:ngn(m.amount)+(m.status==='paid'?' paid':' estimated')))));
    if(d){
      card.append(el('hr'),el('b','','Settings'));
      d.config.forEach(c=>button(card,c.category+': '+c.publisher_percent+'% to publishers',()=>act('config',{category:c.category,percent:Number(ask('Publisher percent',c.publisher_percent)),min_unique:Number(ask('Minimum different people',c.min_unique)),viewer_cap:Number(ask('Most points one person can give a publisher',c.viewer_cap))})));
      d.weights.forEach(w=>button(card,w.action+': '+(w.enabled?w.points:'off'),()=>{const n=Number(ask('Points for '+w.action+' (0 turns it off)',w.points));return act('weight',{name:w.action,points:n,enabled:n>0})}));
      card.append(el('hr'),el('b','','Settlements'));
      button(card,'Record ad revenue',()=>act('revenue',{category:ask('news, podcast, music or movies').toLowerCase(),starts:ask('First day of the 14 days (YYYY-MM-DD)'),revenue_kobo:Math.round(Number(ask('Net ad revenue actually received, in naira'))*100),note:ask('Where this figure comes from')}));
      d.periods.forEach(p=>{
        const box=el('div','glass card');box.append(el('b','',p.category+' '+p.starts+' to '+p.ends+' \u00b7 '+p.status),el('p','','Revenue '+ngn(p.revenue_kobo)+(p.pool_kobo!=null?' \u00b7 pool '+ngn(p.pool_kobo):'')));
        p.lines.forEach(l=>box.append(el('small','','@'+l.name+': '+l.points+' pts, '+(l.held?'held ('+l.held+')':ngn(l.amount_kobo))),el('br')));
        if(p.status!=='paid')button(box,'Calculate',()=>act('calculate',{id:p.id}));
        if(p.status==='draft')button(box,'Approve and pay',async()=>{if(confirm('Pay these amounts into wallets? This cannot be undone here.'))await act('pay',{id:p.id})});
        card.append(box);
      });
    }
    button(card,'Close',()=>over.remove());
  };
  await draw().catch(e=>{card.textContent=e.message||'Could not load';button(card,'Close',()=>over.remove())});
}
const go=el('button','fol','Earnings');
go.style.cssText='position:fixed;left:12px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:690;padding:10px 14px;display:none';
go.onclick=open;document.body.append(go);
setInterval(()=>{go.style.display=XDB.live()&&/^(Settings|MyProfile|XtWallet)$/.test(String(CUR))?'block':'none'},800);
})();
