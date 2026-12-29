/* XDrop boxes. The server holds the money and enforces one claim per person. Also the shared dark form styles. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
const done=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));return r};
const why=e=>String(e.message||'Something went wrong').replace(/gift box|gift/gi,'XDrop');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const F='.xf input:not([type=checkbox]),.xf select,.xf textarea,body.xt-form .glass.card input:not([type=checkbox]):not([type=radio]),body.xt-form .glass.card select,body.xt-form .glass.card textarea';
const B='.xf button,body.xt-form .glass.card button';
document.head.appendChild(Object.assign(el('style'),{textContent:`
.xf.glass.card,body.xt-form .glass.card{background:#121823!important;color:#eef2f7!important;border:1px solid #2b3648!important;border-radius:14px!important;box-shadow:none!important;padding:16px!important;box-sizing:border-box}
${F}{display:block;width:100%;box-sizing:border-box;min-height:44px;padding:10px 12px;margin:0;font:inherit;background:#1d2635!important;color:#eef2f7!important;border:1px solid #34425a!important;border-radius:12px!important;outline:0}
.xf :focus,body.xt-form .glass.card :focus{border-color:#8fb0d9!important}
.xf ::placeholder,body.xt-form ::placeholder{color:#7f8ca3}
.xf :disabled,body.xt-form .glass.card :disabled{opacity:.45}
.xf label,body.xt-form .glass.card .fld label{display:block;color:#c5cfdd;font-size:13px;margin:12px 0 5px}
${B}{min-height:40px;padding:8px 14px;margin:10px 8px 0 0;background:transparent!important;color:#eef2f7!important;border:1px solid #44536d!important;border-radius:10px!important;box-shadow:none!important;font-weight:600}
.xf button.main,body.xt-form .glass.card button.btn{background:#dfe6f0!important;color:#121823!important;border-color:#dfe6f0!important}
.xf button.bad{color:#ff9a9a!important;border-color:#7d3b44!important}
.xf h4{margin:20px 0 4px;padding-top:14px;border-top:1px solid #2b3648;font-size:15px}
.xf small,.xf p.mu{color:#93a0b5}
.xf details>summary{cursor:pointer;margin-top:16px;padding-top:14px;border-top:1px solid #2b3648;font-weight:700}
.xf dl{display:grid;grid-template-columns:1fr auto;gap:6px 12px;margin:10px 0}.xf dd{margin:0;text-align:right;font-weight:700}
.xd-art{max-width:400px;margin:12px auto}.xd-art img{width:100%;display:block;border-radius:14px}
.xd-art.shake{animation:xdshake .12s linear infinite}.xd-art.burst{animation:xdburst .9s ease-out both}
.xd-bit{position:fixed;left:50%;top:42%;width:9px;height:14px;z-index:10000;pointer-events:none;animation:xdfly 1.5s cubic-bezier(.1,.7,.4,1) forwards}
.xd-win{font-size:34px;font-weight:800;color:#ffd36b;text-align:center;animation:xdpop .7s cubic-bezier(.2,1.6,.4,1) both}
@keyframes xdshake{0%,100%{transform:translateX(-5px) rotate(-3deg)}50%{transform:translateX(5px) rotate(3deg)}}
@keyframes xdburst{40%{transform:scale(1.15);filter:brightness(1.8)}}
@keyframes xdfly{to{transform:translate(var(--x),var(--y)) rotate(720deg);opacity:0}}
@keyframes xdpop{from{transform:scale(0);opacity:0}}
@media (prefers-reduced-motion:reduce){.xd-art,.xd-win{animation:none!important}.xd-bit{display:none}}`}));
function art(){
  const a=el('div','xd-art'),img=el('img');img.src='/xdrop.svg';img.alt='Open gift box filled with gold';a.append(img);return a;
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
  const card=el('div','glass card xf');card.style.cssText='width:100%;max-width:420px;max-height:92vh;overflow:auto';
  over.onclick=e=>{e.stopPropagation();if(e.target===over)over.remove()};over.append(card);document.body.append(over);return card;
}
const button=(box,label,run,cls)=>{const b=el('button',cls,label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(why(e))}b.disabled=false};box.append(b);return b};
const field=(box,label,tag,props)=>{const i=el(tag||'input');Object.assign(i,{autocomplete:'off'},props);const l=el('label','',label);l.append(i);box.append(l);return i};
const summary=(box,pairs)=>{const d=el('dl');pairs.forEach(([k,v])=>d.append(el('dt','',k),el('dd','',v)));box.append(d);return d};
const link=code=>location.origin+'/#gift='+code;

async function open(code,won){
  if(!XDB.live())return toast('Sign in to open this XDrop');
  const s=sheet();s.textContent='Loading...';
  try{
    const g=await rpc('gift_info',{p_code:code});s.textContent='';
    const box=art();
    s.append(el('h3','','XDrop from '+g.from),box,el('p','',g.note||''));
    s.append(el('p','mu',g.left<1?'Empty':g.expired?'Expired':g.left+' of '+g.shares+' left \u00b7 open before '+new Date(g.expires_at).toLocaleString()));
    if(won){box.classList.add('burst');s.append(el('div','xd-win',ngn(g.amount)),el('p','','Added to your wallet'));confetti()}
    else if(g.claimed)s.append(el('b','','You received '+ngn(g.amount)));
    else if(g.mine){s.append(el('small','','You sent this, so you cannot open it.'));button(s,'Share link',()=>share(code))}
    else if(g.left>0&&!g.expired)button(s,'Open XDrop',async()=>{
      box.classList.add('shake');
      try{await Promise.all([rpc('gift_claim',{p_code:code}),wait(900)])}finally{box.classList.remove('shake')}
      await open(code,true);
    },'main');
    button(s,'Close',()=>over.remove());
  }catch(e){s.textContent=why(e);button(s,'Close',()=>over.remove())}
}
async function share(code){
  if(navigator.share)return navigator.share({title:'XDrop',url:link(code)}).catch(()=>{});
  await navigator.clipboard.writeText(link(code));toast('XDrop link copied');
}
/* opened from a chat it is a sheet over that chat; everywhere else it is its own page */
function create(){
  if(!XDB.live())return toast('Sign in to send an XDrop');
  const conv=window.xtChatConv&&xtChatConv();
  if(conv&&CUR==='PrivateChat')return build(sheet(),conv,()=>over.remove());
  openS('SendXDrop');
}
S.SendXDrop=()=>{setTimeout(()=>{const box=$('xtdrop');if(!box)return;box.textContent='';
  if(!XDB.live())box.textContent='Sign in to send an XDrop.';else build(box,null,null)},30);return "<div id='xtdrop' class='glass card'></div>"};
