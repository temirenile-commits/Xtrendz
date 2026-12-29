/* Earnings page: 14-day settlements. Publishers see their lines and chart; the super admin records revenue, reviews and pays. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='6px 6px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b)};
const ask=(q,d)=>{const v=prompt(q,d==null?'':d);if(v===null||!v.trim())throw new Error('Cancelled');return v.trim()};
const chart=(box,title,rows,show)=>{
  if(!rows.length)return;box.append(el('b','',title));
  const max=Math.max(1,...rows.map(r=>r[1]));
  rows.forEach(([label,v])=>{const bar=el('div');bar.style.cssText='height:8px;border-radius:4px;background:#d11f2f;margin:2px 0 8px;width:'+Math.max(1,v/max*100)+'%';box.append(el('div','',label+': '+show(v)),bar)});
};
let timer;
async function open(card,again){
  const draw=async()=>{
    const [mine,st,live]=await Promise.all([rpc('my_earnings'),rpc('premium_status'),rpc('earn_live').catch(()=>[])]);
    const d=st.super?await rpc('earn_admin',{p_action:'list'}):null;
    const act=async(a,p)=>{await rpc('earn_admin',{p_action:a,p});await draw()};
    card.textContent='';card.append(el('h3','','Earnings (every 14 days)'));
    const now=el('div');card.append(now);
    const paint=rows=>{now.textContent='';chart(now,d?'All publishers, last 14 days':'Your last 14 days',rows.map(r=>[r.category+' ('+r.points+' units)',d?r.points:r.estimate]),d?v=>v+' units':ngn);
      if(d&&rows.length)now.append(el('p','','Estimated payouts: '+ngn(rows.reduce((s,r)=>s+r.estimate,0))))};
    paint(live);
    clearInterval(timer);timer=setInterval(()=>{if(!now.isConnected)return clearInterval(timer);if(!document.hidden)rpc('earn_live').then(paint).catch(()=>{})},30000);
    chart(card,'Your earnings by period',mine.map(m=>[m.category+' '+m.starts,m.amount||0]),ngn);
    if(!mine.length)card.append(el('p','','No settled earnings yet.'));
    mine.forEach(m=>card.append(el('p','',m.category+' from '+m.starts+': '+m.points+' points, '+m.viewers+' people. '+(m.held?'Held: '+m.held:ngn(m.amount)+(m.status==='paid'?' paid':' estimated')))));
    if(d){
      card.append(el('hr'),el('b','','Settings'));
      d.config.forEach(c=>button(card,c.category+': '+(c.price_kobo>0?ngn(c.price_kobo)+' per unit':c.publisher_percent+'% of revenue'),()=>act('config',{category:c.category,price_kobo:Math.round(Number(ask('Price per engagement unit in naira (0 uses a revenue percentage)',(c.price_kobo||0)/100))*100),percent:Number(ask('Publisher percent (used when price is 0)',c.publisher_percent)),min_unique:Number(ask('Minimum different people',c.min_unique)),viewer_cap:Number(ask('Most points one person can give a publisher',c.viewer_cap))})));
      d.weights.forEach(w=>button(card,w.action+': '+(w.enabled?w.points:'off'),()=>{const n=Number(ask('Points for '+w.action+' (0 turns it off)',w.points));return act('weight',{name:w.action,points:n,enabled:n>0})}));
      card.append(el('hr'),el('b','','Settlements'));
      button(card,'Record ad revenue',()=>act('revenue',{category:ask('creator, news, podcast, music or movies').toLowerCase(),starts:ask('First day of the 14 days (YYYY-MM-DD)'),revenue_kobo:Math.round(Number(ask('Net ad revenue actually received, in naira'))*100),note:ask('Where this figure comes from')}));
      const done=d.periods.filter(p=>p.pool_kobo!=null);
      chart(card,'Platform revenue kept',done.map(p=>[p.category+' '+p.starts+(p.revenue_kobo<p.pool_kobo?' (loss)':''),Math.max(0,p.revenue_kobo-p.pool_kobo)]),ngn);
      d.periods.forEach(p=>{
        const box=el('div','glass card');box.append(el('b','',p.category+' '+p.starts+' to '+p.ends+' \u00b7 '+p.status),el('p','','Revenue '+ngn(p.revenue_kobo)+(p.pool_kobo!=null?' \u00b7 payouts '+ngn(p.pool_kobo)+' \u00b7 platform '+ngn(p.revenue_kobo-p.pool_kobo):'')));
        p.lines.forEach(l=>box.append(el('small','','@'+l.name+': '+l.points+' pts, '+(l.held?'held ('+l.held+')':ngn(l.amount_kobo))),el('br')));
        if(p.status!=='paid')button(box,'Calculate',()=>act('calculate',{id:p.id}));
        if(p.status==='draft')button(box,'Approve and pay',async()=>{if(confirm('Pay these amounts into wallets? This cannot be undone here.'))await act('pay',{id:p.id})});
        card.append(box);
      });
    }
  };
  await draw().catch(e=>{card.textContent=e.message||'Could not load';button(card,'Retry',again)});
}
/* a normal page, opened from the wallet */
S.Earnings=()=>{setTimeout(async function run(){const box=$('xtearn');if(!box)return;
  if(!XDB.live()){box.textContent='Sign in to see your earnings.';return}
  box.textContent='Loading...';await open(box,run)},30);return "<div id='xtearn' class='glass card'>Loading...</div>"};
})();
