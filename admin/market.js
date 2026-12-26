/* Marketplace department on live data. Loaded after live.js, which signs staff in. */
(()=>{
D.marketplace[3]='Price controls,Review listings,Seller applications,Sellers,Seller passes,All orders,Disputes,Refunds';
const naira=v=>'₦'+(Number(v||0)/100).toLocaleString('en-NG',{maximumFractionDigits:2});
const rest=(q,m,b)=>xtApi('/rest/v1/'+q,m,b),rpc=(f,a)=>xtApi('/rest/v1/rpc/'+f,'POST',a);
/* [setting, label, kind] ; money is stored in kobo and typed in naira */
const PRICES=[['fee_percent','Platform fee on each sale (%, 0 to 50)','n'],['app_delivery_fee_minor','App delivery fee (₦)','m'],['express_fee_minor','Express delivery fee (₦)','m'],['pass_price_per_day_minor','Seller pass price per day (₦)','m'],['auto_release_days','Days before a delivered order pays out','n'],['checkout_enabled','Checkout is open to buyers','b'],['pass_simulation','Seller passes are free (test mode)','b']];
let recs=[],cfg,turn=0,q='';
const names=async ids=>{ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return {};const r=await rest('profiles?select=id,username&id=in.('+ids+')');return Object.fromEntries(r.map(p=>[p.id,'@'+p.username]))};
const table=async(t,extra='')=>rest(t+'?select=*&order=created_at.desc&limit=100'+extra);
async function load(tab){
  if(tab==='Seller applications')return (await rpc('admin_list',{p_view:'applications',p_search:q})).filter(a=>a.type==='seller').map(a=>({kind:'app',raw:a,title:'@'+a.username,info:a.details,state:a.status}));
  if(tab==='Sellers')return (await rpc('admin_list',{p_view:'users',p_search:q||'seller'})).filter(u=>String(u.roles).includes('seller')).map(u=>({kind:'user',raw:u,title:'@'+u.username,info:u.name,state:u.status}));
  if(tab==='Review listings'){const r=await table('market_listings'),n=await names(r.map(x=>x.seller_id));return r.map(x=>({kind:'listing',raw:x,title:x.title,info:[n[x.seller_id],x.category,naira(x.price_minor),'stock '+x.stock].join(', '),state:x.status}))}
  if(tab==='Seller passes'){const r=await table('market_seller_passes'),n=await names(r.map(x=>x.user_id));return r.map(x=>({kind:'pass',raw:x,title:n[x.user_id]||'Seller',info:x.days+' days, '+naira(x.amount_minor)+(x.simulated?' (test)':''),state:'until '+new Date(x.ends_at).toLocaleDateString()}))}
  const r=await table('market_orders',tab==='Disputes'?'&status=eq.disputed':tab==='Refunds'?'&status=eq.refunded':''),n=await names(r.flatMap(x=>[x.buyer_id,x.seller_id]));
  return r.map(x=>({kind:'order',raw:x,title:'Order #'+x.number,info:[n[x.buyer_id]+' from '+n[x.seller_id],naira(x.total_minor),'fee '+naira(x.fee_minor)].join(', '),state:x.status}));
}
function form(){return '<div class="box">'+PRICES.map(([k,l,t])=>`<p><label>${l}<br>${t==='b'?`<input type="checkbox" data-set="${k}" ${cfg[k]?'checked':''}>`:`<input type="number" min="0" step="${t==='m'?'0.01':'1'}" data-set="${k}" value="${t==='m'?cfg[k]/100:cfg[k]}">`}</label></p>`).join('')+'<button class="pri" data-mk="save">Save prices</button></div>'}
const prev=render;
render=function(){
  prev();const tabs=$('main .tabs');if(key!=='marketplace'||!xtMe()||!tabs||!can(key))return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="mk">Loading...</div>');
  const box=$('#mk'),name=D[key][3].split(',')[tab],t=++turn;q=$('#q').value.trim();
  (async()=>{try{
    if(name==='Price controls'){[cfg]=await rest('market_settings?select=*');if(t===turn)box.innerHTML=form();return}
    const all=await load(name);if(t!==turn)return;
    recs=all.filter(r=>(r.title+' '+r.info+' '+r.state).toLowerCase().includes(q.toLowerCase()));
    box.innerHTML=recs.length?'<div class="box">'+recs.map((r,i)=>`<button class="line" data-mk="open" data-i="${i}"><span><b>${esc(r.title)}</b><span class="mu">${esc(r.info||'')}</span></span><span class="tag">${esc(r.state)}</span></button>`).join('')+'</div>':'<div class="empty"><h3>Nothing to show</h3><p class="mu">No records yet.</p></div>';
  }catch(e){if(t===turn)box.innerHTML='<p role="alert">Could not load: '+esc(e.message)+'</p>'}})();
};
function acts(r){const x=r.raw;
  if(r.kind==='listing')return ['approved','rejected','removed'].filter(s=>s!==x.status).map(s=>[s,{approved:'Approve',rejected:'Reject',removed:'Remove'}[s]]);
  if(r.kind==='app'&&x.status==='pending')return [['yes','Approve seller'],['no','Reject seller']];
  if(r.kind==='order'&&x.status==='disputed')return [['release','Pay the seller'],['refund','Refund the buyer']];
  return []}
async function save(){
  const changes={};
  for(const [k,label,t] of PRICES){const el=document.querySelector(`[data-set="${k}"]`);
    if(t!=='b'&&(el.value===''||!(Number(el.value)>=0)))return toast('Enter a number for: '+label);
    const v=t==='b'?el.checked:t==='m'?Math.round(el.value*100):Number(el.value);if(v!==cfg[k])changes[k]=v}
  if(!Object.keys(changes).length)return toast('Nothing changed.');
  const list=PRICES.filter(p=>p[0] in changes).map(([k,l,t])=>l+': '+(t==='m'?naira(changes[k]):changes[k])).join('\n');
  const why=(prompt('Save these changes?\n'+list+'\n\nReason (at least 5 characters):')||'').trim();
  if(why.length<5)return toast('Not saved. A reason of at least 5 characters is needed.');
  await rpc('market_admin_settings',{p_changes:changes,p_reason:why});toast('Saved. New prices are live.');render();
}
async function act(i,a){
  const r=recs[i],x=r.raw;let why='';
  if(r.kind==='app'){if(!confirm((a==='yes'?'Approve ':'Reject ')+r.title+' as a seller?'))return;await rpc('review_application',{p_id:x.id,p_approve:a==='yes'})}
  else{why=(prompt('Reason (at least 5 characters):')||'').trim();if(why.length<5)return toast('Write a reason of at least 5 characters.');
    if(r.kind==='order')await rpc('market_order_action',{p_order:x.id,p_action:a,p_note:why});
    else{const d=await rest('market_listings?id=eq.'+x.id,'PATCH',{status:a,note:why});if(!d.length)throw new Error('Not allowed for your role')}}
  $('dialog').close();toast('Done');render();
}
addEventListener('click',async e=>{
  const b=e.target.closest('[data-mk]');if(!b)return;const s=b.dataset;
  try{
    if(s.mk==='save'){b.disabled=true;try{await save()}finally{b.disabled=false}}
    else if(s.mk==='open'){const r=recs[s.i],x=r.raw;
      modal(`<h2>${esc(r.title)}</h2><p>${esc(r.info||'')}</p><p>${esc(x.description||x.details||x.address||'')}</p>`+(x.media||[]).map(m=>`<img alt="Product photo" style="max-width:100%" src="https://ucsjrhltxcpqwcyoptfg.supabase.co/storage/v1/object/public/marketplace-media/${encodeURI(m)}">`).join('')+'<div class="row">'+acts(r).map(a=>`<button data-mk="act" data-i="${s.i}" data-v="${a[0]}">${a[1]}</button>`).join('')+'</div>')}
    else await act(s.i,s.v);
  }catch(x){toast(x.message)}
});
})();
