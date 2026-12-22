/* Xtrendz social fixes: live messages, friend buttons, message requests. Load after the other scripts. */
(()=>{
const enc=encodeURIComponent,stamp=()=>new Date().toISOString();
const fail=e=>toast((e&&e.message)||'Something went wrong');
const rpc=(f,b)=>XDB.rest('rpc/'+f,'POST',b);

/* ---- live updates ---- */
let ws=null,hb=0,tok='',timer=0,busy=false,again=false,joined=false;
async function refresh(){
  if(busy){again=true;return}
  busy=true;
  try{
    const unsent={};Object.keys(CV).forEach(k=>unsent[k]=CV[k].filter(x=>x.me&&!x.dbid&&(x.st==='sending'||x.st==='failed')));
    await XDB.loadConversations();
    /* no read receipts exist yet, so do not claim "Read" */
    Object.keys(CV).forEach(k=>CV[k].forEach(x=>{if(x.me)x.st='sent'}));
    Object.keys(unsent).forEach(k=>{if(unsent[k].length)CV[k]=(CV[k]||[]).concat(unsent[k])});
    if(CUR==='PrivateChat'){CV[CN]=CV[CN]||[];tl()}else if(CUR==='ChatsInbox')openS('ChatsInbox',1);
    await XDB.loadMessageRequests();await XDB.loadRelationships();await XDB.loadNotifications();
    if(CUR==='MessageRequests')rqR();if(CUR==='FriendRequests')frR();badges();
  }catch(e){console.warn('refresh failed',e)}
  busy=false;if(again){again=false;refresh()}
}
const soon=()=>{clearTimeout(timer);timer=setTimeout(refresh,250)};
const send=(topic,event,payload)=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify({topic,event,payload,ref:String(Date.now())}))};
const TOPIC='realtime:xt-social';
function connect(){
  if(!XDB.live()){if(ws)ws.close();return}
  if(ws){const t=apiTok();if(joined&&t!==tok){tok=t;send(TOPIC,'access_token',{access_token:t})}return}
  const s=ws=new WebSocket('wss://'+new URL(SB.url).host+'/realtime/v1/websocket?apikey='+enc(SB.anonKey)+'&vsn=1.0.0');
  s.onopen=()=>{tok=apiTok();joined=true;
    send(TOPIC,'phx_join',{access_token:tok,config:{postgres_changes:['messages','message_requests','friend_requests','conversation_members'].map(table=>({event:'*',schema:'public',table}))}});
    hb=setInterval(()=>send('phoenix','heartbeat',{}),25000);soon()};
  s.onmessage=e=>{try{if(JSON.parse(e.data).event==='postgres_changes')soon()}catch(x){}};
  s.onclose=()=>{clearInterval(hb);joined=false;if(ws===s)ws=null};
}
setInterval(connect,4000);addEventListener('online',connect);

/* ---- who is this person to me ---- */
async function relation(name){
  const n=String(name||'').trim(),uid=AUTH.uid();
  const [p]=await XDB.rest('profiles?select=id&or=(username.eq.'+enc(n.toLowerCase())+',display_name.eq.'+enc(n)+')&limit=1');
  if(!p||p.id===uid)return null;
  const pair='&or=(and(sender_id.eq.'+uid+',recipient_id.eq.'+p.id+'),and(sender_id.eq.'+p.id+',recipient_id.eq.'+uid+'))';
  const [f,m]=await Promise.all([XDB.rest('friend_requests?select=id,sender_id,status'+pair),XDB.rest('message_requests?select=id,sender_id,status'+pair)]);
  const pend=a=>a.find(r=>r.status==='pending');
  return {id:p.id,uid,friend:f.some(r=>r.status==='accepted'),fr:pend(f),mr:pend(m)};
}

