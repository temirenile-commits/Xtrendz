/* Approved listings from the database, shown in the Market. */
(()=>{
const get=p=>XDB.rest(p),naira=k=>'\u20a6'+(k/100).toLocaleString();
const pub=p=>SB.url+'/storage/v1/object/public/marketplace-media/'+p.split('/').map(encodeURIComponent).join('/');
const css=document.createElement('style');
css.textContent=`#xmk .g{display:grid;grid-template-columns:1fr 1fr;gap:10px}#xmk .g button{font:inherit;color:inherit;text-align:left;padding:8px;overflow:hidden}
.xmp{aspect-ratio:1;border-radius:10px;background:#8883 center/cover;margin-bottom:6px}`;
document.head.appendChild(css);
let rows=[],at=0,key='';
const pic=l=>`<div class='xmp' ${l.media&&l.media[0]?`style='background-image:url("${pub(l.media[0])}")'`:''}></div>`;

async function fill(box){
  rows=await get('market_listings?select=id,seller_id,title,description,price_minor,stock,variants,media&status=eq.approved&order=created_at.desc&limit=60');
  box.innerHTML='<h3>New from sellers</h3>'+(rows.length?`<div class='g'>${rows.map(l=>`<button class='glass card' data-mk='open' data-id='${l.id}'>${pic(l)}<b>${esc(l.title)}</b><div>${naira(l.price_minor)}</div><small>${l.seller_id===AUTH.uid()?'Your product':l.stock>0?l.stock+' in stock':'Sold out'}</small></button>`).join('')}</div>`:"<p>No products yet</p>");
}
function place(){
  if(!XDB.live()||CUR!=='MarketHome'&&![...document.querySelectorAll('#main h3,#main h4,#main b')].some(h=>h.textContent==='Shops to follow'))return;
  const main=$('main');if(!main||$('xmk')||Date.now()-at<1500)return;at=Date.now();
  const box=document.createElement('div');box.id='xmk';box.textContent='Loading products...';
  main.prepend(box);
  fill(box).catch(e=>box.textContent=e.message||'Could not load products');
}
new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
setInterval(place,2000);

function open(id){
  const l=rows.find(r=>r.id===id);if(!l)return;
  key='mk-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
  const mine=l.seller_id===AUTH.uid(),field=(i,t,extra)=>`<div class='fld'><label>${t}</label><input id='${i}' style='width:100%;box-sizing:border-box' ${extra||''}></div>`;
  const opts=Object.entries(l.variants||{}).map(([k,v])=>`<div class='fld'><label>${esc(k)}</label><select data-opt="${esc(k)}">${[].concat(v).map(x=>`<option>${esc(x)}</option>`).join('')}</select></div>`).join('');
  const d=document.createElement('div');d.id='xmd';
  d.style.cssText='position:fixed;inset:0;z-index:9998;background:#111;color:#fff;overflow:auto;padding:16px';
  d.innerHTML=`<button class='fol' data-mk='close'>Back</button><div style='max-width:480px;margin:12px auto'>${pic(l)}<h2>${esc(l.title)}</h2><h3>${naira(l.price_minor)}</h3><p style='white-space:pre-wrap'>${esc(l.description||'')}</p>`+
    (mine?'<p>This is your product. Buy it from a different account to test a purchase.</p>':l.stock<1?'<p>Sold out</p>':
    opts+field('mkQ','Quantity',"type='number' value='1' min='1'")+field('mkN','Recipient name')+field('mkT','Phone',"type='tel'")+field('mkA','Delivery address')+
    "<div class='fld'><label>Delivery</label><select id='mkM'><option>Standard</option><option>Express</option><option>Pickup</option></select></div>"+
    field('mkP','Wallet PIN',"type='password' inputmode='numeric' autocomplete='off'")+"<p><small>The total, including any delivery fee, is taken from your wallet and held until delivery is confirmed.</small></p><button class='fol' data-mk='buy' data-id='"+l.id+"'>Pay from wallet</button>")+'</div>';
  document.body.appendChild(d);
}
async function buy(id,button){
  const l=rows.find(r=>r.id===id),options={};
  document.querySelectorAll('#xmd [data-opt]').forEach(s=>options[s.dataset.opt]=s.value);
  const qty=parseInt($('mkQ').value,10)||1,method=$('mkM').value;
  if(!confirm('Buy '+qty+' \u00d7 '+l.title+' for '+naira(l.price_minor*qty)+(method==='Pickup'?'':' plus delivery')+'?'))return;
  button.disabled=true;
  try{
    const r=await XDB.rest('rpc/market_checkout','POST',{p_items:[{listing_id:id,qty,options}],p_delivery:{method,name:$('mkN').value,phone:$('mkT').value,address:$('mkA').value},p_idempotency_key:key,p_pin:$('mkP').value});
    if(!r||!r.ok)throw new Error((r&&(r.message||r.error))||'Payment was not completed. Check your PIN.');
    toast('Order placed'+(r.total?', '+naira(r.total)+' held':''));
    $('xmd').remove();const box=$('xmk');if(box)await fill(box);
  }finally{button.disabled=false;const p=$('mkP');if(p)p.value=''}
}
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-mk]');if(!t)return;
  e.stopPropagation();
  try{
    if(t.dataset.mk==='open')open(t.dataset.id);
    else if(t.dataset.mk==='close')$('xmd').remove();
    else await buy(t.dataset.id,t);
  }catch(x){toast(x.message||'Something went wrong')}
},true);
})();
