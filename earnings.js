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
    card.textContent='';card.append(el('h3','','Earnings (every 14 days)'));
    /* the server gives the super admin platform-wide live figures; those belong in /admin */
    if(!st.super){
      const now=el('div');card.append(now);
      const paint=rows=>{now.textContent='';chart(now,'Your last 14 days',rows.map(r=>[r.category+' ('+r.points+' units)',r.estimate]),ngn)};
      paint(live);
      clearInterval(timer);timer=setInterval(()=>{if(!now.isConnected)return clearInterval(timer);if(!document.hidden)rpc('earn_live').then(paint).catch(()=>{})},30000);
    }
    chart(card,'Your earnings by period',mine.map(m=>[m.category+' '+m.starts,m.amount||0]),ngn);
    if(!mine.length)card.append(el('p','','No settled earnings yet.'));
    mine.forEach(m=>card.append(el('p','',m.category+' from '+m.starts+': '+m.points+' points, '+m.viewers+' people. '+(m.held?'Held: '+m.held:ngn(m.amount)+(m.status==='paid'?' paid':' estimated')))));
  };
  await draw().catch(e=>{card.textContent=e.message||'Could not load';button(card,'Retry',again)});
}
/* a normal page, opened from the wallet */
S.Earnings=()=>{setTimeout(async function run(){const box=$('xtearn');if(!box)return;
  if(!XDB.live()){box.textContent='Sign in to see your earnings.';return}
  box.textContent='Loading...';await open(box,run)},30);return "<div id='xtearn' class='glass card'>Loading...</div>"};
})();
