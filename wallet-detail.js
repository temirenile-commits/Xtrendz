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

/* Copy wallet address, hide balance, report a transfer within 24 hours, and swipeable tabs on Live. */
(()=>{
const css=document.createElement('style');
css.textContent=`.chips:has(.chip[onclick*='LCF=']),.mstrip:has(span[onclick*='StartLive']){display:flex;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:4px;border-bottom:1px solid #8884;padding-bottom:0}
.chips:has(.chip[onclick*='LCF='])>.chip,.mstrip:has(span[onclick*='StartLive'])>.sc{flex:none;white-space:nowrap;background:none;border:0;border-bottom:3px solid transparent;border-radius:0;box-shadow:none;padding:11px 14px;color:var(--mut);font-weight:700}
.chips:has(.chip[onclick*='LCF='])>.chip.on,.mstrip:has(span[onclick*='StartLive'])>.sc.on{background:none;color:inherit;border-bottom-color:currentColor}`;
document.head.appendChild(css);
const hidden=()=>{try{return localStorage.getItem('xt.hidebal')==='1'}catch(e){return false}};
const small=(text,fn)=>{const b=document.createElement('button');b.className='fol';b.textContent=text;b.style.margin='8px 8px 0 0';b.onclick=fn;return b};
const svg=d=>"<svg width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>"+d+'</svg>';
const EYE=svg("<path d='M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'/><circle cx='12' cy='12' r='3'/>");
const EYE_OFF=svg("<path d='M10.6 5.1A10 10 0 0 1 12 5c6.500 0 10 7 10 7a17 17 0 0 1-3 3.800M6.6 6.600C3.700 8.500 2 12 2 12s3.500 7 10 7a9.700 9.700 0 0 0 5.400-1.600M3 3l18 18M9.900 9.900a3 3 0 0 0 4.200 4.200'/>");
const COPY=svg("<rect x='9' y='9' width='12' height='12' rx='2'/><path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'/>");
const icon=(fn)=>{const b=document.createElement('button');b.type='button';b.style.cssText='flex:none;display:inline-grid;place-items:center;width:40px;height:40px;padding:0;border:0;background:none;color:inherit;cursor:pointer;vertical-align:middle';b.onclick=fn;return b};
function card(el){
  const money=el.querySelector('.xw-money'),sub=money&&money.nextElementSibling,address=el.querySelector('p b');
  if(!money||!address)return;
  el.dataset.xt='1';
  const real=money.textContent,detail=sub.textContent;
  const eye=icon(()=>{try{localStorage.setItem('xt.hidebal',hidden()?'0':'1')}catch(e){toast('Could not save this setting')}paint()});
  const paint=()=>{const h=hidden();money.textContent=h?'\u20a6 \u2022\u2022\u2022\u2022':real;sub.textContent=h?'Balance hidden':detail;
    eye.innerHTML=h?EYE_OFF:EYE;eye.setAttribute('aria-label',h?'Show balance':'Hide balance');eye.title=h?'Show balance':'Hide balance'};
  const line=document.createElement('div');line.style.cssText='display:flex;align-items:center;gap:6px';
  money.style.minWidth='0';money.before(line);line.append(money,eye);
  const copy=icon(async()=>{try{await navigator.clipboard.writeText(address.textContent);toast('Wallet address copied')}catch(e){toast('Could not copy')}});
  copy.innerHTML=COPY;copy.setAttribute('aria-label','Copy wallet address');copy.title='Copy wallet address';
  address.after(copy);paint();
}
let current=null;
function report(button){
  const line=[...button.parentElement.children].find(c=>c.textContent.startsWith('Reference'));
  if(!current||!line||current.type!=='transfer')return;
  button.dataset.xtr='1';
  if(Date.now()-new Date(current.created_at)>=86400000){const n=document.createElement('small');n.textContent='Reports close 24 hours after a transfer.';n.style.display='block';button.after(n);return}
  const tx=current;
  const open=small('Report this transaction',()=>{
    const box=document.createElement('textarea');box.rows=3;box.maxLength=500;box.placeholder='What went wrong?';box.style.cssText='display:block;width:100%;box-sizing:border-box;margin-top:10px';
    const send=small('Send report',async()=>{
      if(box.value.trim().length<5)return toast('Describe the problem');
      send.disabled=true;
      try{await XDB.rest('rpc/wallet_report_transaction','POST',{p_reference:tx.reference,p_reason:box.value.trim()});box.remove();send.remove();toast('Report sent')}
      catch(e){toast(e.message||'Could not send the report');send.disabled=false}
    });
    open.after(box,send);open.remove();
  });
  button.after(open);
}
document.addEventListener('click',e=>{const row=e.target.closest&&e.target.closest('.xw-tx');if(row&&row.xtTx)current=row.xtTx},true);
new MutationObserver(()=>{
  document.querySelectorAll('.xw-wallet:not([data-xt])').forEach(card);
  document.querySelectorAll("[data-tx='copy']:not([data-xtr])").forEach(report);
}).observe(document.body,{childList:true,subtree:true});
})();
