/* Chat: swipe a message right to reply; replies are saved and shown as a quote box. */
(()=>{
const css=document.createElement('style');
css.textContent=`#tlx .mw{touch-action:pan-y}
.rp.xq{display:block;opacity:1;border:0;border-left:4px solid #fff;border-radius:10px;background:#0003;padding:8px 10px;margin-bottom:6px;min-width:130px;max-height:64px;overflow:hidden}
.th .rp.xq{border-left-color:#8b5cf6}.rp.xq b{display:block}.rp.xq span{opacity:.65}`;
document.head.appendChild(css);
let rows=[],names={},pending=null;const queued=new Map();
const rest=XDB.rest;
XDB.rest=async function(path,method,body,...more){
  if(path.startsWith('messages?select=id,conversation_id'))path=path.replace('select=id,','select=id,reply_to_id,');
  if(path==='messages'&&method==='POST'&&body&&queued.has(body.body)){body={...body,reply_to_id:queued.get(body.body)};queued.delete(body.body)}
  const r=await rest.call(XDB,path,method,body,...more);
  if(path.startsWith('messages?select=id,reply_to_id'))rows=r;
  if(path.startsWith('conversation_members?select=conversation_id,user_id'))r.forEach(m=>names[m.user_id]=m.profiles&&(m.profiles.display_name||m.profiles.username));
  return r;
};
const load=XDB.loadConversations;
XDB.loadConversations=async function(...a){
  const out=await load.apply(XDB,a);
  IB.forEach(c=>{
    const list=rows.filter(m=>m.conversation_id===c.dbid).sort((x,y)=>new Date(x.created_at)-new Date(y.created_at)),chat=CV[c.n];
    if(!chat||chat.length!==list.length)return;
    list.forEach((m,i)=>{chat[i].dbid=m.id;chat[i].by=c.k==='g'&&!chat[i].me?esc(names[m.sender_id]||'Member'):chat[i].by;
      const at=m.reply_to_id?list.findIndex(x=>x.id===m.reply_to_id):-1;if(at>=0)chat[i].rep=at});
  });
  return out;
};
const sendRest=XDB.sendMessage;
XDB.sendMessage=function(name,text,...a){if(pending){queued.set(text,pending);pending=null}return sendRest.call(XDB,name,text,...a)};
const sendChat=window.cSend;
window.cSend=function(...a){
  const q=RP>=0&&ED<0?CV[CN][RP]:null;pending=q&&q.dbid||null;
  const done=sendChat.apply(this,a);pending=null;return done;
};
const draw=window.bub;
window.bub=function(x,i,...a){
  const html=draw(x,i,...a),q=x.rep!=null&&!x.del&&CV[CN][x.rep];
  if(!q)return html;
  const who=q.me?'You':GR?(q.by||'Member'):esc(CN);
  return html.replace(/<div class='rp'>[\s\S]*?<\/div>/,()=>"<div class='rp xq'><b>"+who+'</b><span>'+(q.del?'Deleted message':esc(q.m||'Voice message'))+'</span></div>');
};
let start=null;
const reset=()=>{if(start){start.el.style.transition='transform .15s';start.el.style.transform=''}start=null};
document.addEventListener('touchstart',e=>{
  const el=e.target.closest&&e.target.closest('#tlx .mw');
  start=el&&e.touches.length===1?{el,x:e.touches[0].clientX,y:e.touches[0].clientY,dx:0}:null;
},{passive:true});
document.addEventListener('touchmove',e=>{
  if(!start)return;
  const dx=e.touches[0].clientX-start.x,dy=e.touches[0].clientY-start.y;
  if(!start.on){if(Math.abs(dy)>12)return reset();if(dx<12||dx<Math.abs(dy)*1.5)return;start.on=true;start.el.style.transition='none'}
  start.dx=Math.max(0,Math.min(dx,80));start.el.style.transform='translateX('+start.dx+'px)';
},{passive:true});
document.addEventListener('touchend',()=>{
  if(start&&start.dx>=55){
    const i=[...document.querySelectorAll('#tlx .mw')].indexOf(start.el),m=CV[CN][i];
    if(m&&!m.del&&$('rbx')){RP=i;ED=-1;rbar();if(navigator.vibrate)navigator.vibrate(15);const box=$('cIx');if(box)box.focus()}
  }
  reset();
});
document.addEventListener('touchcancel',reset);
})();

/* the new message composer */
document.head.appendChild(Object.assign(document.createElement('script'),{src:'/composer-bridge.js'}));
