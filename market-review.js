/* Public reviews from buyers. The database only accepts a review for a completed order of that product. */
(()=>{
let listing=null,stars=0;
const rest=XDB.rest;
XDB.rest=async function(path,...a){
  const reading=path.startsWith('market_reviews?select=rating,body');
  const r=await rest.call(XDB,reading?path.replace('rating,body','rating,body,buyer_id'):path,...a);
  if(path.startsWith('market_listings?select=*&id=eq.')&&r[0])listing=r[0].id;
  if(reading&&r.length){
    const people=await rest.call(XDB,'profiles?select=id,username&id=in.('+[...new Set(r.map(x=>x.buyer_id))]+')');
    r.forEach(x=>x.body='@'+((people.find(p=>p.id===x.buyer_id)||{}).username||'buyer')+' (verified buyer): '+(x.body||''));
  }
  return r;
};

async function fill(box,id){
  const me=AUTH.uid();
  const [orders,mine]=await Promise.all([
    XDB.rest('market_orders?select=id,number,status,market_order_items!inner(listing_id)&buyer_id=eq.'+me+'&market_order_items.listing_id=eq.'+id+'&order=created_at.desc'),
    XDB.rest('market_reviews?select=order_id&listing_id=eq.'+id+'&buyer_id=eq.'+me)]);
  const ready=orders.find(o=>o.status==='completed'&&!mine.some(r=>r.order_id===o.id));
  const coming=orders.find(o=>['dispatched','out_for_delivery','delivered'].includes(o.status));
  let html='';
  if(coming)html+=`<p>Order #${coming.number} is ${coming.status.replace(/_/g,' ')}. Confirm once you have it to leave a review.</p><button class='fol' data-rv='confirm' data-id='${coming.id}'>I received it</button>`;
  if(ready){stars=0;html+=`<b>Write a public review</b><div>${[1,2,3,4,5].map(n=>`<button data-rv='star' data-id='${n}' aria-label='${n} stars' style='font-size:30px;background:none;border:0;color:inherit;padding:4px'>\u2606</button>`).join('')}</div><textarea id='rvText' rows='3' maxlength='1000' style='width:100%;box-sizing:border-box' placeholder='How was the product?'></textarea><button class='fol' data-rv='post' data-id='${ready.id}'>Post review</button>`}
  if(!html)html=`<small style='color:var(--mut)'>${mine.length?'You have reviewed this product.':'Only people who have bought this product can review it.'}</small>`;
  box.innerHTML=html;
}
function place(){
  const page=$('xpd');if(!page||!listing||$('xrv')||!page.querySelector('.av2')||!XDB.live())return;
  const box=document.createElement('div');box.id='xrv';box.className='glass card';box.dataset.l=listing;
  page.appendChild(box);
  fill(box,listing).catch(e=>box.textContent=e.message||'Could not check your orders');
}
new MutationObserver(place).observe(document.body,{childList:true,subtree:true});

document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-rv]');if(!t)return;
  e.stopPropagation();
  const box=$('xrv'),id=box.dataset.l,act=t.dataset.rv;
  try{
    if(act==='star'){stars=+t.dataset.id;box.querySelectorAll("[data-rv='star']").forEach(b=>b.textContent=+b.dataset.id<=stars?'\u2605':'\u2606');return}
    if(act==='confirm'){
      if(!confirm('Confirm you received this order? This releases your payment to the seller and cannot be undone.'))return;
      t.disabled=true;
      await XDB.rest('rpc/market_order_action','POST',{p_order:t.dataset.id,p_action:'confirm',p_note:''});
      toast('Order completed');await fill(box,id);
    }else{
      if(!stars)return toast('Choose a star rating');
      t.disabled=true;
      await XDB.rest('market_reviews','POST',{order_id:t.dataset.id,listing_id:id,buyer_id:AUTH.uid(),rating:stars,body:$('rvText').value.trim()},'return=minimal');
      toast('Review posted');openS('XtProduct',1,id);
    }
  }catch(x){t.disabled=false;toast(x.message||'Something went wrong')}
},true);
})();
