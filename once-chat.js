/* View once and XDrop inside chats: never fall through to the public feed; XDrop is not allowed in one-to-one chats;
   view once shows as a "1" bubble and opens with reply and reactions underneath. Loads after chat-actions.js. */
(()=>{
const inChat=()=>CUR==='PrivateChat'||!!$('cIx');
const chatId=()=>{
  if(GR&&window.xtChatConv&&xtChatConv())return xtChatConv();
  const c=IB.find(c=>c.n===CN&&(GR?c.k==='g':c.k!=='g'));return c&&c.dbid||null;
};
let fromChat=false,made=null;

/* wrap the two hidden buttons that once.js and gift.js open their forms from */
function wrap(label,xdrop){
  const b=document.querySelector('button[aria-label="'+label+'"]');
  if(!b||b.dataset.safe||!b.onclick)return;b.dataset.safe=1;
  const run=b.onclick;
  b.onclick=e=>{
    fromChat=inChat();
    if(!fromChat)return run.call(b,e);
    if(xdrop&&!GR)return toast('XDrop can only be sent to a group or posted on the public feed');
    const id=chatId();
    if(!id)return toast('Send a normal message in this chat first, then try again');
    const keep=window.xtChatConv;window.xtChatConv=()=>id;
    try{run.call(b,e)}finally{window.xtChatConv=keep}
  };
}
setInterval(()=>{
  wrap('Send view once',false);wrap('Send an XDrop',true);
  if(inChat()&&!GR)document.querySelectorAll('#xtquick button').forEach(b=>{if(b.textContent.includes('XDrop'))b.style.display='none'});
},300);
/* a form opened from a chat offers no "Post on feed" */
new MutationObserver(()=>{
  if(!fromChat||!inChat())return;
  document.querySelectorAll('.xf button').forEach(b=>{if(b.textContent==='Post on feed')b.remove()});
}).observe(document.body,{childList:true,subtree:true});

/* note the kind and size so the bubble can say Photo, Video or Text */
const rest=XDB.rest;
XDB.rest=function(path,method,body,...more){
  if(path==='rpc/once_create'&&body)made={kind:body.p_kind==='image'?'photo':body.p_kind,size:body.p_kind==='text'?0:Math.round(body.p_content.length*.75/1024)};
  if(path==='messages'&&method==='POST'&&body&&made&&/View once\. Tap to open:/.test(body.body)){
    body={...body,body:body.body.replace('View once.','View once '+made.kind+(made.size?' ('+made.size+' kB)':'')+'.')};made=null;
  }
  return rest.call(XDB,path,method,body,...more);
};

const SEEN='xt-once-seen';
const seen=()=>{try{return JSON.parse(localStorage.getItem(SEEN))||[]}catch(e){return []}};
const remember=id=>{try{localStorage.setItem(SEEN,JSON.stringify([...seen(),id].slice(-500)))}catch(e){}};
const icon=down=>"<svg width='30' height='30' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'><path d='M12 3a9 9 0 0 0 0 18'/><path d='M12 3a9 9 0 0 1 0 18' stroke-dasharray='.1 4.6'/><path d='"+(down?'M12 8v8m-3-3 3 3 3-3':'M10.5 9.5 12.5 8v8')+"'/></svg>";
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xvo{display:inline-flex;align-items:center;gap:10px;cursor:pointer;min-width:120px;padding:4px 2px;vertical-align:middle;font-size:17px}
.xvo.in svg{color:#7c5cff}.xvo small{display:block;font-size:12px;opacity:.65}.xvo.gone{opacity:.55}
#xvov{position:fixed;inset:0;z-index:9999;background:#000;color:#fff;display:flex;flex-direction:column;padding:calc(10px + env(safe-area-inset-top,0px)) 12px calc(10px + env(safe-area-inset-bottom,0px));-webkit-user-select:none;user-select:none}
#xvov .body{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto}#xvov img,#xvov video{max-width:100%;max-height:100%}#xvov p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:21px}
#xvov button{background:#222a;border:0;color:#fff;border-radius:99px;min-width:44px;min-height:44px;font-size:20px;cursor:pointer}
#xvov .row{display:flex;gap:8px;justify-content:center;margin-top:8px}#xvov input{flex:1;min-width:0;border-radius:99px;border:1px solid #444;background:#151515;color:#fff;padding:0 16px;font-size:16px;-webkit-user-select:text;user-select:text}`}));

const RX=/[^<>\s]{0,4}\s*View once(?: (photo|video|text))?(?: \((\d+ kB)\))?\. Tap to open: (?:<a\b[^>]*>)?[^<\s]*#once=([0-9a-f-]{36})(?:<\/a>)?/;
const draw=window.bub;
window.bub=function(x,i,...a){
  return draw.call(this,x,i,...a).replace(RX,(all,kind,size,id)=>{
    const gone=seen().includes(id),name=kind?kind[0].toUpperCase()+kind.slice(1):'View once';
    return "<span class='xvo"+(x.me?'':' in')+(gone?' gone':'')+"' data-vo='"+id+"' data-i='"+i+"' data-mine='"+(x.me?1:'')+"'>"+icon(!x.me&&!gone&&(kind==='photo'||kind==='video'))+'<span>'+(gone?'Opened':name)+(size&&!x.me&&!gone?'<small>'+size+'</small>':'')+'</span></span>';
  });
};

async function view(chip){
  const id=chip.dataset.vo,message=((CV[CN]||[])[+chip.dataset.i]||{}).dbid,conv=chatId();
  const r=await XDB.rest('rpc/once_open','POST',{p_id:id});
  remember(id);tl();
  const v=document.createElement('div');v.id='xvov';v.oncontextmenu=e=>e.preventDefault();
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
  const top=el('div'),close=el('button','','\u2715'),body=el('div','body');close.onclick=()=>v.remove();top.append(close);
  const media=el(r.kind==='image'?'img':r.kind==='video'?'video':'p');
  if(r.kind==='text')media.textContent=r.content;else{media.src=r.content;media.draggable=false;
    if(r.kind==='video'){media.controls=true;media.autoplay=true;media.playsInline=true;media.setAttribute('controlsList','nodownload');media.disablePictureInPicture=true}}
  body.append(media);
  const send=async text=>{
    if(!text||!conv)return;
    await XDB.rest('messages','POST',{conversation_id:conv,sender_id:AUTH.uid(),kind:'text',body:text,reply_to_id:message||null,client_message_id:crypto.randomUUID()},'return=minimal');
    v.remove();toast('Sent');await XDB.loadConversations();tl();
  };
  const safe=text=>send(text).catch(e=>toast(e.message||'Could not send'));
  const reacts=el('div','row');['\u2764\ufe0f','\ud83d\ude02','\ud83d\ude2e','\ud83d\ude22','\ud83d\udd25','\ud83d\udc4d'].forEach(m=>{const b=el('button','',m);b.onclick=()=>safe(m);reacts.append(b)});
  const reply=el('div','row'),input=el('input'),go=el('button','','\u27a4');input.placeholder='Reply';input.maxLength=2000;
  go.onclick=()=>safe(input.value.trim());input.onkeydown=e=>{if(e.key==='Enter')go.onclick()};reply.append(input,go);
  v.append(top,body,reacts,reply);document.body.append(v);
}
window.addEventListener('click',e=>{
  const chip=e.target.closest&&e.target.closest('.xvo');if(!chip)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(chip.dataset.mine)return toast('You sent this. Only others can view it');
  if(chip.classList.contains('gone'))return toast('You already viewed this');
  view(chip).catch(x=>{if(/already viewed|no longer/i.test(x.message)){remember(chip.dataset.vo);tl()}toast(x.message||'Could not open')});
},true);
/* do not leave a view once item on screen when the app is put away */
document.addEventListener('visibilitychange',()=>{const v=$('xvov');if(document.hidden&&v)v.remove()});
if(CUR==='PrivateChat')tl();
})();
