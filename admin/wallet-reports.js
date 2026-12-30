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

/* studio theme and performance view, and the policies editor */
for(const src of ['/admin/studio.js','/admin/policies.js'])document.body.appendChild(Object.assign(document.createElement('script'),{src}));
})();
