/* Paid and subscriber-only creator content. The server releases it only to people who paid. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(k/100);
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='6px 6px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b)};
const field=(box,hint,type)=>{const i=el(type==='area'?'textarea':'input');if(type&&type!=='area')i.type=type;i.placeholder=hint;i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border-radius:12px';box.append(i);return i};
const naira=v=>{const n=Math.round(Number(v)*100);if(!(n>0))throw new Error('Enter a price in naira');return n};
async function shrink(file){
  const img=await createImageBitmap(file),k=Math.min(1,1280/Math.max(img.width,img.height)),c=el('canvas');
  c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75);
}
let card,over;
function shell(){
  if(over)over.remove();over=el('div');card=el('div','glass card');
  over.style.cssText='position:fixed;inset:0;z-index:9980;background:#000c;display:flex;align-items:center;justify-content:center;padding:14px';
  card.style.cssText='width:100%;max-width:460px;max-height:92vh;overflow:auto;background:#10131b;color:#fff';
  over.append(card);document.body.append(over);
}
const screen=async draw=>{card.textContent='Loading...';try{await draw()}catch(e){card.textContent=e.message||'Could not load';button(card,'Close',()=>over.remove())}};

const home=()=>screen(async()=>{
  const d=await rpc('creator_overview');card.textContent='';card.append(el('h3','','Exclusive content'));
  if(!d.creators.length)card.append(el('p','','No creator has posted exclusive content yet.'));
  d.creators.forEach(c=>button(card,c.name+' @'+c.username,()=>page(c)));
  if(d.can_sell){
    card.append(el('hr'),el('b','','Your creator dashboard'),el('p','','Subscribers: '+d.subscribers+' \u00b7 Purchases: '+d.purchases),
      el('p','','Subscription earnings: '+ngn(d.sub_revenue)+' \u00b7 Paid content earnings: '+ngn(d.paid_revenue)+'. Money goes straight to your wallet.'),
      el('p','',d.price?'Your subscription: '+ngn(d.price)+' for 30 days':'No subscription price set.'));
    button(card,'Set subscription price',async()=>{const v=prompt('Price in naira for 30 days');if(!v)return;await rpc('creator_save',{p_action:'plan',p:{price_kobo:naira(v)}});await home()});
    button(card,'Publish exclusive content',compose);
    button(card,'My content',()=>page({id:AUTH.uid(),name:'My content',mine:true}));
  }else card.append(el('p','','Verified creators can sell content here.'));
  if(d.super){
    card.append(el('hr'),el('p','',d.fee==null?'Set the commission to open creator sales.':'Platform commission: '+d.fee+'%'));
    button(card,'Set commission',async()=>{const v=prompt('Commission percent (0 to 90)',d.fee==null?'':d.fee);if(v===null||!v.trim())return;await rpc('creator_save',{p_action:'fee',p:{percent:Number(v)}});await home()});
  }
  button(card,'Close',()=>over.remove());
});

const page=c=>screen(async()=>{
  const d=await rpc('creator_page',{p_creator:c.id});card.textContent='';card.append(el('h3','',c.name));
  const pin=c.mine?null:field(card,'Your 6-digit wallet PIN','password');
  const buy=(item,price)=>{const key=crypto.randomUUID();return async()=>{
    if(!confirm('Pay '+ngn(price)+' from your wallet?'))return;
    const r=await rpc('creator_buy',{p_creator:c.id,p_item:item,p_idempotency_key:key,p_pin:pin.value,p_expected:price});
    if(r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));
    toast('Unlocked');await page(c)}};
  if(!c.mine){
    if(d.subscribed_until)card.append(el('p','','Subscribed until '+new Date(d.subscribed_until).toLocaleDateString()));
    else if(d.price)button(card,'Subscribe \u00b7 '+ngn(d.price)+' / 30 days',buy(null,d.price));
  }
  d.items.forEach(i=>{
    const box=el('div','glass card');box.append(el('b','',i.title),el('small','',i.kind==='paid'?' \u00b7 Paid '+ngn(i.price):' \u00b7 Subscribers'));
    if(i.open){
      const text=el('p','',i.body);text.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';box.append(text);
      (i.images||[]).forEach(src=>{const img=el('img');img.src=src;img.style.cssText='width:100%;border-radius:12px;margin-top:6px';img.oncontextmenu=e=>e.preventDefault();box.append(img)});
    }else{box.append(el('p','','\ud83d\udd12 Locked'));if(i.kind==='paid')button(box,'Unlock \u00b7 '+ngn(i.price),buy(i.id,i.price))}
    if(c.mine)button(box,'Remove',async()=>{if(!confirm('Remove this content?'))return;await rpc('creator_save',{p_action:'remove',p:{id:i.id}});await page(c)});
    card.append(box);
  });
  if(!d.items.length)card.append(el('p','','Nothing here yet.'));
  button(card,'Back',home);
});

function compose(){
  card.textContent='';card.append(el('h3','','New exclusive content'));
  const title=field(card,'Title'),body=field(card,'Your content','area');body.rows=6;
  const files=field(card,'','file');files.accept='image/*';files.multiple=true;
  const price=field(card,'Price in naira (leave empty for subscribers only)');price.inputMode='decimal';
  button(card,'Publish',async()=>{
    const images=await Promise.all([...files.files].slice(0,4).map(shrink)),paid=price.value.trim();
    await rpc('creator_save',{p_action:'item',p:{kind:paid?'paid':'subscribers',title:title.value,body:body.value,images,price_kobo:paid?naira(paid):null}});
    toast('Published');await home();
  });
  button(card,'Cancel',home);
}

const go=el('button','fol','\ud83d\udd12 Exclusive');
go.style.cssText='position:fixed;right:12px;bottom:calc(240px + env(safe-area-inset-bottom));z-index:690;padding:10px 14px;display:none';
go.onclick=()=>{shell();home()};document.body.append(go);
setInterval(()=>{go.style.display=XDB.live()&&/^(Settings|MyProfile|PersonProfile)$/.test(String(CUR))?'block':'none'},800);
})();
