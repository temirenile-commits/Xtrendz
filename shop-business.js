/* Seller shop: swipe tabs, shop photo, business messages kept apart from personal chats. Loads after shop-notify.js. */
(()=>{
const get=p=>XDB.rest(p),q=encodeURIComponent,me=()=>AUTH.uid();
const naira=k=>'\u20a6'+((k||0)/100).toLocaleString();
const pub=p=>SB.url+'/storage/v1/object/public/marketplace-media/'+p.split('/').map(q).join('/');
const say=e=>toast((e&&e.message)||'Something went wrong');
const card=h=>`<div class='glass card'>${h}</div>`,btn=(t,a)=>`<button class='fol' style='margin:4px' data-sb='${a}'>${t}</button>`;
const later=(id,f)=>{setTimeout(()=>f().catch(e=>{const b=$(id);if(b)b.textContent=e.message||'Could not load'}),30);return `<div id='${id}'>Loading...</div>`};
const css=document.createElement('style');
css.textContent=`.sbt{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid #8884;margin:12px 0}.sbt button{font:inherit;color:var(--mut);background:none;border:0;border-bottom:3px solid transparent;padding:12px 0}.sbt button.on{color:inherit;border-color:currentColor;font-weight:600}
.sbw{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;align-items:flex-start}.sbw>div{flex:0 0 100%;min-width:0;box-sizing:border-box;scroll-snap-align:start;scroll-snap-stop:always}
.sbg{display:grid;grid-template-columns:1fr 1fr;gap:10px}.sbg button{font:inherit;color:inherit;text-align:left;padding:8px}.sbg img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}
.sbav{width:88px;height:88px;border-radius:50%;margin:-44px auto 8px;background:#445 center/cover;display:flex;align-items:center;justify-content:center;font-size:32px;color:#fff}`;
document.head.appendChild(css);
const photo=(el,u)=>{if(el&&u&&!/["\\\s]/.test(u)){el.textContent='';el.style.background='center/cover url("'+u+'")'}};
let S0=null;

const grid=a=>a.length?`<div class='sbg'>${a.map(l=>`<button class='glass card' data-mk='open' data-id='${l.id}'>${l.media&&l.media[0]?`<img src="${pub(l.media[0])}" alt=''>`:''}<b>${esc(l.title)}</b><div>${naira(l.price_minor)}</div></button>`).join('')}</div>`:card('No products yet');
S.XtShop=id=>later('xshop',async()=>{
  const [items,shops,prof,follows]=await Promise.all([
    get('market_listings?select=id,title,price_minor,media&status=eq.approved&seller_id=eq.'+q(id)+'&order=created_at.desc'),
    get('market_shops?select=name,about,location,avatar_url&owner_id=eq.'+q(id)),
    get('profiles?select=username,display_name&id=eq.'+q(id)),
    get('market_shop_follows?select=user_id&shop_id=eq.'+q(id)+'&user_id=eq.'+me())]);
  const reviews=items.length?await get('market_reviews?select=rating,body&listing_id=in.('+items.map(i=>i.id)+')&limit=200'):[];
  const info=shops[0]||{},p=prof[0]||{};
  S0={id,items,info,p,reviews,following:follows.length>0,name:info.name||(p.display_name||p.username||'Seller')+"'s shop"};
  draw();
});
function draw(){
  const box=$('xshop');if(!box||!S0)return;
  const {id,items,info,p,reviews,following,name}=S0,mine=id===me();
  const stars=reviews.length?(reviews.reduce((n,r)=>n+r.rating,0)/reviews.length).toFixed(1):'0';
  const pages=[grid(items.slice(0,4)),
    `<div class='inp' style='margin:0 0 10px'><input id='sbq' placeholder='Search this shop'></div><div id='sbp'>${grid(items)}</div>`,
    reviews.map(r=>card('\u2605'.repeat(r.rating)+' '+esc(r.body||''))).join('')||card('No reviews yet'),
    card(`<p>${esc(info.about||'No description yet')}</p><p>${esc(info.location||'')}</p>`)];
  box.innerHTML=`<div class='glass' style='height:130px;border-radius:20px'></div><div style='text-align:center'><div class='sbav'>${esc(name[0].toUpperCase())}</div><h2 style='margin:4px'>${esc(name)}</h2><div style='color:var(--mut)'>@${esc(p.username||'')}</div><p>\u2606 ${stars} rating \u00b7 ${reviews.length} reviews</p>`
    +(mine?`<label class='fol' style='margin:4px;display:inline-block'>Change shop photo<input type='file' id='sbf' accept='image/*' hidden></label>`+btn('Business inbox','inbox')+btn('Manage shop','manage'):btn(following?'Following':'Follow','follow')+btn('Message Seller','msg'))
    +`</div><div class='sbt'>${['Shop','Products','Reviews','About'].map((t,i)=>`<button class='${i?'':'on'}' data-sb='tab' data-id='${i}'>${t}</button>`).join('')}</div><div class='sbw'>${pages.map(h=>`<div>${h}</div>`).join('')}</div>`;
  photo(box.querySelector('.sbav'),info.avatar_url);
  const w=box.querySelector('.sbw'),tabs=box.querySelectorAll('.sbt button');
  const sync=()=>{const i=Math.round(w.scrollLeft/(w.clientWidth||1));tabs.forEach((b,j)=>b.classList.toggle('on',i===j));if(w.children[i])w.style.height=w.children[i].offsetHeight+'px'};
  w.onscroll=sync;setTimeout(sync,50);w.addEventListener('load',sync,true);
  $('sbq').oninput=e=>{$('sbp').innerHTML=grid(items.filter(l=>l.title.toLowerCase().includes(e.target.value.trim().toLowerCase())));sync()};
  const f=$('sbf');if(f)f.onchange=()=>upload(f.files[0]).catch(say);
}
async function upload(file){
  if(!file)return;if(!/^image\//.test(file.type))return toast('Choose a photo');
  toast('Uploading...');
  const url=await XDB.mediaUrl(await XDB.uploadFile('profile-avatars',file,'avatar',null,'public'));
  let r=await XDB.rest('market_shops?owner_id=eq.'+me(),'PATCH',{avatar_url:url});
  if(!r||!r.length)r=await XDB.rest('market_shops','POST',{owner_id:me(),name:S0.name.slice(0,60),avatar_url:url});
  S0.info.avatar_url=url;draw();toast('Shop photo updated');
}

/* ---- business messages ---- */
let chat=null,timer=0;
const openChat=(shop,buyer)=>openS('XtShopChat',0,shop+':'+buyer);
S.XtShopChat=key=>{
  const [shop,buyer]=String(key).split(':');chat={shop,buyer,n:-1};
  clearInterval(timer);timer=setInterval(()=>{if(!$('sbl'))return clearInterval(timer);load().catch(()=>{})},4000);
  setTimeout(()=>load().catch(say),30);
  return `<h3 id='sbh'>Business chat</h3><div id='sbl'>Loading...</div><div class='inp'><input id='sbi' maxlength='2000' placeholder='Write a message'><button class='btn' data-sb='send'>Send</button></div>`;
};
async function load(){
  const c=chat,other=c.shop===me()?c.buyer:c.shop;
  const [rows,who]=await Promise.all([
    get('market_shop_messages?select=sender_id,body,created_at&shop_id=eq.'+q(c.shop)+'&buyer_id=eq.'+q(c.buyer)+'&order=created_at.desc&limit=200'),
    c.shop===me()?get('profiles?select=display_name,username&id=eq.'+q(other)):get('market_shops?select=name&owner_id=eq.'+q(other))]);
  const box=$('sbl');if(!box||c!==chat||rows.length===c.n)return;c.n=rows.length;
  const w=who[0]||{};$('sbh').textContent=w.name||w.display_name||w.username||'Business chat';
  box.innerHTML=rows.reverse().map(m=>`<div class='glass card' style='margin:6px 0;${m.sender_id===me()?'margin-left:15%':'margin-right:15%'}'><div style='white-space:pre-wrap;overflow-wrap:anywhere'>${esc(m.body)}</div><small style='color:var(--mut)'>${timeAgo(m.created_at)}</small></div>`).join('')||card('Ask the seller about a product');
  box.lastElementChild.scrollIntoView({block:'nearest'});
}
S.XtShopInbox=()=>later('sbx',async()=>{
  const rows=await get('market_shop_messages?select=shop_id,buyer_id,body,created_at&order=created_at.desc&limit=500');
  const seen={};rows.forEach(r=>seen[r.shop_id+':'+r.buyer_id]=seen[r.shop_id+':'+r.buyer_id]||r);
  const list=Object.values(seen),sell=list.map(r=>r.shop_id),buy=list.map(r=>r.buyer_id);
  const [people,shops]=list.length?await Promise.all([get('profiles?select=id,username,display_name&id=in.('+buy+')'),get('market_shops?select=owner_id,name&owner_id=in.('+sell+')')]):[[],[]];
  const box=$('sbx');if(!box)return;
  box.innerHTML=list.map(r=>{const mine=r.shop_id===me(),p=people.find(x=>x.id===r.buyer_id)||{},s=shops.find(x=>x.owner_id===r.shop_id)||{};
    return `<div class='glass row' style='cursor:pointer' data-sb='open' data-id='${r.shop_id}:${r.buyer_id}'><div class='m'><b>${esc(mine?p.display_name||p.username||'Buyer':s.name||'Shop')}</b><small>${mine?'Your shop':'You asked'} \u00b7 ${esc(r.body.slice(0,60))}</small></div></div>`}).join('')||card('No business messages yet');
});
const chats=SEC.find(s=>s.id==='chats');chats.t.push(['XtShopInbox','Business']);OWN.chats+=' XtShopChat';

const ACT={
  tab:i=>{const w=document.querySelector('#xshop .sbw');w.scrollTo({left:i*w.clientWidth,behavior:'smooth'})},
  follow:async()=>{
    if(S0.following)await XDB.rest('market_shop_follows?user_id=eq.'+me()+'&shop_id=eq.'+q(S0.id),'DELETE',undefined,'return=minimal');
    else await XDB.rest('market_shop_follows','POST',{user_id:me(),shop_id:S0.id},'return=minimal');
    S0.following=!S0.following;draw();
  },
  msg:()=>openChat(S0.id,me()),inbox:()=>openS('XtShopInbox'),manage:()=>openS('MyActivity',0,'seller'),
  open:k=>openChat(...k.split(':')),
  send:async()=>{
    const i=$('sbi'),body=i.value.trim();if(!body)return;i.value='';
    try{await XDB.rest('market_shop_messages','POST',{shop_id:chat.shop,buyer_id:chat.buyer,sender_id:me(),body},'return=minimal');await load()}
    catch(e){i.value=body;throw e}
  }
};
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-sb]');if(!t)return;
  e.stopPropagation();
  try{await ACT[t.dataset.sb](t.dataset.id)}catch(x){say(x)}
},true);
/* a shop inquiry alert leads to the business inbox */
new MutationObserver(()=>{const b=$('xnd');if(b&&!b.querySelector('[data-sb]')&&b.textContent.includes('Shop inquiry'))b.insertAdjacentHTML('beforeend',btn('Open business inbox','inbox'))}).observe(document.body,{childList:true,subtree:true});
})();
