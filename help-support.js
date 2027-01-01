/* Settings > Help and support: common questions and the existing Team Xtrendz support chat (support_chat). */
(()=>{
let serial=0;
const FAQ=[
 ['Your feed',[
  ['How does For you choose what I see?','It mixes posts your friends engaged with, posts that match your interests, trending posts and newer posts that are still building an audience. Your interests come from what you like, comment on, save, repost, watch and search. New accounts see more trending and new posts until there is enough activity to learn from.'],
  ['What makes a post trending?','It has to collect enough engagement within a set period. Likes, comments, saves, reposts and shares all count. The Xtrendz team sets the score and the period.'],
  ['Why does it say someone also liked a post?','A friend with a public account liked it. Private accounts are never used for these suggestions.'],
  ['How do I see less of something?','Tap Not interested on the post. That post is removed from your For you feed.']]],
 ['Privacy',[
  ['What does a private account do?','Turn on Private account in Settings. You no longer appear in people search or friend suggestions, your online status is hidden, and your activity is not used to recommend posts to friends. People with your direct profile link can still send you a friend request, and your current friends stay.']]],
 ['Subscriptions and selling',[
  ['What can a Premium pass include?','Depending on the plan: no home or live ads, anonymous posts, going live, private groups, and view once and XDrop on the feed. Each plan lists what it includes before you pay.'],
  ['How do I pay, and does it renew?','You pay from your Xtrendz wallet with your 6-digit wallet PIN. Passes do not renew by themselves. Buying the same type again adds time to your current pass. A different Premium type can be bought after the current one ends.'],
  ['Why can I not buy a certain plan?','Some plan types need an approved application or verification first.'],
  ['How do I sell on Xtrendz?','Apply to sell and wait for approval. Then buy a seller pass for 1 to 30 days. A new seller pass starts after the one already running.']]],
 ['Wallet and payments',[
  ['Where can I see my payments?','Open Settings, then Transactions. You can filter by sent, received, deposits, withdrawals, pending, failed and reversals. Tap an entry for its fee, status and reference.'],
  ['I sent money by mistake. What can I do?','Open the transfer in Transactions and tap Report this transaction within 24 hours. The team reviews it. A report does not guarantee a reversal.'],
  ['I forgot my wallet PIN.','A PIN can only be reset after you confirm a code sent to your email. The new PIN must be 6 digits.']]],
 ['Reports and appeals',[
  ['How do I report something?','Open Settings, then Report or appeal. Choose what you are reporting, name it and describe what happened. You can follow its status on the same page.'],
  ['How do I appeal a decision?','Open Report or appeal, choose Appeal and explain why you think the decision was wrong. Its status shows as open, upheld or rejected.']]]
];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xth-btn{display:block;width:100%;background:rgba(20,20,24,.72);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:14px;font-weight:700;cursor:pointer}
.xth-q summary{cursor:pointer;font-weight:700}
.xth-q p{margin:10px 0 0;line-height:1.5}`}));
function draw(root){
  root.textContent='';
  FAQ.forEach(([title,items])=>{
    const h=el('div','mh2');h.append(el('b','',title));root.append(h);
    items.forEach(([q,a])=>{const d=el('details','glass card xth-q');d.append(el('summary','',q),el('p','',a));root.append(d)});
  });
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
