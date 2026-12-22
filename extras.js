/* Xtrendz: find friends, inbox requests, message ticks and unread, calls, live, alerts. Load after social.js. */
(()=>{
const enc=encodeURIComponent,rpc=(f,b={})=>XDB.rest('rpc/'+f,'POST',b),fail=e=>toast((e&&e.message)||'Something went wrong');
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const act=(label,fn)=>{const b=el('span',label,'sc');b.onclick=ev=>{ev.stopPropagation();Promise.resolve(fn(b)).catch(fail)};return b};
const who=p=>p.display_name||p.username;

/* names are written into HTML by the main app, so neutralise markup characters */
const bad={'<':'‹','>':'›','"':'”',"'":'’','`':'ˋ','\\':'⧵'},orig={};
const clean=v=>{if(Array.isArray(v))v.forEach(clean);else if(v&&typeof v==='object')Object.keys(v).forEach(k=>{const s=v[k];
  if(typeof s==='string'&&/^(display_name|username|caller_display_name|title|file_name)$/.test(k)){const t=s.replace(/[<>"'`\\]/g,c=>bad[c]);if(t!==s){orig[t]=s;orig[t.toLowerCase()]=s.toLowerCase();v[k]=t}}else clean(s)});return v};
const rest=XDB.rest.bind(XDB);
XDB.rest=async(path,...a)=>{Object.keys(orig).forEach(t=>path=path.split(enc(t)).join(enc(orig[t])));return clean(await rest(path,...a))};

/* People: find friends */
const people=SEC.find(s=>s.id==='people');
if(people){const i=people.t.findIndex(t=>t[0]==='DiscoverPeople');if(i>0){const [t]=people.t.splice(i,1);t[1]='Find friends';people.t.unshift(t)}}
let seq=0;
async function find(q){
  const n=++seq,uid=AUTH.uid();q=q.replace(/[,()*%]/g,'').trim();
  const [ps,rs]=await Promise.all([XDB.rest('profiles?select=id,username,display_name&id=neq.'+uid+(q?'&or=(username.ilike.*'+enc(q)+'*,display_name.ilike.*'+enc(q)+'*)':'')+'&order=created_at.desc&limit=30'),
    XDB.rest('friend_requests?select=sender_id,recipient_id,status&or=(sender_id.eq.'+uid+',recipient_id.eq.'+uid+')')]);
  const box=$('xtfind');if(!box||n!==seq)return;box.textContent='';
  if(!ps.length)box.appendChild(el('div','No one found','glass card'));
  ps.forEach(p=>{
    const row=el('div','','glass row'),m=el('div','','m');m.append(el('b',who(p)),el('small','@'+p.username));m.onclick=()=>person(who(p));
    const r=rs.find(x=>(x.sender_id===p.id||x.recipient_id===p.id)&&(x.status==='accepted'||x.status==='pending'));
    const friend=r?act(r.status==='accepted'?'Friends ✓':r.sender_id===uid?'Request sent':'Respond',()=>person(who(p))):act('Add friend',async b=>{
      b.onclick=null;await XDB.rest('friend_requests','POST',{sender_id:uid,recipient_id:p.id},'return=minimal');b.textContent='Request sent'});
    row.append(m,friend,act('Message',()=>chatOpen(who(p))));box.appendChild(row)});
}
S.DiscoverPeople=()=>{if(!XDB.live())return emptyH('Sign in to find friends');setTimeout(()=>{const i=$('xtq');if(i){i.oninput=()=>find(i.value).catch(fail);find('').catch(fail)}});
  return "<div class='inp' style='margin:0 0 10px'><input id='xtq' placeholder='Search by name or username'></div><div id='xtfind'></div>"};

/* Chats: requests sit above normal chats */
const list=window.ilist;
window.ilist=()=>{
  list();const e=$('il');if(!e||!XDB.live())return;
  const box=el('div');
  const row=(name,text,yes,no)=>{const r=el('div','','glass row'),m=el('div','','m');m.append(el('b',name),el('small',text));r.append(m,act('Accept',async()=>{await yes();ilist()}),act('Decline',async()=>{await no();ilist()}));box.appendChild(r)};
  REQS.forEach((n,i)=>row(n,'Friend request',()=>frAct(i,1),()=>frAct(i,0)));
  RQ.forEach((r,i)=>row(r.n,'Message request: '+r.m,()=>rq(i,'acc'),()=>rq(i,'del')));
  e.prepend(box);
};

/* ticks and unread */
let ST={},running=false;
const draw=window.tl,count=window.badges;
window.tl=()=>{
  const c=IB.find(x=>x.n===CN),s=c&&ST[c.dbid];
  if(s)(CV[CN]||[]).filter(x=>x.me&&x.st!=='sending'&&x.st!=='failed').reverse().forEach((x,i)=>x.st=i<s.undelivered?'sent':i<s.unseen?'delivered':'read');
  draw();
};
window.badges=()=>{IB.forEach(c=>c.u=ST[c.dbid]?ST[c.dbid].unread:0);count()};
async function sync(){
  if(running||!XDB.live())return;running=true;
  try{
    await rpc('mark_messages');
    const c=CUR==='PrivateChat'&&!document.hidden&&IB.find(x=>x.n===CN);
    if(c&&c.dbid)await rpc('mark_messages',{p_conversation:c.dbid});
    if(CUR==='ChatsInbox'){await XDB.loadMessageRequests();await XDB.loadRelationships()}
    const next={};(await rpc('chat_state')).forEach(r=>next[r.conversation_id]=r);
    const changed=JSON.stringify(next)!==JSON.stringify(ST);ST=next;badges();
    if(changed&&CUR==='PrivateChat')tl();else if(CUR==='ChatsInbox')ilist();
  }catch(e){console.warn('sync',e)}
  running=false;
}
setInterval(sync,4000);

/* calls */
const end=window.endCall;let ending=false;
window.endCall=async()=>{
  if(ending)return;ending=true;
  try{
    const s=AGORA_SESSION;
    if(!s&&typeof RTC_INV!=='undefined'&&RTC_INV){await rpc('decline_rtc_session',{p_session_id:RTC_INV.session_id});RTC_INV=null;toast('Call declined');back();return}
    if(s&&/1to1/.test(s.session_type)&&s.owner_id===AUTH.uid()&&!CT&&!(AGORA_CLIENT&&AGORA_CLIENT.remoteUsers.length)&&!s.declined)await rpc('mark_missed_call',{p_session_id:s.id});
    await end();
  }catch(e){fail(e)}finally{ending=false}
};
setInterval(async()=>{
  const s=AGORA_SESSION;if(!s||!/1to1/.test(s.session_type)||s.owner_id!==AUTH.uid()||(AGORA_CLIENT&&AGORA_CLIENT.remoteUsers.length)||CT)return;
  try{const [r]=await XDB.rest('rtc_sessions?select=status&id=eq.'+s.id);if(r&&r.status==='ended'&&AGORA_SESSION===s){s.declined=1;toast('Call declined');endCall()}}catch(e){}
},3000);
const css=el('style',".xtv{position:fixed!important;inset:0;height:100dvh!important;border-radius:0!important;z-index:900;justify-content:flex-end!important;padding-bottom:calc(24px + env(safe-area-inset-bottom))!important}.xtv>*{position:relative;z-index:2}.xtv>.av{display:none}.xtv>#rtcStage{position:absolute!important;inset:0;width:100%!important;height:100%!important;border-radius:0!important;z-index:1}#xtself{position:absolute!important;top:16px;right:14px;width:108px;height:160px;border-radius:14px;overflow:hidden;background:#000;z-index:3}");
document.head.appendChild(css);
setInterval(()=>{
  const stage=$('rtcStage'),v=stage&&stage.closest('.vw'),s=AGORA_SESSION;
  if(!v||!s||!/1to1/.test(s.session_type)||!AGORA_TRACKS.length)return;
  const bar=v.lastElementChild;
  if(!bar.dataset.xt){bar.dataset.xt=1;AGORA_TRACKS.forEach((t,i)=>{const names=i?['Camera off','Camera on']:['Mute','Unmute'];let off=false;
    bar.appendChild(act(names[0],async b=>{off=!off;await t.setEnabled(!off);b.textContent=names[off?1:0]}))})}
  if(s.session_type==='video_1to1'&&AGORA_TRACKS[1]){v.classList.add('xtv');if(!$('xtself')){const me=el('div');me.id='xtself';v.appendChild(me);AGORA_TRACKS[1].play(me)}}
},500);

/* live: viewer count, comments and reactions over a Realtime channel */
let ws=null,room='',beat=0,keys={},myName='';
const push=(event,payload)=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify({topic:'realtime:live-'+room,event,payload,ref:String(Date.now())}))};
const react=window.lvRx;
function show(){const n=Object.keys(keys).filter(k=>k!=='host').length;if(!LV.on||!LV.l)return;LV.v=LV.l.v=LV.l.cur=n;const e=$('lvvc');if(e)e.textContent=n}
function join(id){
  if(ws){clearInterval(beat);ws.close();ws=null}
  room=id;keys={};if(!id)return;
  const s=ws=new WebSocket('wss://'+new URL(SB.url).host+'/realtime/v1/websocket?apikey='+enc(SB.anonKey)+'&vsn=1.0.0');
  s.onopen=()=>{push('phx_join',{access_token:apiTok(),config:{broadcast:{self:false},presence:{key:LV.host?'host':AUTH.uid()}}});
    push('presence',{type:'presence',event:'track',payload:{}});
    beat=setInterval(()=>s.send(JSON.stringify({topic:'phoenix',event:'heartbeat',payload:{},ref:'h'})),25000)};
  s.onmessage=ev=>{const m=JSON.parse(ev.data),p=m.payload;
    if(m.event==='presence_state'){keys=Object.assign({},p);show()}
    else if(m.event==='presence_diff'){Object.keys(p.leaves||{}).forEach(k=>delete keys[k]);Object.assign(keys,p.joins);show()}
    else if(m.event==='broadcast'&&p.event==='cm')lvAddCm(String(p.payload.n).slice(0,40),String(p.payload.t).slice(0,140));
    else if(m.event==='broadcast'&&p.event==='rx'&&['❤️','🔥','👏','😂','😮'].includes(p.payload.x))react(p.payload.x)};
  s.onclose=()=>{if(ws===s){clearInterval(beat);ws=null;room=''}};
}
setInterval(()=>{
  const id=XDB.live()&&LV.on&&LV.l?(LV.host?AGORA_SESSION&&AGORA_SESSION.id:LV.l.id):'';
  if((id||'')!==room)join(id||'');else show();
  if(id&&!myName)XDB.rest('profiles?select=username,display_name&id=eq.'+AUTH.uid()).then(r=>myName=r[0]&&who(r[0])).catch(()=>{});
},1000);
window.lvSend=()=>{const i=$('lvci'),t=i&&i.value.trim();if(!t)return;if(!ws||ws.readyState!==1)return toast('Connecting to live chat…');i.value='';const n=myName||'Viewer';lvAddCm(n,t,1);push('broadcast',{type:'broadcast',event:'cm',payload:{n,t}})};
window.lvRx=(x,auto)=>{react(x,auto);if(!auto)push('broadcast',{type:'broadcast',event:'rx',payload:{x}})};

/* alerts go to the right screen */
const load=XDB.loadNotifications.bind(XDB),paint=window.ntR;
XDB.loadNotifications=async()=>{const rows=await load();rows.forEach((r,i)=>{const n=NT[i];if(!n)return;n.type=r.notification_type;n.ent=r.entity_id;
  if(n.type==='missed_call'){n.i='phone';n.c='Calls';n.t=n.t.replace('missed_call','called you (missed)')}});return rows};
async function open(n){
  n.r=true;badges();XDB.markNotification(n.dbid).catch(()=>{});
  if(n.type==='call'){const [s]=await XDB.rest('rtc_sessions?select=status&id=eq.'+n.ent);if(n.inv&&s&&s.status==='active'){RTC_INV=n.inv;return openS('IncomingCall')}return toast('That call has ended')}
  if(n.type==='live')return openS('LiveViewer',0,n.ent);
  openS({message:'MessageRequests',friend_request:'FriendRequests',follow:'Followers',missed_call:'CallHistory',like:'HomeFeed',comment:'HomeFeed'}[n.type]||n.go);
}
window.ntR=()=>{paint();const e=$('ntx');if(!e||!XDB.live())return;const shown=NT.filter(x=>NF==='All'||x.c===NF);
  e.querySelectorAll(':scope>.row').forEach((row,i)=>{const n=shown[i];if(n&&n.type){row.removeAttribute('onclick');row.onclick=()=>open(n).catch(fail)}})};

/* music: drop the New Releases call, which this app's Spotify access does not provide */
S.MusicHome=()=>msBar('')+emptyH('Search for a song or artist');
})();
