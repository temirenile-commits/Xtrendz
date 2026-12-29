/* Paid and subscriber-only creator content on the app's Creator, Plans, Exclusive and Studio pages.
   The server releases content only to people who paid. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const button=(box,label,run,cls='fol')=>{const b=el('button',cls,label);b.type='button';b.style.margin='6px 6px 0 0';b.style.padding='10px 18px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b);return b};
const card=(box,title)=>{const c=el('div','glass card');if(title)c.append(el('b','',title));box.append(c);return c};
const field=(box,hint,type)=>{const i=el(type==='area'?'textarea':type==='select'?'select':'input');if(type&&type!=='area'&&type!=='select')i.type=type;if(hint){i.placeholder=hint;i.setAttribute('aria-label',hint)}i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border-radius:12px';box.append(i);return i};
const head=(box,text)=>{const d=el('div','mh2');d.append(el('b','',text));box.append(d)};
const failed=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '))};
let serial=0;
const holder=draw=>{const id='xtpg'+(++serial);setTimeout(async function run(){const box=$(id);if(!box)return;
  if(!XDB.live()){box.textContent='';card(box).append(el('p','','Sign in to see this page.'));return}
  const next=el('div');try{await draw(next,run);box.textContent='';box.append(...next.childNodes)}catch(e){box.textContent='';const c=card(box);c.append(el('p','',e.message||'Could not load'));button(c,'Retry',run)}},30);
  return "<div id='"+id+"'><div class='glass card' style='text-align:center'>Loading...</div></div>"};

const naira=v=>{const n=Math.round(Number(v)*100);if(!(n>0))throw new Error('Enter a price in naira');return n};
async function shrink(file){
  const img=await createImageBitmap(file),k=Math.min(1,1280/Math.max(img.width,img.height)),c=el('canvas');
  c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75);
}
const face=(box,who)=>{const u=el('div','u');u.style.margin='0';const av=el('div','av');av.style.background=g(who.username.length);const t=el('div');t.append(el('b','',who.name),el('span','','@'+who.username));u.append(av,t);box.append(u)};
/* the creators who have something to show */
async function directory(box){
  const d=await rpc('creator_overview');
  if(!d.creators.length)card(box).append(el('p','','No creator has posted exclusive content yet.'));
  d.creators.forEach(c=>{const row=card(box);row.style.cursor='pointer';face(row,c);row.onclick=()=>openS('ExclusiveContent',0,c.id)});
  button(box,d.can_sell?'Open your creator studio':'Want to sell content? Get verified',()=>d.can_sell?openS('CreatorStudio'):openS('MyActivity',0,'creator'));
}
function buyer(box,id,pin,redraw){
  return (item,price)=>{const key=crypto.randomUUID();return async()=>{
    if(!/^\d{6}$/.test(pin.value))throw new Error('Enter your 6-digit wallet PIN');
    if(!confirm('Pay '+ngn(price)+' from your wallet?'))return;
    failed(await rpc('creator_buy',{p_creator:id,p_item:item,p_idempotency_key:key,p_pin:pin.value,p_expected:price}));
    toast('Unlocked');await redraw()}};
}
async function content(box,id,redraw){
  const own=id===AUTH.uid();
  const [d,o]=await Promise.all([rpc('creator_page',{p_creator:id}),rpc('creator_overview')]);
  const who=own?null:o.creators.find(c=>c.id===id);
  if(who)face(card(box),who);else if(own)head(box,'My content');
  let pin=null;
  if(!own){
    const c=card(box);
    if(d.subscribed_until)c.append(el('p','','Subscribed until '+new Date(d.subscribed_until).toLocaleDateString()));
    else if(d.price)c.append(el('p','','Subscribe to unlock subscriber posts: '+ngn(d.price)+' for 30 days.'));
    pin=field(c,'Your 6-digit wallet PIN','password');pin.inputMode='numeric';pin.maxLength=6;pin.autocomplete='new-password';
    if(d.price&&!d.subscribed_until)button(c,'Subscribe \u00b7 '+ngn(d.price),buyer(box,id,pin,redraw)(null,d.price),'btn');
  }
  const buy=pin&&buyer(box,id,pin,redraw);
  d.items.forEach(i=>{
    const c=card(box,i.title);c.append(el('small','',i.kind==='paid'?' \u00b7 Paid '+ngn(i.price):' \u00b7 Subscribers'));
    if(i.open){
      const text=el('p','',i.body);text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';c.append(text);
      (i.images||[]).forEach(src=>{const img=el('img');img.src=src;img.style.cssText='width:100%;border-radius:12px;margin-top:6px';img.oncontextmenu=e=>e.preventDefault();c.append(img)});
    }else{c.append(el('p','','\ud83d\udd12 Locked'));if(i.kind==='paid'&&buy)button(c,'Unlock \u00b7 '+ngn(i.price),buy(i.id,i.price))}
    if(own)button(c,'Remove',async()=>{if(!confirm('Remove this content?'))return;await rpc('creator_save',{p_action:'remove',p:{id:i.id}});await redraw()});
  });
  if(!d.items.length)card(box).append(el('p','','Nothing here yet.'));
}
const view=a=>holder((box,redraw)=>a?content(box,String(a),redraw):directory(box));
S.CreatorProfile=view;S.ExclusiveContent=view;S.SubscriptionPlans=view;
S.CreatorStudio=()=>holder(async(box,redraw)=>{
  const d=await rpc('creator_overview');
  if(d.can_sell){
    const s=el('div');s.innerHTML=st([['Subscribers',d.subscribers],['Purchases',d.purchases],['Subscriptions',ngn(d.sub_revenue)],['Paid content',ngn(d.paid_revenue)]]);box.append(s);
    const c=card(box);c.append(el('p','','Money goes straight to your wallet. '+(d.price?'Your subscription: '+ngn(d.price)+' for 30 days.':'No subscription price set.')));
    button(c,'Set subscription price',async()=>{const v=prompt('Price in naira for 30 days');if(!v)return;await rpc('creator_save',{p_action:'plan',p:{price_kobo:naira(v)}});await redraw()});
    button(c,'My content',()=>openS('ExclusiveContent',0,AUTH.uid()));
    head(box,'Publish exclusive content');
    const f=card(box),title=field(f,'Title'),body=field(f,'Your content','area');body.rows=6;
    const files=field(f,'','file');files.accept='image/*';files.multiple=true;files.setAttribute('aria-label','Pictures, up to 4');
    const price=field(f,'Price in naira (leave empty for subscribers only)');price.inputMode='decimal';
    button(f,'Publish',async()=>{
      const images=await Promise.all([...files.files].slice(0,4).map(shrink)),paid=price.value.trim();
      await rpc('creator_save',{p_action:'item',p:{kind:paid?'paid':'subscribers',title:title.value,body:body.value,images,price_kobo:paid?naira(paid):null}});
      toast('Published');await redraw();
    },'btn');
  }else{const c=card(box);c.append(el('p','','Verified creators can sell content here.'));button(c,'Get verified',()=>openS('MyActivity',0,'creator'),'btn')}
  if(d.super){
    const c=card(box,'Super admin');c.append(el('p','',d.fee==null?'Set the commission to open creator sales.':'Platform commission: '+d.fee+'%'));
    button(c,'Set commission',async()=>{const v=prompt('Commission percent (0 to 90)',d.fee==null?'':d.fee);if(v===null||!v.trim())return;await rpc('creator_save',{p_action:'fee',p:{percent:Number(v)}});await redraw()});
  }
});
/* a link on a creator's profile to their exclusive content */
let list=null,at=0;
setInterval(async()=>{
  if(!XDB.live()||CUR!=='PersonProfile')return;
  const slot=$('xtrel');if(!slot||slot.dataset.ex)return;slot.dataset.ex=1;
  try{
    if(!list||Date.now()-at>60000){list=(await rpc('creator_overview')).creators;at=Date.now()}
    const c=list.find(c=>c.name===slot.dataset.n||c.username===slot.dataset.n);
    if(c&&slot.isConnected)button(slot.parentElement,'\ud83d\udd12 Exclusive content',()=>openS('ExclusiveContent',0,c.id));
  }catch(e){console.warn(e)}
},800);
})();
