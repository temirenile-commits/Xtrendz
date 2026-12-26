/* Mystery gift boxes. The server holds the money and enforces one claim per person. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
const done=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));return r};
let over;
function sheet(){
  if(over)over.remove();over=el('div');over.style.cssText='position:fixed;inset:0;z-index:9999;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px';
  const card=el('div','glass card');card.style.cssText='width:100%;max-width:420px;max-height:90vh;overflow:auto;background:#12151d;color:#fff';
  over.onclick=e=>{e.stopPropagation();if(e.target===over)over.remove()};over.append(card);document.body.append(over);return card;
}
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='8px 8px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b);return b};
const input=(box,label,type,value)=>{const i=el('input');i.type=type||'text';i.value=value||'';i.autocomplete='off';i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;border-radius:12px';box.append(el('small','',label),i);return i};
const link=code=>location.origin+'/#gift='+code;

async function open(code){
  if(!XDB.live())return toast('Sign in to open this gift');
  const s=sheet();s.textContent='Loading...';
  try{
    const g=await rpc('gift_info',{p_code:code});s.textContent='';
    s.append(el('h3','','\ud83c\udf81 Mystery gift from '+g.from),el('p','',g.note||''));
    const state=g.left<1?'Empty':g.expired?'Expired':g.left+' of '+g.shares+' left \u00b7 open before '+new Date(g.expires_at).toLocaleString();
    s.append(el('p','',state));
    if(g.claimed)s.append(el('b','','You received '+ngn(g.amount)));
    else if(g.mine){s.append(el('small','','You sent this, so you cannot open it.'));button(s,'Share link',()=>share(code))}
    else if(g.left>0&&!g.expired)button(s,'Open gift',async()=>{const r=await rpc('gift_claim',{p_code:code});await open(code);toast('You received '+ngn(r.amount))});
    button(s,'Close',()=>over.remove());
  }catch(e){s.textContent=e.message||'Could not load this gift';button(s,'Close',()=>over.remove())}
}
async function share(code){
  if(navigator.share)return navigator.share({title:'Mystery gift',url:link(code)}).catch(()=>{});
  await navigator.clipboard.writeText(link(code));toast('Gift link copied');
}
function create(){
  if(!XDB.live())return toast('Sign in to send a gift');
  const conv=window.xtChatConv&&xtChatConv(),s=sheet(),key=crypto.randomUUID();
  s.append(el('h3','','\ud83c\udf81 Send a mystery gift'));
  const people=input(s,'How many people can open it','number','1'),each=input(s,'Amount each person gets (naira)'),hours=input(s,'Return unclaimed money after (hours)','number','24'),note=input(s,'Message (optional)'),pin=input(s,'Your 6-digit wallet PIN','password');
  button(s,'Create gift',async()=>{
    const r=done(await rpc('gift_create',{p_shares:Number(people.value),p_per:kobo(each.value),p_hours:Number(hours.value),p_note:note.value.trim(),p_idempotency_key:key,p_pin:pin.value}));
    const text='\ud83c\udf81 Mystery gift! Tap to open: '+link(r.code);
    s.textContent='';s.append(el('h3','','Gift box ready'),el('p','',link(r.code)));
    if(conv)button(s,'Send in this chat',async()=>{await XDB.rest('messages','POST',{conversation_id:conv,sender_id:AUTH.uid(),kind:'text',body:text,client_message_id:crypto.randomUUID()},'return=minimal');over.remove();toast('Gift sent')});
    button(s,'Post on feed',async()=>{await XDB.createPost(text,'public',{status:'published',anonymous_mode:'none',is_reel:false});over.remove();toast('Gift posted');await XDB.loadFeed()});
    button(s,'Share link',()=>share(r.code));button(s,'Close',()=>over.remove());
  });
  button(s,'Cancel',()=>over.remove());
}

/* a tap on any short text holding a gift link opens the box */
window.addEventListener('click',e=>{
  if(over&&over.contains(e.target))return;
  for(let n=e.target,i=0;n&&n!==document.body&&i<3;n=n.parentElement,i++){
    const t=n.textContent||'',m=t.length<400&&t.match(/#gift=([a-f0-9]{32})/);
    if(m){e.preventDefault();e.stopPropagation();return open(m[1])}
  }
},true);

const fab=el('button','fol','\ud83c\udf81');fab.setAttribute('aria-label','Send a mystery gift');
fab.style.cssText='position:fixed;right:10px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:700;width:46px;height:46px;border-radius:50%;padding:0;font-size:22px;display:none';
fab.onclick=create;document.body.append(fab);
let linked=(location.hash.match(/#gift=([a-f0-9]{32})/)||[])[1];
setInterval(()=>{
  const show=XDB.live()&&((window.xtChatConv&&xtChatConv())||CUR==='HomeFeed'||CUR==='XtWallet');
  fab.style.display=show?'block':'none';
  if(linked&&XDB.live()){const c=linked;linked=null;open(c)}
},700);
})();
