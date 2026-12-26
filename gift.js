/* XDrop boxes. The server holds the money and enforces one claim per person. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
const done=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));return r};
const why=e=>String(e.message||'Something went wrong').replace(/gift box|gift/gi,'XDrop');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
document.head.appendChild(Object.assign(el('style'),{textContent:`
.xd-art{position:relative;width:200px;height:200px;margin:14px auto;border-radius:26px;animation:xdfloat 3s ease-in-out infinite,xdglow 2.2s ease-in-out infinite}
.xd-art img{width:100%;height:100%;object-fit:cover;border-radius:26px;display:block}
.xd-art.plain{width:110px;height:200px;border-radius:60px;border:3px solid #e8b94f;background:radial-gradient(circle,#fff3c4 0 12px,#e8b94f 18px,#1a1409 60px,#000)}
.xd-art.shake{animation:xdshake .12s linear infinite}.xd-art.burst{animation:xdburst .9s ease-out both,xdglow 1s infinite}
.xd-bit{position:fixed;left:50%;top:42%;width:9px;height:14px;z-index:10000;pointer-events:none;animation:xdfly 1.5s cubic-bezier(.1,.7,.4,1) forwards}
.xd-win{font-size:34px;font-weight:800;color:#ffd36b;text-align:center;animation:xdpop .7s cubic-bezier(.2,1.6,.4,1) both}
@keyframes xdfloat{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-12px) rotate(3deg)}}
@keyframes xdglow{0%,100%{box-shadow:0 0 14px #e8b94f44}50%{box-shadow:0 0 42px #e8b94faa}}
@keyframes xdshake{0%,100%{transform:translateX(-5px) rotate(-5deg)}50%{transform:translateX(5px) rotate(5deg)}}
@keyframes xdburst{0%{transform:scale(1)}40%{transform:scale(1.3) rotate(8deg);filter:brightness(2.2)}100%{transform:scale(1)}}
@keyframes xdfly{to{transform:translate(var(--x),var(--y)) rotate(720deg);opacity:0}}
@keyframes xdpop{from{transform:scale(0);opacity:0}}
@media (prefers-reduced-motion:reduce){.xd-art,.xd-win{animation:none!important}.xd-bit{display:none}}`}));
function art(){
  const a=el('div','xd-art'),img=el('img');img.src='/xdrop.png';img.alt='XDrop box';
  img.onerror=()=>{img.remove();a.classList.add('plain')};a.append(img);return a;
}
function confetti(){
  const colors=['#ffd36b','#10c454','#ff5c8a','#5cc8ff','#fff'];
  for(let i=0;i<70;i++){
    const p=el('i','xd-bit'),angle=Math.random()*Math.PI*2,far=90+Math.random()*260;
    p.style.background=colors[i%5];p.style.setProperty('--x',Math.cos(angle)*far+'px');p.style.setProperty('--y',Math.sin(angle)*far+120+'px');
    document.body.append(p);setTimeout(()=>p.remove(),1600);
  }
  if(navigator.vibrate)navigator.vibrate([60,40,120]);
}
let over;
function sheet(){
  if(over)over.remove();over=el('div');over.style.cssText='position:fixed;inset:0;z-index:9999;background:#000d;display:flex;align-items:center;justify-content:center;padding:16px';
  const card=el('div','glass card');card.style.cssText='width:100%;max-width:420px;max-height:92vh;overflow:auto;background:#0b0d12;color:#fff';
  over.onclick=e=>{e.stopPropagation();if(e.target===over)over.remove()};over.append(card);document.body.append(over);return card;
}
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='8px 8px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(why(e))}b.disabled=false};box.append(b);return b};
const input=(box,label,type,value)=>{const i=el('input');i.type=type||'text';i.value=value||'';i.autocomplete='off';i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;border-radius:12px';box.append(el('small','',label),i);return i};
const link=code=>location.origin+'/#gift='+code;

async function open(code,won){
  if(!XDB.live())return toast('Sign in to open this XDrop');
  const s=sheet();s.textContent='Loading...';
  try{
    const g=await rpc('gift_info',{p_code:code});s.textContent='';
    const box=art();
    s.append(el('h3','','XDrop from '+g.from),box,el('p','',g.note||''));
    s.append(el('p','',g.left<1?'Empty':g.expired?'Expired':g.left+' of '+g.shares+' left \u00b7 open before '+new Date(g.expires_at).toLocaleString()));
    if(won){box.classList.add('burst');s.append(el('div','xd-win','\ud83c\udf89 '+ngn(g.amount)),el('p','','Added to your wallet'));confetti()}
    else if(g.claimed)s.append(el('b','','You received '+ngn(g.amount)));
    else if(g.mine){s.append(el('small','','You sent this, so you cannot open it.'));button(s,'Share link',()=>share(code))}
    else if(g.left>0&&!g.expired)button(s,'Open XDrop',async()=>{
      box.classList.add('shake');
      try{await Promise.all([rpc('gift_claim',{p_code:code}),wait(900)])}finally{box.classList.remove('shake')}
      await open(code,true);
    });
    button(s,'Close',()=>over.remove());
  }catch(e){s.textContent=why(e);button(s,'Close',()=>over.remove())}
}
async function share(code){
  if(navigator.share)return navigator.share({title:'XDrop',url:link(code)}).catch(()=>{});
  await navigator.clipboard.writeText(link(code));toast('XDrop link copied');
}
function create(){
  if(!XDB.live())return toast('Sign in to send an XDrop');
  const conv=window.xtChatConv&&xtChatConv(),s=sheet(),key=crypto.randomUUID();
  s.append(el('h3','','Send an XDrop'),art());
  const people=input(s,'How many people can open it','number','1'),each=input(s,'Amount each person gets (naira)'),hours=input(s,'Return unclaimed money after (hours)','number','24'),note=input(s,'Message (optional)'),pin=input(s,'Your 6-digit wallet PIN','password');
  button(s,'Create XDrop',async()=>{
    const r=done(await rpc('gift_create',{p_shares:Number(people.value),p_per:kobo(each.value),p_hours:Number(hours.value),p_note:note.value.trim(),p_idempotency_key:key,p_pin:pin.value}));
    const text='\ud83c\udf81 XDrop! Tap to open: '+link(r.code);
    s.textContent='';s.append(el('h3','','XDrop ready'),art(),el('p','',link(r.code)));
    if(conv)button(s,'Send in this chat',async()=>{await XDB.rest('messages','POST',{conversation_id:conv,sender_id:AUTH.uid(),kind:'text',body:text,client_message_id:crypto.randomUUID()},'return=minimal');over.remove();toast('XDrop sent')});
    button(s,'Post on feed',async()=>{await XDB.createPost(text,'public',{status:'published',anonymous_mode:'none',is_reel:false});over.remove();toast('XDrop posted');await XDB.loadFeed()});
    button(s,'Share link',()=>share(r.code));button(s,'Close',()=>over.remove());
  });
  button(s,'Cancel',()=>over.remove());
}

/* a tap on any short text holding an XDrop link opens the box */
window.addEventListener('click',e=>{
  if(over&&over.contains(e.target))return;
  for(let n=e.target,i=0;n&&n!==document.body&&i<3;n=n.parentElement,i++){
    const t=n.textContent||'',m=t.length<400&&t.match(/#gift=([a-f0-9]{32})/);
    if(m){e.preventDefault();e.stopPropagation();return open(m[1])}
  }
},true);

const fab=el('button','fol','\ud83c\udf81');fab.setAttribute('aria-label','Send an XDrop');
fab.style.cssText='position:fixed;right:10px;bottom:calc(150px + env(safe-area-inset-bottom));z-index:700;width:46px;height:46px;border-radius:50%;padding:0;font-size:22px;display:none';
fab.onclick=create;document.body.append(fab);
let linked=(location.hash.match(/#gift=([a-f0-9]{32})/)||[])[1];
setInterval(()=>{
  const show=XDB.live()&&((window.xtChatConv&&xtChatConv())||CUR==='HomeFeed'||CUR==='XtWallet');
  fab.style.display=show?'block':'none';
  if(linked&&XDB.live()){const c=linked;linked=null;open(c)}
},700);
/* view once */
document.head.appendChild(Object.assign(el('script'),{src:'once.js'}));
})();
