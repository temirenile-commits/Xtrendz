/* Settings > Help and support: common questions and the existing Team Xtrendz support chat (support_chat). */
(()=>{
let serial=0;
const FAQ=[
 ['How do I make my account private?','In Settings, turn on Private account. You are then hidden from search and suggestions, and your online status is hidden.'],
 ['Why am I seeing certain posts?','For you uses what you like, save, repost, comment on, watch and search, plus what is trending. Tap Not interested on a post to see less like it.'],
 ['Where is my subscription?','Open Settings, then Subscriptions. Passes do not renew by themselves.'],
 ['Where can I see my payments?','Open Settings, then Transactions. Tap an entry for its details and reference.'],
 ['I sent money by mistake. What can I do?','Open the transfer in Transactions and tap Report this transaction within 24 hours.'],
 ['How do I sell on Xtrendz?','Apply to sell first. You can buy a seller pass after your application is approved.']
];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xth-btn{display:block;width:100%;background:rgba(20,20,24,.72);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:14px;font-weight:700;cursor:pointer}
.xth-q summary{cursor:pointer;font-weight:700}
.xth-q p{margin:10px 0 0}`}));
function draw(root){
  root.textContent='';
  const h=el('div','mh2');h.append(el('b','','Common questions'));root.append(h);
  FAQ.forEach(([q,a])=>{const d=el('details','glass card xth-q');d.append(el('summary','',q),el('p','',a));root.append(d)});
  const c=el('div','glass card');
  c.append(el('b','','Still need help?'),el('p','','Message Team Xtrendz and tell us what happened. Never send your password or wallet PIN.'));
  const b=el('button','xth-btn','Message Team Xtrendz');b.type='button';
  b.onclick=async()=>{
    if(!XDB.live())return toast('Sign in to message support');
    b.disabled=true;
    try{await XDB.rest('rpc/support_chat','POST',{});toast('Open the Team Xtrendz chat and tell us the problem');openS('ChatsInbox')}
    catch(e){toast(e.message||'Could not open the chat')}
    b.disabled=false;
  };
  c.append(b);root.append(c);
}
S.XtHelp=()=>{
  const id='xth'+(++serial);
  setTimeout(()=>{const root=document.getElementById(id);if(root)draw(root)},30);
  return "<h3 style='text-align:center'>Help and support</h3><div id='"+id+"'></div>";
};
document.addEventListener('click',e=>{
  if(CUR!=='SettingsHome'||!e.target.closest)return;
  const row=e.target.closest('.card,.row,button,[onclick]');
  if(!row||row.textContent.replace(/[^a-z]/gi,'')!=='Helpandsupport')return;
  e.preventDefault();e.stopPropagation();openS('XtHelp');
},true);
})();
