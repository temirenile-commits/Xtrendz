/* Real seller shops, seller messaging and notification details. Loaded after the other scripts. */
(()=>{
const get=p=>XDB.rest(p),q=encodeURIComponent,me=()=>AUTH.uid();
const naira=k=>'\u20a6'+((k||0)/100).toLocaleString();
const pub=p=>SB.url+'/storage/v1/object/public/marketplace-media/'+p.split('/').map(q).join('/');
const say=e=>toast((e&&e.message)||'Something went wrong');
const card=h=>`<div class='glass card'>${h}</div>`;
const btn=(label,act,id)=>`<button class='fol' style='margin:4px' data-sn='${act}' data-id='${esc(String(id||''))}'>${label}</button>`;
const later=(id,f)=>{setTimeout(()=>f().catch(e=>{const b=$(id);if(b)b.textContent=e.message||'Could not load'}),30);return `<div id='${id}'>Loading...</div>`};

/* ---- shops ---- */
let shop=null,tab='Products';
async function sellers(){
  const rows=await get('market_listings?select=seller_id&status=eq.approved&limit=500');
  const ids=[...new Set(rows.map(r=>r.seller_id))];if(!ids.length)return [];
  const [people,shops]=await Promise.all([get('profiles?select=id,username,display_name&id=in.('+ids+')'),get('market_shops?select=owner_id,name&owner_id=in.('+ids+')')]);
  return people.map(p=>({...p,shop:(shops.find(s=>s.owner_id===p.id)||{}).name||(p.display_name||p.username)+"'s shop",count:rows.filter(r=>r.seller_id===p.id).length}));
}
S.XtShops=()=>later('xshops',async()=>{
  const all=await sellers(),box=$('xshops');if(!box)return;
  if(all.length===1)return openS('XtShop',1,all[0].id);
  box.innerHTML='<h3>Shops</h3>'+(all.map(s=>card(`<b>${esc(s.shop)}</b><div>${s.count} products</div>`+btn('Visit shop','shop',s.id))).join('')||card('No shops yet'));
});
S.XtShop=id=>later('xshop',async()=>{
  const [items,shops,prof,follows]=await Promise.all([
    get('market_listings?select=id,title,price_minor,stock,media&status=eq.approved&seller_id=eq.'+q(id)+'&order=created_at.desc'),
    get('market_shops?select=name,about,location&owner_id=eq.'+q(id)),
    get('profiles?select=username,display_name,avatar_url&id=eq.'+q(id)),
    get('market_shop_follows?select=user_id&shop_id=eq.'+q(id)+'&user_id=eq.'+me())]);
  const ids=items.map(i=>i.id);
  const reviews=ids.length?await get('market_reviews?select=rating,body&listing_id=in.('+ids+')&limit=200'):[];
  shop={id,items,info:shops[0]||{},prof:prof[0]||{},following:follows.length>0,reviews};tab='Products';draw();
});
function draw(){
  const box=$('xshop');if(!box||!shop)return;
  const {id,items,info,prof,following,reviews}=shop,name=info.name||(prof.display_name||prof.username||'Seller')+"'s shop";
  const stars=reviews.length?(reviews.reduce((n,r)=>n+r.rating,0)/reviews.length).toFixed(1):'0';
  const body=tab==='Products'?(items.length?`<div style='display:grid;grid-template-columns:1fr 1fr;gap:10px'>${items.map(l=>`<button class='glass card' style='font:inherit;color:inherit;text-align:left;padding:8px' data-mk='open' data-id='${l.id}'>${l.media&&l.media[0]?`<img src="${pub(l.media[0])}" alt='' style='width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px'>`:''}<b>${esc(l.title)}</b><div>${naira(l.price_minor)}</div></button>`).join('')}</div>`:card('No products yet'))
    :tab==='Reviews'?(reviews.map(r=>card('\u2605'.repeat(r.rating)+' '+esc(r.body||''))).join('')||card('No reviews yet'))
    :card(`<p>${esc(info.about||'No description yet')}</p><p>${esc(info.location||'')}</p>`);
  box.innerHTML=`<div class='glass' style='height:130px;border-radius:20px'></div><div style='text-align:center'><div class='xs-av' style='width:88px;height:88px;border-radius:50%;margin:-44px auto 8px;background:#333a center/cover'></div><h2 style='margin:4px'>${esc(name)}</h2><div style='color:var(--mut)'>@${esc(prof.username||'')}</div><p>\u2606 ${stars} rating \u00b7 ${reviews.length} reviews</p>${id===me()?btn('Manage shop','dashboard'):btn(following?'Following':'Follow','follow')+btn('Message Seller','message',prof.display_name||prof.username)}</div><div style='display:flex;justify-content:space-around;margin:12px 0'>${['Products','Reviews','About'].map(t=>`<button class='fol' style='opacity:${t===tab?1:.5}' data-sn='tab' data-id='${t}'>${t}</button>`).join('')}</div>${body}`;
  if(prof.avatar_url&&!/["\\\s]/.test(prof.avatar_url))box.querySelector('.xs-av').style.backgroundImage='url("'+prof.avatar_url+'")';
}

/* ---- notifications ---- */
const TITLES={group_call:'started a group call',group_mention:'tagged you in a group',like:'liked your post',comment:'commented on your post',message:'sent you a message',message_request:'sent you a message request',friend_request:'sent you a friend request',friend_accept:'accepted your friend request',follow:'followed you',call:'is calling you',market_new_order:'placed an order',market_seller_pass:'Seller pass verified',wallet_deposit_successful:'Wallet deposit successful'};
const title=t=>TITLES[t]||(/^market_order_/.test(t)?'Order '+t.slice(13).replace(/_/g,' '):t.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()));
const system=t=>/^(market_seller_pass|wallet_)/.test(t);
let list=[],who={},picked=null;
async function names(ids){
  ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return;
  (await get('profiles?select=id,username,display_name&id=in.('+ids+')')).forEach(p=>who[p.id]=p.display_name||p.username);
}
const head=n=>system(n.notification_type)?`<b>${esc(title(n.notification_type))}</b>`:`<b>${esc(who[n.actor_id]||'Someone')}</b> ${esc(title(n.notification_type))}`;
async function loadList(){
  list=await get('notifications?select=*&recipient_id=eq.'+me()+'&order=created_at.desc&limit=100');
  await names(list.map(n=>n.actor_id));
  const box=$('xnt');if(!box)return;
  box.innerHTML=list.map((n,i)=>`<button class='glass card' style='display:block;width:100%;font:inherit;color:inherit;text-align:left;opacity:${n.read_at?.7:1}' data-sn='note' data-id='${i}'>${head(n)}<div style='color:var(--mut)'>${timeAgo(n.created_at)}</div></button>`).join('')||card('No notifications yet');
}
S.XtNotice=()=>later('xnd',async()=>{
  const n=picked,box=$('xnd');if(!box)return;if(!n){box.textContent='Open a notification from your list.';return}
  const t=n.notification_type,p=n.payload||{},name=who[n.actor_id]||'';
  let extra='',actions='';
  if(/^market_(new_order|order_)/.test(t)&&n.entity_id){
    const [o]=await get('market_orders?select=number,status,total_minor,method,buyer_id,seller_id,recipient,phone,address,market_order_items(title,qty)&id=eq.'+q(n.entity_id));
    if(o){extra=card(`<b>Order #${o.number}</b><p>${(o.market_order_items||[]).map(i=>esc(i.title)+' \u00d7 '+i.qty).join(', ')}</p><p>${naira(o.total_minor)} \u00b7 ${esc(o.method)} \u00b7 ${esc(o.status.replace(/_/g,' '))}</p><p>${esc(o.recipient)}, ${esc(o.phone)}, ${esc(o.address)}</p>`);
      actions=o.seller_id===me()?btn('Manage order','dashboard'):btn('Open wallet','wallet')}
  }else if(t==='market_seller_pass'){extra=card(p.ends_at?'Your pass is active until '+new Date(p.ends_at).toLocaleDateString():'Your pass is active');actions=btn('Seller dashboard','dashboard')}
  else if(/wallet/.test(t)){extra=card('Amount: '+naira(p.amount));actions=btn('Open wallet','wallet')}
  else if(/friend/.test(t))actions=btn('Friend requests','screen','FriendRequests');
  else if(/message_request/.test(t))actions=btn('Message requests','screen','MessageRequests');
  else if(/message|call/.test(t)&&name)actions=btn('Open chat','message',name);
  else if(/like|comment|repost|mention|reply/.test(t)&&n.entity_id&&/post|comment/.test(n.entity_type||'')){
    let post=n.entity_id;
    if(n.entity_type==='comment')post=((await get('comments?select=post_id&id=eq.'+q(post)))[0]||{}).post_id;
    const [x]=post?await get('posts?select=body,is_reel&id=eq.'+q(post)):[];
    if(x){extra=card(esc(x.body||'(photo or video)'));actions=btn('Open post',x.is_reel?'reel':'post',post)}
  }
  const msg=p.message||p.preview||p.body||p.text;
  box.innerHTML='<h3>Notification details</h3>'+card(`<div>${head(n)}</div><div style='color:var(--mut)'>${new Date(n.created_at).toLocaleString()}</div>${msg?`<p>${esc(String(msg))}</p>`:''}`)+extra+actions;
});

const ACT={
  shop:id=>openS('XtShop',0,id),tab:id=>{tab=id;draw()},
  follow:async()=>{
    if(shop.following)await XDB.rest('market_shop_follows?user_id=eq.'+me()+'&shop_id=eq.'+q(shop.id),'DELETE',undefined,'return=minimal');
    else await XDB.rest('market_shop_follows','POST',{user_id:me(),shop_id:shop.id},'return=minimal');
    shop.following=!shop.following;draw();
  },
  message:name=>chatOpen(name),
  dashboard:()=>openS('MyActivity',0,'seller'),wallet:()=>openS('XtWallet'),
  screen:id=>openS(id),post:id=>openS('Comments',0,id),reel:id=>openPostReel(id),
  note:async i=>{
    picked=list[+i];openS('XtNotice');
    if(!picked.read_at){picked.read_at=new Date().toISOString();await XDB.rest('notifications?id=eq.'+picked.id,'PATCH',{read_at:picked.read_at},'return=minimal')}
  }
};
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-sn]');if(!t)return;
  e.stopPropagation();
  try{await ACT[t.dataset.sn](t.dataset.id)}catch(x){say(x)}
},true);

/* the product page's shop card opens that seller's shop */
let seller=null;
const rest=XDB.rest;
XDB.rest=async function(path,...a){
  const r=await rest.call(XDB,path,...a);
  if(path.startsWith('market_listings?select=*&id=eq.')&&r[0])seller=r[0].seller_id;
  return r;
};
function patch(){
  const main=$('main');if(!main||!XDB.live())return;
  const av=document.querySelector('#xpd .av2');
  if(av&&seller&&!$('xpds'))av.closest('.card').insertAdjacentHTML('beforeend',"<div id='xpds'>"+btn('Visit shop','shop',seller)+'</div>');
  /* the built-in sample shop has no real products: show the real shops instead */
  if(!$('xshops')&&!$('xshop')&&main.textContent.includes('Your products')&&main.textContent.includes('Message Seller'))return openS('XtShops',1);
  if(/notif|alert/i.test(CUR)&&!$('xnt')){main.innerHTML="<div id='xnt'>Loading...</div>";loadList().catch(e=>{const b=$('xnt');if(b)b.textContent=e.message})}
}
new MutationObserver(patch).observe(document.body,{childList:true,subtree:true});
patch();
})();
