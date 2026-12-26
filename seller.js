/* Seller dashboard, styled like the shop page. Loaded last. */
(()=>{
const me=()=>AUTH.uid(),get=p=>XDB.rest(p),say=e=>toast((e&&e.message)||'Something went wrong');
const CATS=['Fashion','Phones','Beauty','Home','Gaming','Books','Groceries','Art'];
const naira=k=>'\u20a6'+(Number(k||0)/100).toLocaleString();
const pub=p=>SB.url+'/storage/v1/object/public/marketplace-media/'+p.split('/').map(encodeURIComponent).join('/');
const css=document.createElement('style');
css.textContent=`#xsd{overflow-wrap:anywhere}#xsd .cov{height:150px;border-radius:20px}#xsd .ava{width:88px;height:88px;border-radius:50%;margin:-44px auto 8px;background:#333a center/cover;border:3px solid #0006}
#xsd .mid{text-align:center}#xsd button{font:inherit}#xsd .tabs2{display:grid;grid-template-columns:repeat(4,1fr);margin:14px 0;border-bottom:1px solid #8884}#xsd .tabs2 button{background:none;border:0;border-bottom:3px solid transparent;color:var(--mut);padding:12px 0}#xsd .tabs2 button.on{color:inherit;border-color:currentColor;font-weight:700}
#xsd .stat{display:grid;grid-template-columns:1fr 1fr;gap:8px}#xsd .stat .glass{text-align:center}#xsd .stat b{display:block;font-size:20px}#xsd .item{display:flex;gap:12px}#xsd .pic{width:72px;height:72px;flex:none;border-radius:12px;background:#8883 center/cover}
#xsd input,#xsd textarea,#xsd select{width:100%;box-sizing:border-box}`;
document.head.appendChild(css);
let tab='Overview',edit=null,D=null,sellerNow=false;

async function status(){
  const [roles,pass]=await Promise.all([get('user_roles?select=role&user_id=eq.'+me()),get('market_seller_passes?select=ends_at&user_id=eq.'+me()+'&ends_at=gt.'+new Date().toISOString()+'&order=ends_at.desc&limit=1')]);
  const s={role:roles.some(r=>r.role==='seller'),ends:pass[0]&&pass[0].ends_at};s.ok=!!(s.role||s.ends);sellerNow=s.ok;return s;
}

const activity=S.MyActivity;
S.MyActivity=key=>{
  if(key!=='seller')return activity(key);
  setTimeout(()=>load().catch(e=>{const b=$('xsd');if(b)b.innerHTML=`<p>${esc(e.message||'Could not load')}</p><button class='fol' data-sd='retry'>Try again</button>`}),30);
  return "<div id='xsd'><p class='mid'>Loading your dashboard...</p></div>";
};

async function load(){
  const s=await status();
  if(!s.ok){const b=$('xsd');if(b)b.outerHTML=activity('seller');return}
  const u=me();
  const [shop,items,orders,prof,fans]=await Promise.all([
    get('market_shops?select=name,about,location,delivery_by&owner_id=eq.'+u),
    get('market_listings?select=*&seller_id=eq.'+u+'&status=neq.removed&order=created_at.desc&limit=100'),
    get('market_orders?select=id,number,status,total_minor,fee_minor,recipient,phone,address,method,market_order_items(title,qty)&seller_id=eq.'+u+'&order=created_at.desc&limit=50'),
    get('profiles?select=username,avatar_url&id=eq.'+u),
    get('market_shop_follows?select=user_id&shop_id=eq.'+u+'&limit=1000').catch(()=>null)]);
  D={s,shop:shop[0]||{},items,orders,prof:prof[0]||{},fans};draw();
}

const card=h=>`<div class='glass card'>${h}</div>`;
const act=(label,a,id,v)=>`<button class='fol' style='margin:4px 4px 0 0' data-sd='${a}' data-id='${id||''}' data-v='${v||''}'>${label}</button>`;
const field=(label,html)=>`<div class='fld'><label>${label}</label>${html}</div>`;
const input=(id,v,extra)=>`<input id='${id}' value="${esc(String(v??''))}" ${extra||''}>`;
const options=(list,v)=>list.map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('');

function form(){
  const p=edit.id?D.items.find(i=>i.id===edit.id):{};
  return card(`<b>${edit.id?'Edit product':'Add product'}</b>`+field('Name',input('sdT',p.title,"maxlength='60'"))+field('Price (\u20a6, at least 100)',input('sdP',p.price_minor?p.price_minor/100:'',"type='number' min='100'"))+field('Stock',input('sdS',p.stock??1,"type='number' min='0'"))+field('Category',`<select id='sdC'>${options(CATS,p.category)}</select>`)+field('Your delivery fee (\u20a6)',input('sdF',(p.delivery_fee_minor||0)/100,"type='number' min='0'"))+field('Description',`<textarea id='sdD' rows='4' maxlength='2000'>${esc(p.description||'')}</textarea>`)+field('Photos, up to 8'+(edit.id?' (leave empty to keep current)':''),"<input id='sdM' type='file' accept='image/*' multiple>")+act('Save product','save')+act('Cancel','cancel'));
}
const product=p=>card(`<div class='item'><div class='pic' ${p.media&&p.media[0]?`style='background-image:url("${pub(p.media[0])}")'`:''}></div><div><b>${esc(p.title)}</b><div>${naira(p.price_minor)} \u00b7 ${p.stock} in stock</div><small style='color:var(--mut)'>${{pending:'Waiting for approval',approved:'Live in the Market',rejected:'Rejected'+(p.note?': '+esc(p.note):'')}[p.status]||p.status}</small></div></div>`+act('Edit','edit',p.id)+act('Remove','remove',p.id));
const NEXT={paid:[['Start processing','processing'],['Mark dispatched','dispatched'],['Cancel order','cancel']],processing:[['Mark dispatched','dispatched'],['Cancel order','cancel']],dispatched:[['Out for delivery','out_for_delivery'],['Mark delivered','delivered']],out_for_delivery:[['Mark delivered','delivered']],delivered:[['Claim payment','claim']]};
const order=o=>card(`<b>Order #${o.number}</b> \u00b7 ${esc(o.status.replace(/_/g,' '))}<div>${(o.market_order_items||[]).map(i=>esc(i.title)+' \u00d7 '+i.qty).join(', ')}</div><div>${naira(o.total_minor)} \u00b7 ${esc(o.method)}</div><small style='color:var(--mut)'>${esc(o.recipient)}, ${esc(o.phone)}, ${esc(o.address)}</small><div>${(NEXT[o.status]||[]).map(([l,a])=>act(l,'order',o.id,a)).join('')}</div>`);

function draw(){
  const box=$('xsd');if(!box||!D)return;
  const {s,shop,items,orders,prof,fans}=D,name=shop.name||'My Shop',open=orders.filter(o=>!['completed','cancelled','refunded'].includes(o.status));
  const earned=orders.filter(o=>o.status==='completed').reduce((n,o)=>n+o.total_minor-o.fee_minor,0);
  let body;
  if(edit)body=form();
  else if(tab==='Overview')body=`<div class='stat'>${[['Products',items.length],['Live',items.filter(i=>i.status==='approved').length],['Open orders',open.length],['Earned',naira(earned)]].map(([k,v])=>card(`<b>${v}</b>${k}`)).join('')}</div>`+act('Add product','add')+act('View Market','market')+(open.length?open.slice(0,3).map(order).join(''):card('No open orders'));
  else if(tab==='Products')body=act('Add product','add')+(items.map(product).join('')||card('No products yet'));
  else if(tab==='Orders')body=orders.map(order).join('')||card('No orders yet');
  else body=card(field('Shop name',input('sdN',name,"maxlength='60'"))+field('About',`<textarea id='sdA' rows='3'>${esc(shop.about||'')}</textarea>`)+field('Location',input('sdL',shop.location))+field('Who delivers',`<select id='sdB'>${['app','own'].map(o=>`<option value='${o}' ${shop.delivery_by===o?'selected':''}>${o==='app'?'Xtrend delivery':'I deliver'}</option>`).join('')}</select>`)+act('Save shop','shop'));
  box.innerHTML=`<div class='glass cov'></div><div class='ava'></div><div class='mid'><h2 style='margin:4px'>${esc(name)}</h2><div style='color:var(--mut)'>@${esc(prof.username||'')}</div><p>\u2713 Seller pass verified${s.ends?' \u00b7 until '+new Date(s.ends).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):''}</p>${fans?`<p><b>${fans.length}</b> followers</p>`:''}</div><div class='tabs2'>${['Overview','Products','Orders','Settings'].map(t=>`<button class='${t===tab?'on':''}' data-sd='tab' data-v='${t}'>${t}</button>`).join('')}</div>${body}`;
  if(prof.avatar_url&&!/["\\\s]/.test(prof.avatar_url))box.querySelector('.ava').style.backgroundImage='url("'+prof.avatar_url+'")';
}

async function upload(file){
  const path=me()+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+((file.type.split('/')[1]||'jpg').replace(/\W/g,''));
  const r=await fetch(SB.url+'/storage/v1/object/marketplace-media/'+path,{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':file.type},body:file});
  if(!r.ok)throw new Error('Photo upload failed. Try a smaller image.');
  return path;
}
const rpc=(f,b)=>XDB.rest('rpc/'+f,'POST',b);
const ACT={
  tab:(id,v)=>{tab=v;edit=null;draw()},
  add:()=>{edit={};draw()},edit:id=>{edit={id};draw()},cancel:()=>{edit=null;draw()},
  market:()=>openS('MarketHome'),retry:load,
  save:async()=>{
    const old=edit.id?D.items.find(i=>i.id===edit.id):{};
    const title=$('sdT').value.trim(),price=Math.round(+$('sdP').value*100);
    if(title.length<3)return toast('The name needs at least 3 characters');
    if(price<10000)return toast('The price must be at least \u20a6100');
    const files=[...$('sdM').files].slice(0,8);
    toast('Saving...');
    const media=files.length?await Promise.all(files.map(upload)):(old.media||[]);
    await rpc('market_save_listing',{p_id:edit.id||null,p_title:title,p_description:$('sdD').value,p_price_minor:price,p_category:$('sdC').value,p_stock:Math.max(0,parseInt($('sdS').value,10)||0),p_delivery_fee_minor:Math.round((+$('sdF').value||0)*100),p_variants:old.variants||{},p_media:media});
    edit=null;tab='Products';toast('Product saved');await load();
  },
  remove:async id=>{if(!confirm('Remove this product from your shop?'))return;await rpc('market_remove_listing',{p_id:id});toast('Removed');await load()},
  order:async(id,v)=>{if(v==='cancel'&&!confirm('Cancel this order and return the money to the buyer?'))return;await rpc('market_order_action',{p_order:id,p_action:v,p_note:''});toast('Order updated');await load()},
  shop:async()=>{
    const name=$('sdN').value.trim();if(name.length<3)return toast('The shop name needs at least 3 characters');
    await XDB.rest('market_shops?on_conflict=owner_id','POST',{owner_id:me(),name,about:$('sdA').value.trim(),location:$('sdL').value.trim(),delivery_by:$('sdB').value},'resolution=merge-duplicates,return=minimal');
    toast('Shop saved');await load();
  }
};
let busy=false;
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-sd]');if(!t)return;
  e.stopPropagation();if(busy)return;busy=true;
  try{await ACT[t.dataset.sd](t.dataset.id,t.dataset.v)}catch(x){say(x)}finally{busy=false}
},true);

/* after a pass purchase, go straight to the dashboard */
const rest=XDB.rest;
XDB.rest=async function(path,...a){
  const r=await rest.call(XDB,path,...a);
  if(path==='rpc/market_buy_seller_pass'&&r&&r.ok){sellerNow=true;tab='Overview';setTimeout(()=>{toast('Seller pass verified');openS('MyActivity',1,'seller')},300)}
  return r;
};
/* while a pass is active, the pass purchase page opens the dashboard instead */
let last=0;
new MutationObserver(()=>{
  if(!sellerNow||Date.now()-last<2000||CUR==='MyActivity')return;
  if([...document.querySelectorAll('button')].some(b=>/^(buy|get|activate)\b.{0,25}\bpass\b/i.test(b.textContent.trim()))){last=Date.now();openS('MyActivity',1,'seller')}
}).observe(document.body,{childList:true,subtree:true});
if(XDB.live())status().catch(e=>console.warn(e));
/* redraw if the old seller page is already open */
if($('xthub')&&/Seller pass: active/.test($('xthub').textContent))openS('MyActivity',1,'seller');
})();