/* ---- friend buttons on profiles ---- */
const answer=(id,status)=>XDB.rest('friend_requests?id=eq.'+enc(id),'PATCH',{status,responded_at:stamp()},'return=minimal');
async function paint(name){
  const box=$('xtrel');if(!box||box.dataset.n!==name)return;
  const r=await relation(name);if(!r||!box.isConnected)return;
  box.textContent='';
  const btn=(label,act)=>{const b=document.createElement('span');b.className='sc';b.textContent=label;
    if(act)b.onclick=async()=>{b.onclick=null;try{await act()}catch(e){fail(e)}await XDB.loadRelationships().catch(()=>{});badges();paint(name).catch(fail)};
    box.appendChild(b)};
  if(r.friend){btn('Friends ✓');btn('Remove friend',async()=>{if(confirm('Remove this friend?'))await rpc('remove_friend',{p_other:r.id})})}
  else if(r.fr&&r.fr.sender_id===r.uid){btn('Request sent');btn('Cancel request',()=>answer(r.fr.id,'cancelled'))}
  else if(r.fr){btn('Accept request',()=>answer(r.fr.id,'accepted'));btn('Decline',()=>answer(r.fr.id,'declined'))}
  else btn('Add friend',async()=>{
    try{await XDB.rest('friend_requests','POST',{sender_id:r.uid,recipient_id:r.id},'return=minimal');toast('Friend request sent')}
    catch(e){throw new Error(/duplicate|23505/i.test(e.message)?'You have already sent this person a request':e.message)}});
}
const profile=S.PersonProfile;
S.PersonProfile=function(n){
  let h=profile(n);const name=String(n||'').trim();
  if(!XDB.live()||!h.includes('chatOpen('))return h;
  h=h.replace(/<span class='sc' onclick='addFriend\([\s\S]*?<\/span>/,'');
  setTimeout(()=>paint(name).catch(fail));
  return h+"<div id='xtrel' style='text-align:center' data-n='"+esc(name).replace(/'/g,'&#39;')+"'></div>";
};

/* ---- message requests ---- */
function ask(name,r){
  const o=document.createElement('div');
  o.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px';
  o.innerHTML="<div class='glass card' style='width:100%;max-width:420px;background:#161a24;color:#fff'><b></b><p>You are not friends yet. Send a message request.</p><textarea rows='3' maxlength='500' style='width:100%'></textarea><div><span class='sc'>Send request</span><span class='sc'>Cancel</span></div></div>";
  o.querySelector('b').textContent=name;
  const [go,no]=o.querySelectorAll('.sc'),t=o.querySelector('textarea');
  no.onclick=()=>o.remove();
  go.onclick=async()=>{const text=t.value.trim();if(!text)return toast('Write a message first');go.onclick=null;
    try{await XDB.rest('message_requests','POST',{sender_id:r.uid,recipient_id:r.id,initial_message:text},'return=minimal');toast('Message request sent')}
    catch(e){toast(/duplicate|23505/i.test(e.message)?'You have already sent this person a request':/row-level/i.test(e.message)?'This person is not accepting message requests':e.message)}
    o.remove()};
  document.body.appendChild(o);
}
const open=window.chatOpen;
window.chatOpen=async(n,gr)=>{
  if(gr||!XDB.live())return open(n,gr);
  try{
    await XDB.loadConversations();
    if(IB.some(c=>c.n===n&&c.dbid))return open(n,gr);
    const r=await relation(n);
    if(!r||r.friend)return open(n,gr);
    if(r.mr&&r.mr.sender_id===r.uid)return toast('Message request pending');
    if(r.mr)return openS('MessageRequests');
    ask(n,r);
  }catch(e){fail(e)}
};
window.rq=async(i,k)=>{
  const r=RQ[i];if(!r)return;if(!XDB.live())return toast('Sign in to manage message requests');
  if(k==='rep')return toast('Report requires a connected report flow');
  try{
    if(k==='acc'){await rpc('accept_message_request',{p_request_id:r.id});toast('Request accepted')}
    else{await rpc('decline_message_request',{p_request_id:r.id});
      if(k==='blk')await XDB.rest('blocks','POST',{blocker_id:AUTH.uid(),blocked_id:r.sender_id},'return=minimal');
      toast(k==='blk'?'Sender blocked':'Request declined')}
    await XDB.loadMessageRequests();await XDB.loadConversations();rqR();badges();
  }catch(e){fail(e)}
};
const rqDraw=window.rqR;
window.rqR=()=>{
  rqDraw();if(RT!=='out'||!XDB.live())return;
  XDB.loadMessageRequests().then(rows=>{
    const e=$('rqx');if(!e||RT!=='out')return;
    const out=rows.filter(x=>x.sender_id===AUTH.uid()&&x.status==='pending');
    if(!out.length)return;
    e.lastElementChild.outerHTML=out.map(x=>"<div class='glass card'><b>"+esc((x.recipient&&(x.recipient.display_name||x.recipient.username))||'Unknown person')+"</b><p>"+esc(x.initial_message||'')+"</p><small>Pending</small></div>").join('');
  }).catch(fail);
};
})();
