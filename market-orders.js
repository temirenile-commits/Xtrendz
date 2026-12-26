/* The buyer's real orders, in place of the built-in sample Orders screen. */
(()=>{
const DONE=['completed','cancelled','refunded'];
const naira=k=>'\u20a6'+((k||0)/100).toLocaleString();
let tab='Active',rows=[],hooked=false;
const card=h=>`<div class='glass card'>${h}</div>`;
const btn=(label,act,id)=>`<button class='fol' style='margin:6px 6px 0 0' data-od='${act}' data-id='${id}'>${label}</button>`;
async function load(){
  const [orders,me]=await Promise.all([
    XDB.rest('market_orders?select=id,number,status,total_minor,method,created_at,market_order_items(listing_id,title,qty)&buyer_id=eq.'+AUTH.uid()+'&order=created_at.desc&limit=100'),
    XDB.rest('profiles?select=username&id=eq.'+AUTH.uid())]);
  rows=orders;draw((me[0]||{}).username);
}
function draw(user){
  const box=$('xod');if(!box)return;
  if(user)box.dataset.user=user;
  const list=rows.filter(o=>DONE.includes(o.status)===(tab==='Completed'));
  box.innerHTML=`<div style='display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px'>${['Active','Completed'].map(t=>`<button class='fol' style='opacity:${t===tab?1:.5}' data-od='tab' data-id='${t}'>${t}</button>`).join('')}</div>`
    +(list.map(o=>card(`<b>Order #${o.number}</b> \u00b7 ${esc(o.status.replace(/_/g,' '))}<p>${(o.market_order_items||[]).map(i=>esc(i.title)+' \u00d7 '+i.qty).join(', ')}</p><div>${naira(o.total_minor)} \u00b7 ${esc(o.method)}</div><small style='color:var(--mut)'>${new Date(o.created_at).toLocaleString()}</small><div>`
      +(['dispatched','out_for_delivery','delivered'].includes(o.status)?btn('I received it','confirm',o.id):'')
      +(['paid','processing'].includes(o.status)?btn('Cancel order','cancel',o.id):'')
      +(o.status==='completed'?(o.market_order_items||[]).map(i=>btn('Review '+esc(i.title),'review',i.listing_id)).join(''):'')+'</div>')).join('')
    ||card(`No ${tab.toLowerCase()} orders for @${esc(box.dataset.user||'this account')}`));
}
const screen=()=>{setTimeout(()=>load().catch(e=>{const b=$('xod');if(b)b.textContent=e.message||'Could not load your orders'}),30);return "<div id='xod'>Loading your orders...</div>"};
function hook(){
  const main=$('main');
  if(hooked||!main||!XDB.live()||!main.textContent.includes('Orders you place will show up here'))return;
  hooked=true;S[CUR]=screen;openS(CUR,1);
}
new MutationObserver(hook).observe(document.body,{childList:true,subtree:true});
hook();
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-od]');if(!t)return;
  e.stopPropagation();
  const act=t.dataset.od,id=t.dataset.id;
  try{
    if(act==='tab'){tab=id;return draw()}
    if(act==='review')return openS('XtProduct',0,id);
    if(!confirm(act==='confirm'?'Confirm you received this order? This releases your payment to the seller and cannot be undone.':'Cancel this order and return the money to your wallet?'))return;
    t.disabled=true;
    await XDB.rest('rpc/market_order_action','POST',{p_order:id,p_action:act,p_note:''});
    toast(act==='confirm'?'Order completed. You can now write a review.':'Order cancelled');
    if(act==='confirm')tab='Completed';
    await load();
  }catch(x){t.disabled=false;toast(x.message||'Something went wrong')}
},true);
})();
