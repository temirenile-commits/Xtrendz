/* Tap a wallet transaction to see its details and reference. Loaded after the other scripts. */
(()=>{
let rows=[],picked=null;
const rest=XDB.rest;
XDB.rest=async function(path,...a){
  const r=await rest.call(XDB,path,...a);
  if(path==='rpc/wallet_history'&&Array.isArray(r))rows=r;
  return r;
};
const money=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const words=s=>{const t=String(s||'').replace(/_/g,' ');return t.charAt(0).toUpperCase()+t.slice(1)};
function tag(){
  const list=document.querySelectorAll('.xw-tx');
  if(list.length!==rows.length)return;
  list.forEach((el,i)=>{if(el.xtTx!==rows[i]){el.xtTx=rows[i];el.style.cursor='pointer';el.setAttribute('role','button')}});
}
new MutationObserver(tag).observe(document.body,{childList:true,subtree:true});
S.XtTx=()=>{
  const t=picked;if(!t)return "<div class='glass card'>Open a transaction from your wallet.</div>";
  const line=(k,v)=>v?`<div style='display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid #8883'><span style='color:var(--mut)'>${k}</span><b style='text-align:right;overflow-wrap:anywhere'>${esc(String(v))}</b></div>`:'';
  return `<h3 style='text-align:center'>Transaction details</h3><div class='glass card'><h2 style='text-align:center'>${t.direction==='in'?'+':'\u2212'}${money(t.amount)}</h2>`
    +line('Type',words(t.type))+line('Status',words(t.status))+line('Date',new Date(t.created_at).toLocaleString())+line('Fee',money(t.fee))
    +line(t.direction==='in'?'From':'To',t.counterparty)+line('Description',t.description)+line('Reference',t.reference)
    +`<button class='fol' style='margin-top:12px' data-tx='copy'>Copy reference</button></div>`;
};
document.addEventListener('click',async e=>{
  if(!e.target.closest)return;
  if(e.target.closest("[data-tx='copy']")){
    try{await navigator.clipboard.writeText(picked.reference);toast('Reference copied')}catch(x){toast('Could not copy')}
    return;
  }
  const row=e.target.closest('.xw-tx');
  if(row&&row.xtTx){picked=row.xtTx;openS('XtTx')}
});
})();
