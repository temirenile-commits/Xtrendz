/* View once text, photos and videos. The server hands each item out once per person. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
let over;
const close=()=>{if(over)over.remove();over=null};
function sheet(){
  close();over=el('div');over.style.cssText='position:fixed;inset:0;z-index:9999;background:#000e;display:flex;align-items:center;justify-content:center;padding:16px';
  const card=el('div','glass card');card.style.cssText='width:100%;max-width:480px;max-height:92vh;overflow:auto;background:#0b0d12;color:#fff;-webkit-user-select:none;user-select:none';
  over.oncontextmenu=e=>e.preventDefault();over.onclick=e=>e.stopPropagation();over.append(card);document.body.append(over);return card;
}
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='8px 8px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b);return b};
const read=file=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(new Error('Could not read the file'));r.readAsDataURL(file)});
async function pack(file){
  if(/^video\//.test(file.type)){if(file.size>4e6)throw new Error('Choose a video under 4 MB');return ['video',await read(file)]}
  if(!/^image\//.test(file.type))throw new Error('Choose a photo or video');
  const img=await createImageBitmap(file),k=Math.min(1,1280/Math.max(img.width,img.height)),c=el('canvas');
  c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return ['image',c.toDataURL('image/jpeg',.8)];
}
function create(){
  if(!XDB.live())return toast('Sign in first');
  const conv=(window.xtChatConv&&xtChatConv())||null,s=sheet();
  const text=el('textarea'),file=el('input');text.rows=4;text.maxLength=4000;text.placeholder='Type a view once message';text.style.cssText='width:100%;box-sizing:border-box;border-radius:12px;padding:11px';
  file.type='file';file.accept='image/*,video/*';
  s.append(el('h3','','View once'),text,el('p','','or choose a photo or a short video'),file,el('small','','Screenshots cannot be blocked.'),el('br'));
  button(s,conv?'Send in this chat':'Post on feed',async()=>{
    const [kind,content]=file.files[0]?await pack(file.files[0]):['text',text.value.trim()];
    if(!content)throw new Error('Write something or choose a file');
    const id=await rpc('once_create',{p_kind:kind,p_content:content,p_conversation:conv});
    const body='\ud83d\udc41 View once. Tap to open: '+location.origin+'/#once='+id;
    if(conv)await XDB.rest('messages','POST',{conversation_id:conv,sender_id:AUTH.uid(),kind:'text',body,client_message_id:crypto.randomUUID()},'return=minimal');
    else{await XDB.createPost(body,'public',{status:'published',anonymous_mode:'none',is_reel:false});await XDB.loadFeed()}
    close();toast('Sent as view once');
  });
  button(s,'Cancel',close);
}
function open(id){
  if(!XDB.live())return toast('Sign in to view');
  const s=sheet();s.append(el('h3','','View once'),el('p','','You can open this one time only.'));
  button(s,'View now',async()=>{
    const r=await rpc('once_open',{p_id:id});s.textContent='';
    let node;
    if(r.kind==='text'){node=el('p','',r.content);node.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;font-size:18px'}
    else{node=el(r.kind==='video'?'video':'img');node.src=r.content;node.style.cssText='width:100%;max-height:70vh;object-fit:contain';node.draggable=false;
      if(r.kind==='video'){node.controls=true;node.autoplay=true;node.playsInline=true;node.setAttribute('controlsList','nodownload');node.disablePictureInPicture=true}}
    s.append(node);button(s,'Done',close);
  });
  button(s,'Not now',close);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&over&&over.querySelector('img,video,p'))close()});
window.addEventListener('click',e=>{
  if(over&&over.contains(e.target))return;
  for(let n=e.target,i=0;n&&n!==document.body&&i<3;n=n.parentElement,i++){
    const t=n.textContent||'',m=t.length<400&&t.match(/#once=([0-9a-f-]{36})/);
    if(m){e.preventDefault();e.stopPropagation();return open(m[1])}
  }
},true);
/* group admins switch view once on or off */
function section(){
  if(!window.xtGroupSections)return setTimeout(section,500);
  xtGroupSections.push(async(g,conv,s)=>{
    const box=el('div');s.append(box);
    const paint=async set=>{
      const o=await rpc('once_group',{p_conversation:conv,p_set:set});if(!o)return;
      box.textContent='';box.append(el('b','','View once'),el('p','',o.on?'Members can send view once messages.':'Admins have turned view once off.'));
      if(o.admin)button(box,o.on?'Turn view once off':'Allow view once',()=>paint(!o.on));
    };
    paint(null).catch(e=>console.warn(e));
  });
}
section();
const fab=el('button','fol','1\ufe0f\u20e3');fab.setAttribute('aria-label','Send view once');
fab.style.cssText='position:fixed;right:10px;bottom:calc(204px + env(safe-area-inset-bottom));z-index:700;width:46px;height:46px;border-radius:50%;padding:0;font-size:22px;display:none';
fab.onclick=create;document.body.append(fab);
setInterval(()=>{fab.style.display=XDB.live()&&((window.xtChatConv&&xtChatConv())||CUR==='HomeFeed')?'block':'none'},700);
const linked=(location.hash.match(/#once=([0-9a-f-]{36})/)||[])[1];
if(linked){const t=setInterval(()=>{if(XDB.live()){clearInterval(t);open(linked)}},700)}
})();
