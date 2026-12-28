/* Alerts with swipeable categories, direct opening, mark all read and clear read. Loads after shop-notify.js. */
(()=>{
const get=p=>XDB.rest(p),q=encodeURIComponent,me=()=>AUTH.uid();
const say=e=>toast((e&&e.message)||'Something went wrong');
const css=document.createElement('style');
css.textContent=`.ntt{display:flex;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid #8884;margin-bottom:10px}.ntt button{flex:none;font:inherit;color:var(--mut);background:none;border:0;border-bottom:3px solid transparent;padding:12px 14px}.ntt button.on{color:inherit;border-color:currentColor;font-weight:600}
.ntw{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;align-items:flex-start;min-height:60vh}.ntw>div{flex:0 0 100%;min-width:0;box-sizing:border-box;scroll-snap-align:start;scroll-snap-stop:always}
.ntw .card{display:block;width:100%;box-sizing:border-box;font:inherit;color:inherit;text-align:left}`;
document.head.appendChild(css);
const CATS=['All','Messages','Calls','Social','Requests','Shop','Wallet'];
const cat=t=>/^market_|^shop_/.test(t)?'Shop':/^wallet/.test(t)?'Wallet':/request|friend_accept/.test(t)?'Requests':/call/.test(t)?'Calls':/message/.test(t)?'Messages':/like|comment|follow|mention|repost|quote|reply/.test(t)?'Social':'';
const TITLES={group_call:'started a group call',group_mention:'tagged you in a group',like:'liked your post',comment:'commented on your post',reply:'replied to you',mention:'mentioned you',repost:'reposted your post',quote:'quoted your post',follow:'followed you',message:'sent you a message',message_request:'sent you a message request',friend_request:'sent you a friend request',friend_accept:'accepted your friend request',call:'called you',missed_call:'called you (missed)',live:'is live',shop_inquiry:'sent a shop message',market_new_order:'placed an order',market_seller_pass:'Seller pass verified',wallet_deposit_successful:'Wallet deposit successful'};
const title=t=>TITLES[t]||t.replace(/^market_/,'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
let rows=[],who={},at=0;

async function load(){
  rows=await get('notifications?select=*&recipient_id=eq.'+me()+'&order=created_at.desc&limit=100');
  const ids=[...new Set(rows.map(r=>r.actor_id).filter(Boolean))];
  if(ids.length)(await get('profiles?select=id,username,display_name&id=in.('+ids+')')).forEach(p=>who[p.id]=p.display_name||p.username);
  draw();
}
/* the same person doing the same thing on the same item in a day shows once, with a count */
function groups(list){
  const m=new Map();
  list.forEach(n=>{const k=[n.notification_type,n.actor_id,/like|comment|repost|quote|order/.test(n.notification_type)?n.entity_id:'',String(n.created_at).slice(0,10)].join();
    if(!m.has(k))m.set(k,[]);m.get(k).push(n)});
  return [...m.values()];
}
function item(g){
  const n=g[0],system=/^(wallet_|market_seller_pass)/.test(n.notification_type),unread=g.some(x=>!x.read_at);
  return `<button class='glass card' data-nx='open' data-id='${n.id}' style='opacity:${unread?1:.65}'>${system?'':'<b>'+esc(who[n.actor_id]||'Someone')+'</b> '}${esc(title(n.notification_type))}${g.length>1?' \u00d7'+g.length:''}<div style='color:var(--mut)'>${timeAgo(n.created_at)}${unread?' \u00b7 New':''}</div></button>`;
}
function draw(){
  const box=$('xnx');if(!box)return;
  const old=box.querySelector('.ntw'),at0=old?Math.round(old.scrollLeft/(old.clientWidth||1)):0;
  const pages=CATS.map(c=>rows.filter(n=>c==='All'||cat(n.notification_type)===c));
  box.innerHTML=`<div style='text-align:right'><button class='fol' data-nx='read'>Mark all read</button> <button class='fol' data-nx='clear'>Clear read</button></div><div class='ntt'>${CATS.map((c,i)=>{const u=pages[i].filter(n=>!n.read_at).length;return `<button data-nx='tab' data-id='${i}'>${c}${u?' ('+u+')':''}</button>`}).join('')}</div><div class='ntw'>${pages.map((p,i)=>`<div>${groups(p).map(item).join('')||`<div class='glass card'>Nothing in ${CATS[i]} yet</div>`}</div>`).join('')}</div>`;
  const w=box.querySelector('.ntw'),bar=box.querySelector('.ntt');let last=-1;
  const sync=()=>{const i=Math.round(w.scrollLeft/(w.clientWidth||1));if(!w.children[i])return;w.style.height=w.children[i].offsetHeight+'px';
    [...bar.children].forEach((b,j)=>b.classList.toggle('on',i===j));
    if(i!==last){last=i;const b=bar.children[i];bar.scrollTo({left:b.offsetLeft-bar.offsetLeft-bar.clientWidth/2+b.offsetWidth/2,behavior:'smooth'})}};
  w.scrollLeft=at0*w.clientWidth;w.onscroll=sync;sync();
}
const mark=(filter,n)=>XDB.rest('notifications?'+filter,'PATCH',{read_at:new Date().toISOString()},'return=minimal').then(()=>{n.forEach(x=>x.read_at=x.read_at||new Date().toISOString())});
async function go(n){
  const t=n.notification_type,id=n.entity_id,name=who[n.actor_id];
  if(t==='group_mention'||t==='group_call')return window.xtOpenConversation?xtOpenConversation(t==='group_call'?n.payload.conversation_id:id):openS('ChatsInbox');
  if(t==='shop_inquiry')return openS('XtShopInbox');
  if(t==='market_new_order'||t==='market_seller_pass')return openS('MyActivity',0,'seller');
  if(/^market_order_/.test(t)){
    const [o]=await get('market_orders?select=seller_id&id=eq.'+q(id));
    return o&&o.seller_id===me()?openS('MyActivity',0,'seller'):openS('MyOrders');
  }
  if(/^wallet/.test(t))return openS('XtWallet');
  if(t==='friend_request'||t==='friend_accept')return openS('FriendRequests');
  if(t==='message_request')return openS('MessageRequests');
  if(/call/.test(t))return openS('CallHistory');
  if(t==='live')return openS('LiveViewer',0,id);
  if(t==='message')return name?chatOpen(name):openS('ChatsInbox');
  if(t==='follow')return name?person(name):openS('Followers');
  let post=id;
  if(n.entity_type==='comment')post=((await get('comments?select=post_id&id=eq.'+q(id)))[0]||{}).post_id;
  const [p]=post?await get('posts?select=is_reel&id=eq.'+q(post)):[];
  if(!p)return toast('That post is no longer available');
  p.is_reel?openPostReel(post):openS('Comments',0,post);
}
const ACT={
  tab:i=>{const w=document.querySelector('#xnx .ntw');w.scrollTo({left:i*w.clientWidth,behavior:'smooth'})},
  read:async()=>{await mark('recipient_id=eq.'+me()+'&read_at=is.null',rows);draw()},
  clear:async()=>{
    if(!confirm('Delete all read notifications?'))return;
    await XDB.rest('notifications?recipient_id=eq.'+me()+'&read_at=not.is.null','DELETE',undefined,'return=minimal');await load();
  },
  open:async id=>{
    const n=rows.find(x=>x.id===id);if(!n)return;
    const g=groups(rows).find(a=>a.includes(n));
    mark('id=in.('+g.map(x=>x.id)+')',g).catch(say);
    await go(n);
  }
};
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-nx]');if(!t)return;
  e.stopPropagation();
  try{await ACT[t.dataset.nx](t.dataset.id)}catch(x){say(x)}
},true);

/* take over from the flat list: it stays in the page, hidden, so it is not redrawn over this one */
function place(){
  const flat=$('xnt');if(!flat||flat.tagName==='INPUT'||$('xnx')||!XDB.live())return; /* My channel's headline box also uses this id */
  flat.hidden=true;
  const box=document.createElement('div');box.id='xnx';box.textContent='Loading...';flat.after(box);
  load().catch(e=>box.textContent=e.message||'Could not load notifications');
}
new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
place();
})();
