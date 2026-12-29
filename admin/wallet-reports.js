/* Reported transfers: staff reverse or dismiss. Loaded after live.js, which signs staff in. */
(()=>{
const NAME='Reported transfers';
D.wallet[3]+=','+NAME;
const rpc=(f,a={})=>xtApi('/rest/v1/rpc/'+f,'POST',a);
const naira=v=>'₦'+(Number(v||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const when=v=>new Date(v).toLocaleString();
const status=r=>r.status==='open'?(r.reversible?'can reverse':'money already used'):r.status==='resolved'?'reversed':r.status;
let recs=[],turn=0;
const prev=render;
render=function(){
  prev();const tabs=$('main .tabs');
  if(key!=='wallet'||!xtMe()||!tabs||!can(key)||D[key][3].split(',')[tab]!==NAME)return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="wr">Loading...</div>');
  const box=$('#wr'),t=++turn,q=$('#q').value.trim().toLowerCase();
  (async()=>{try{
    const all=await rpc('wallet_admin_reports');if(t!==turn)return;
    recs=all.filter(r=>JSON.stringify(r).toLowerCase().includes(q));
    box.innerHTML=recs.length?'<div class="box">'+recs.map((r,i)=>`<button class="line" data-wr="open" data-i="${i}"><span><b>${esc(naira(r.amount))}: ${esc(r.sender||'Unknown')} to ${esc(r.recipient||'Unknown')}</b><span class="mu">${esc(r.reason)}</span></span><span class="tag">${esc(status(r))}</span></button>`).join('')+'</div>':'<div class="empty"><h3>Nothing to show</h3><p class="mu">No reported transfers.</p></div>';
  }catch(e){if(t===turn)box.innerHTML='<p role="alert">Could not load: '+esc(e.message)+'</p>'}})();
};
function open(i){
  const r=recs[i],line=(k,v)=>v?`<dt>${k}</dt><dd>${esc(v)}</dd>`:'';
  const buttons=r.status!=='open'?'':(r.reversible?`<button data-wr="reverse" data-i="${i}">Reverse money</button>`:'')+`<button data-wr="dismiss" data-i="${i}">Dismiss report</button>`;
  modal(`<h2>${esc(naira(r.amount))}</h2><dl class="kv">${line('From',r.sender)}${line('To',r.recipient)}${line('Sent',when(r.sent_at))}${line('Reference',r.reference)}${line('Reported by',r.reporter)}${line('Reason',r.reason)}${line('Status',status(r))}${line('Staff note',r.resolution_note)}</dl>`+
    (r.status==='open'&&!r.reversible?'<p class="mu">The money has been withdrawn, sent on or used, so it cannot be reversed.</p>':'')+`<div class="row">${buttons}</div>`);
}
async function decide(i,reverse){
  const r=recs[i],why=(prompt((reverse?'Send '+naira(r.amount)+' back to '+(r.sender||'the sender'):'Dismiss this report')+'. Reason (at least 5 characters):')||'').trim();
  if(why.length<5)return toast('Write a reason of at least 5 characters.');
  await rpc('wallet_admin_resolve_report',{p_report:r.id,p_reverse:reverse,p_reason:why});
  $('dialog').close();toast(reverse?'Money reversed':'Report dismissed');render();
}
let busy=false;
addEventListener('click',async e=>{
  const b=e.target.closest('[data-wr]');if(!b||busy)return;const s=b.dataset;
  if(s.wr==='open')return open(+s.i);
  busy=true;
  try{await decide(+s.i,s.wr==='reverse')}catch(x){$('dialog').close();toast(x.message);render()}
  busy=false;
});

/* Payouts (Wallet) and verification targets (Users). Earnings calls are super admin only; the server enforces it. */
D.wallet[3]+=',Payouts';D.users[3]+=',Verification targets';
let config=[],rules=[];
const bars=(title,rows,show)=>{const max=Math.max(1,...rows.map(r=>r[1]));return `<div class="box"><h3>${title}</h3>${rows.map(([k,v])=>`<div class="line"><span>${esc(k)}</span><b>${esc(show(v))}</b></div><div style="height:8px;border-radius:4px;background:#e11d2e;width:${Math.max(1,v/max*100)}%"></div>`).join('')||'<p class="mu">Nothing yet.</p>'}</div>`};
const draw=render;
render=function(){
  draw();const tabs=$('main .tabs');if(!tabs||!xtMe()||!can(key))return;
  const name=D[key][3].split(',')[tab],pay=key==='wallet'&&name==='Payouts';
  if(!pay&&!(key==='users'&&name==='Verification targets'))return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="px">Loading...</div>');
  const box=$('#px');
  (async()=>{try{
    if(!pay){
      rules=(await rpc('verification_progress')).rules;
      box.innerHTML='<div class="box">'+rules.map((r,i)=>`<button class="line" data-px="rule" data-i="${i}"><b>${esc(r.badge)}</b><span>${r.threshold??'not set'}${r.auto?' (automatic)':' (admin check)'}</span></button>`).join('')+'</div>';
      return;
    }
    const [d,live]=await Promise.all([rpc('earn_admin',{p_action:'list'}),rpc('earn_live')]);
    config=d.config;const done=d.periods.filter(p=>p.pool_kobo!=null),label=p=>p.category+' '+p.starts;
    box.innerHTML=bars('Estimated payouts, last 14 days',live.map(r=>[r.category,r.estimate]),naira)+
      bars('Creator payouts by period',done.map(p=>[label(p),p.pool_kobo]),naira)+
      bars('Platform revenue kept',done.map(p=>[label(p),Math.max(0,p.revenue_kobo-p.pool_kobo)]),naira)+
      '<div class="box"><h3>Price per engagement unit</h3>'+config.map((c,i)=>`<button class="line" data-px="price" data-i="${i}"><b>${esc(c.category)}</b><span>${c.price_kobo>0?naira(c.price_kobo):c.publisher_percent+'% of revenue'}</span></button>`).join('')+'</div>';
    setTimeout(()=>{if(box.isConnected&&!document.hidden)render()},30000);
  }catch(e){box.innerHTML='<p role="alert">Could not load: '+esc(e.message)+'</p>'}})();
};
addEventListener('click',async e=>{
  const b=e.target.closest('[data-px]');if(!b)return;
  try{
    if(b.dataset.px==='price'){
      const c=config[+b.dataset.i],v=prompt('Price per unit in naira (0 uses the revenue percentage)',c.price_kobo/100);if(v===null||!v.trim())return;
      const price=Math.round(Number(v)*100);if(!(price>=0))return toast('Enter a number');
      await rpc('earn_admin',{p_action:'config',p:{category:c.category,price_kobo:price,percent:c.publisher_percent,min_unique:c.min_unique,viewer_cap:c.viewer_cap}});
    }else{
      const r=rules[+b.dataset.i],v=prompt('Engagement target for '+r.badge,r.threshold??'');if(v===null)return;
      const n=v.trim()?Number(v):null;if(n!==null&&!(Number.isInteger(n)&&n>0))return toast('Enter a whole number');
      await rpc('verification_set',{p_badge:r.badge,p_threshold:n,p_auto:confirm('Verify automatically when the target is reached?')});
    }
    render();
  }catch(x){toast(x.message)}
});
/* studio theme and performance view */
document.body.appendChild(Object.assign(document.createElement('script'),{src:'/admin/studio.js'}));
})();