function build(s,conv,close){
  const key=crypto.randomUUID(),form=el('div'),review=el('div');s.append(form,review);
  if(close)button(form,'\u00d7 Close',close);
  form.append(el('h3','','Create XDrop'),el('p','mu','Share money that others can claim, one claim per person.'),art());
  form.append(el('h4','','Distribution'));
  const people=field(form,'Number of recipients (1 to 500)','input',{type:'number',min:1,max:500,value:'1'});
  const each=field(form,'Amount per recipient (\u20a6)','input',{inputMode:'decimal',placeholder:'0.00'});
  const total=el('p','','');form.append(total);
  const sum=()=>{let t=0;try{t=kobo(each.value)*Number(people.value)}catch(e){}total.textContent='Total to reserve: '+ngn(t)};
  people.oninput=each.oninput=sum;sum();
  form.append(el('h4','','Expiry and refund'));
  const hours=field(form,'Return unclaimed money after','select');
  [[1,'1 hour'],[6,'6 hours'],[24,'24 hours'],[72,'3 days'],[168,'7 days'],[720,'30 days']].forEach(([v,l])=>hours.add(new Option(l,v,v===24,v===24)));
  form.append(el('p','mu','Anything not claimed by then goes back to your wallet.'));
  const note=field(form,'Message (optional)','input',{maxLength:140,placeholder:'Add a message'});
  form.append(el('h4','','Security'));
  const pin=field(form,'6-digit wallet PIN','input',{type:'password',inputMode:'numeric',maxLength:6,autocomplete:'new-password'});
  button(form,'Continue',()=>{
    const n=Number(people.value),per=kobo(each.value);
    if(!Number.isInteger(n)||n<1||n>500)throw new Error('Choose 1 to 500 people');
    if(!/^\d{6}$/.test(pin.value))throw new Error('Enter your 6-digit wallet PIN');
    form.hidden=true;review.textContent='';review.append(el('h3','','Confirm XDrop'));
    summary(review,[['Recipients',n],['Each gets',ngn(per)],['Total reserved',ngn(per*n)],['Returns after',hours.selectedOptions[0].text]]);
    button(review,'Create XDrop',async()=>{
      const r=done(await rpc('gift_create',{p_shares:n,p_per:per,p_hours:Number(hours.value),p_note:note.value.trim(),p_idempotency_key:key,p_pin:pin.value}));
      pin.value='';ready(r.code);
    },close?'main':'btn');
    button(review,'Back',()=>{review.textContent='';form.hidden=false});
  },close?'main':'btn');
  if(close)button(form,'Cancel',close);
  else form.querySelectorAll('input,select').forEach(i=>i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:6px 0 10px;border-radius:12px');
  function ready(code){
    const text='\ud83c\udf81 XDrop! Tap to open: '+link(code);
    s.textContent='';s.append(el('h3','','XDrop ready'),art(),el('p','',link(code)));
    if(conv)button(s,'Send in this chat',async()=>{await XDB.rest('messages','POST',{conversation_id:conv,sender_id:AUTH.uid(),kind:'text',body:text,client_message_id:crypto.randomUUID()},'return=minimal');over.remove();toast('XDrop sent')},'main');
    button(s,'Post on feed',async()=>{await XDB.createPost(text,'public',{status:'published',anonymous_mode:'none',is_reel:false});if(close)close();toast('XDrop posted');await XDB.loadFeed()});
    button(s,'Share link',()=>share(code));if(close)button(s,'Close',close);
  }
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
  const show=XDB.live()&&CUR==='HomeFeed';
  fab.style.display=show?'block':'none';
  document.body.classList.toggle('xt-form',CUR==='GroupInfo');
  if(linked&&XDB.live()){const c=linked;linked=null;open(c)}
},700);
/* view once */
document.head.appendChild(Object.assign(el('script'),{src:'once.js'}));
})();
