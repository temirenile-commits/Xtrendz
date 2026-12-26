/* Product details page for database listings. Loaded after market-live.js. */
(()=>{
const get=p=>XDB.rest(p),naira=k=>'\u20a6'+(k/100).toLocaleString();
const pub=p=>SB.url+'/storage/v1/object/public/marketplace-media/'+p.split('/').map(encodeURIComponent).join('/');
const css=document.createElement('style');
css.textContent=`#xpd{overflow-wrap:anywhere}#xpd .gal{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:8px;border-radius:20px}#xpd .gal img{width:100%;flex:none;aspect-ratio:1;object-fit:cover;scroll-snap-align:start;border-radius:20px}
#xpd .row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0}#xpd .av2{width:48px;height:48px;flex:none;border-radius:50%;background:#8883 center/cover}#xpd button{font:inherit}#xpd .acts2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}#xpd input,#xpd select{width:100%;box-sizing:border-box}`;
document.head.appendChild(css);
let D=null,key='';

S.XtProduct=id=>{
  setTimeout(()=>load(id).catch(e=>{const b=$('xpd');if(b)b.textContent=e.message||'Could not load this product'}),30);
  return "<div id='xpd'>Loading product...</div>";
};
async function load(id){
  const [l]=await get('market_listings?select=*&id=eq.'+encodeURIComponent(id));
  if(!l)throw new Error('This product is no longer available');
  const [shop,prof,reviews,cfg,wish]=await Promise.all([
    get('market_shops?select=name,location,delivery_by&owner_id=eq.'+l.seller_id),
    get('profiles?select=username,avatar_url,verified_at&id=eq.'+l.seller_id),
    get('market_reviews?select=rating,body&listing_id=eq.'+l.id+'&order=created_at.desc&limit=50'),
    get('market_settings?select=app_delivery_fee_minor,express_fee_minor'),
    get('market_wishlist?select=listing_id&user_id=eq.'+AUTH.uid()+'&listing_id=eq.'+l.id)]);
  D={l,shop:shop[0]||{},prof:prof[0]||{},reviews,cfg:cfg[0]||{},wished:wish.length>0};
  key='mk-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
  draw();
}
const card=h=>`<div class='glass card'>${h}</div>`;
const field=(id,label,extra)=>`<div class='fld'><label>${label}</label><input id='${id}' ${extra||''}></div>`;
function draw(){
  const box=$('xpd');if(!box||!D)return;
  const {l,shop,prof,reviews,cfg,wished}=D,mine=l.seller_id===AUTH.uid();
  const fee=shop.delivery_by==='own'?l.delivery_fee_minor:cfg.app_delivery_fee_minor||0;
  const stars=reviews.length?(reviews.reduce((n,r)=>n+r.rating,0)/reviews.length).toFixed(1):'0';
  const opts=Object.entries(l.variants||{}).map(([k,v])=>`<div class='fld'><label>${esc(k)}</label><select data-opt="${esc(k)}">${[].concat(v).map(x=>`<option>${esc(x)}</option>`).join('')}</select></div>`).join('');
  box.innerHTML=`<div class='gal'>${(l.media||[]).map(m=>`<img src="${pub(m)}" alt="${esc(l.title)}">`).join('')}</div>
  <h2 style='margin:12px 0 4px'>${esc(l.title)}</h2><div class='row'><b style='font-size:24px'>${naira(l.price_minor)}</b><span style='color:var(--mut)'>${l.stock>0?l.stock+' in stock':'Sold out'}</span></div>
  <div style='color:var(--mut)'>\u2606 ${stars} \u00b7 ${reviews.length} reviews \u00b7 ${esc(l.category||'')}</div>`
  +card(`<div class='row'><div class='av2'></div><div style='flex:1'><b>${esc(shop.name||'My Shop')}</b><div style='color:var(--mut)'>@${esc(prof.username||'')}${prof.verified_at?' \u2713':''}</div></div></div>`)
  +card(`<b>Description</b><p style='white-space:pre-wrap'>${esc(l.description||'No description')}</p>`)
  +card(`<b>Delivery</b><div class='row'><span>Standard</span><span>${naira(fee)}</span></div><div class='row'><span>Express</span><span>${naira(fee+(cfg.express_fee_minor||0))}</span></div><div class='row'><span>Pickup</span><span>Free</span></div>${shop.location?`<small>Ships from ${esc(shop.location)}</small>`:''}`)
  +card('<b>Reviews</b>'+(reviews.map(r=>`<p>${'\u2605'.repeat(r.rating)} ${esc(r.body||'')}</p>`).join('')||"<p style='color:var(--mut)'>No reviews yet</p>"))
  +(mine?`<div class='acts2'><button class='fol' data-pd='wishNone' disabled>Your product</button><button class='fol' data-pd='manage'>Manage in dashboard</button></div>`
   :`<div class='acts2'><button class='fol' data-pd='wish'>${wished?'Remove from wishlist':'Add to wishlist'}</button><button class='fol' data-pd='checkout' ${l.stock<1?'disabled':''}>Buy now</button></div><div id='xpco' hidden>`
   +card(opts+field('pdQ','Quantity',"type='number' value='1' min='1'")+field('pdN','Recipient name')+field('pdT','Phone',"type='tel'")+field('pdA','Delivery address')+"<div class='fld'><label>Delivery</label><select id='pdM'><option>Standard</option><option>Express</option><option>Pickup</option></select></div>"+field('pdP','Wallet PIN',"type='password' inputmode='numeric' autocomplete='off'")+"<p><small>Your payment is held until delivery is confirmed.</small></p><button class='fol' data-pd='buy'>Pay from wallet</button>")+'</div>');
  if(prof.avatar_url&&!/["\\\s]/.test(prof.avatar_url))box.querySelector('.av2').style.backgroundImage='url("'+prof.avatar_url+'")';
}
const ACT={
  manage:()=>openS('MyActivity',0,'seller'),
  checkout:()=>{const f=$('xpco');f.hidden=false;f.scrollIntoView({behavior:'smooth'})},
  wish:async()=>{
    const u=AUTH.uid(),id=D.l.id;
    if(D.wished)await XDB.rest('market_wishlist?user_id=eq.'+u+'&listing_id=eq.'+id,'DELETE',undefined,'return=minimal');
    else await XDB.rest('market_wishlist','POST',{user_id:u,listing_id:id},'return=minimal');
    D.wished=!D.wished;draw();
  },
  buy:async button=>{
    const l=D.l,options={},qty=parseInt($('pdQ').value,10)||1,method=$('pdM').value;
    document.querySelectorAll('#xpd [data-opt]').forEach(s=>options[s.dataset.opt]=s.value);
    if(!confirm('Buy '+qty+' \u00d7 '+l.title+' for '+naira(l.price_minor*qty)+(method==='Pickup'?'':' plus delivery')+'?'))return;
    button.disabled=true;
    try{
      const r=await XDB.rest('rpc/market_checkout','POST',{p_items:[{listing_id:l.id,qty,options}],p_delivery:{method,name:$('pdN').value,phone:$('pdT').value,address:$('pdA').value},p_idempotency_key:key,p_pin:$('pdP').value});
      if(!r||!r.ok)throw new Error((r&&(r.message||r.error))||'Payment was not completed. Check your PIN.');
      toast('Order placed'+(r.total?', '+naira(r.total)+' held':''));await load(l.id);
    }finally{button.disabled=false;const p=$('pdP');if(p)p.value=''}
  }
};
/* window capture runs before the older overlay handler on document */
window.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest("[data-pd],[data-mk='open']");if(!t)return;
  e.stopPropagation();
  if(t.dataset.mk)return openS('XtProduct',0,t.dataset.id);
  try{await ACT[t.dataset.pd](t)}catch(x){toast(x.message||'Something went wrong')}
},true);
})();
