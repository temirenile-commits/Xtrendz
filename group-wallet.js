/* Group wallet on the group info screen: transaction alerts every member can see. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
async function paint(box,conv){
  const id=(await xtGroupOpts(conv)).id,f=await rpc('group_wallet_feed',{c:id});
  box.textContent='';
  if(!f.wallet){box.append(el('p','','This group has no wallet yet. The owner can activate it under Wallet, Group wallets.'));return}
  if(!f.alerts.length)box.append(el('p','','No transactions yet.'));
  f.alerts.forEach(a=>{
    const card=el('div','glass card'),into=a.direction==='in';
    const amount=el('b','',(into?'Money in +':'Money out \u2212')+ngn(a.amount));if(into)amount.style.color='#10c454';
    card.append(amount,el('p','',[a.other?(into?'From ':'To ')+a.other:'',a.note||'',a.signed_by?'Signed by '+a.signed_by:''].filter(Boolean).join(' \u00b7 ')),el('small','',new Date(a.at).toLocaleString()+' \u00b7 '+a.reference));
    box.append(card);
  });
  if(window.xtSigners)window.xtSigners(box,id,f,()=>paint(box,conv));
}
function add(){
  if(!window.xtGroupSections||!window.xtGroupOpts)return setTimeout(add,500);
  xtGroupSections.push((g,conv,s)=>{
    const box=el('div');box.textContent='Loading...';
    s.append(el('b','','Group wallet alerts'),box);
    paint(box,conv).catch(e=>box.textContent=e.message||'Could not load the group wallet');
  });
}
add();
/* mystery gift boxes */
document.head.appendChild(Object.assign(document.createElement('script'),{src:'gift.js'}));
})();
