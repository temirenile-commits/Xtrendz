/* Long-press a chat message: edit, replace, delete for everyone (10 minutes) or delete for me (any time).
   Direct and group chats. The server enforces the time limit. */
(()=>{
const WINDOW=600000;
let cur=null,rows=new Map(),files=new Map(),hidden=new Set(),sig='',busy=false,held=0;
const conv=()=>{
  if(CUR!=='PrivateChat'||!XDB.live())return null;
  if(GR)return window.xtChatConv&&xtChatConv();
  const c=IB.find(c=>c.n===CN&&c.k!=='g');return c&&c.dbid||null;
};
async function refresh(){
  const c=conv();if(!c||busy)return;busy=true;
  try{
    const list=await XDB.rest('messages?select=id,sender_id,body,created_at,edited_at,deleted_at&conversation_id=eq.'+c+'&order=created_at.desc&limit=200');
    const ids=list.map(m=>m.id).join(',');
    const [atts,gone]=ids?await Promise.all([
      XDB.rest('message_attachments?select=message_id,storage_path,mime_type&message_id=in.('+ids+')'),
      XDB.rest('message_hidden?select=message_id&message_id=in.('+ids+')')]):[[],[]];
    if(c!==conv())return;
    rows=new Map(list.reverse().map(m=>[m.id,m]));files=new Map(atts.map(a=>[a.message_id,a]));hidden=new Set(gone.map(g=>g.message_id));
    const next=list.map(m=>[m.id,m.edited_at,m.deleted_at,(files.get(m.id)||{}).storage_path].join()).join(';');
    const changed=cur===c&&sig!==next;cur=c;sig=next;
    list.filter(m=>m.deleted_at).forEach(m=>{if(window.XtLocal)XtLocal.deleteForMe(m.id).catch(()=>{})});
    if(changed){await XDB.loadConversations();if(conv()===c)tl()}
  }catch(e){console.warn('[chat-actions]',e)}finally{busy=false}
}
const idAt=i=>{
  const chat=CV[CN]||[],m=chat[i];if(!m)return null;
  if(m.dbid)return m.dbid;
  return rows.size===chat.length?[...rows.keys()][i]:null;
};
function paint(){
  if(!conv()||cur!==conv())return;
  document.querySelectorAll('#tlx .mw').forEach((el,i)=>{
    const id=idAt(i),m=id&&rows.get(id);if(!m)return;
    if(hidden.has(id)){el.style.display='none';return}
    const b=el.querySelector('.bub')||el;
    if(m.deleted_at&&!b.dataset.gone){b.dataset.gone=1;b.textContent='This message was deleted';b.style.fontStyle='italic';b.style.opacity='.7'}
  });
}
const close=()=>{const s=$('xtacts');if(s)s.remove()};
async function after(){close();sig='';await refresh();await XDB.loadConversations();tl()}
function open(i){
  const id=idAt(i),m=id&&rows.get(id);
  if(!m)return toast('Still sending. Try again in a moment');
  close();
  const mine=m.sender_id===AUTH.uid(),recent=mine&&!m.deleted_at&&Date.now()-Date.parse(m.created_at)<WINDOW,file=files.get(id);
  const back=document.createElement('div');back.id='xtacts';back.style.cssText='position:fixed;inset:0;z-index:9000;background:#0007;display:flex;align-items:flex-end';
  const sheet=document.createElement('div');sheet.className='glass card';sheet.style.cssText='width:100%;margin:0;padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px))';
  const add=(label,run)=>{const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=label;b.style.cssText='width:100%;padding:13px;margin-top:8px';
    b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong');close()}};sheet.append(b)};
  if(recent&&m.body)add('Edit message',async()=>{const t=prompt('Edit message',m.body);if(t===null||t.trim()===m.body)return close();await XDB.rest('rpc/message_edit','POST',{p_id:id,p_text:t});await after()});
  if(recent&&file&&/^(image|video)\//.test(file.mime_type))add('Replace photo or video',async()=>{
    const pick=document.createElement('input');pick.type='file';pick.accept='image/*,video/*';
    pick.onchange=async()=>{const f=pick.files[0];if(!f)return;try{toast('Uploading...');const row=await XDB.uploadFile('message-attachments',f,'message',id,'private');
      await XDB.rest('rpc/message_replace_media','POST',{p_id:id,p_media:row.id,p_name:f.name});await after()}catch(e){toast(e.message||'Could not replace it')}};
    pick.click();close()});
  if(recent)add('Delete for everyone',async()=>{if(!confirm('Delete this for everyone?'))return close();await XDB.rest('rpc/message_delete_everyone','POST',{p_id:id});await after()});
  add('Delete for me',async()=>{if(!confirm('Delete this for you only?'))return close();
    await XDB.rest('message_hidden?on_conflict=user_id,message_id','POST',{message_id:id,user_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal');
    hidden.add(id);if(window.XtLocal)XtLocal.deleteForMe(id).catch(()=>{});close();paint()});
  add('Cancel',async()=>close());
  back.onclick=e=>{if(e.target===back&&Date.now()-held>600)close()};back.append(sheet);document.body.append(back);
}
const bubble=t=>t&&t.closest&&t.closest('#tlx .mw');
const hold=el=>{if($('xtacts')||!conv())return;held=Date.now();open([...document.querySelectorAll('#tlx .mw')].indexOf(el))};
let timer=0,from=null;
document.addEventListener('touchstart',e=>{const el=bubble(e.target);clearTimeout(timer);if(!el)return;from=e.touches[0];timer=setTimeout(()=>hold(el),500)},{passive:true});
document.addEventListener('touchmove',e=>{if(from&&Math.hypot(e.touches[0].clientX-from.clientX,e.touches[0].clientY-from.clientY)>10)clearTimeout(timer)},{passive:true});
['touchend','touchcancel'].forEach(t=>document.addEventListener(t,()=>clearTimeout(timer)));
window.addEventListener('contextmenu',e=>{const el=bubble(e.target);if(el){e.preventDefault();clearTimeout(timer);hold(el)}},true);
/* lifting the finger after a long press must not also open a photo */
window.addEventListener('click',e=>{if(Date.now()-held<600&&bubble(e.target)){e.preventDefault();e.stopImmediatePropagation()}},true);
setInterval(()=>{if(!document.hidden)refresh()},4000);
setInterval(paint,400);
})();
