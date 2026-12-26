/* 6. Group voice and video calls. Admins choose whether members may start them. */
(()=>{
if(typeof XDB==='undefined'||!window.xtGroupSections)return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const opts=new Map();
window.xtGroupOpts=async(conv,age=30000)=>{
  const hit=opts.get(conv);if(hit&&Date.now()-hit.at<age)return hit.v;
  const v=await rpc('group_options',{p_conversation:conv});opts.set(conv,{at:Date.now(),v});return v;
};
window.xtDropOpts=conv=>opts.delete(conv);

let call=null,starting=false;
const btn=(label,run)=>{const b=el('button','btn',label);b.style.cssText='padding:12px 16px';b.onclick=run;return b};
function screen(title){
  const o=el('div');o.id='xtcall';o.style.cssText='position:fixed;inset:0;z-index:99999;background:#0b0b10;color:#fff;display:flex;flex-direction:column;padding:16px;gap:12px';
  const head=el('b','',title),state=el('small','','Connecting…'),grid=el('div'),bar=el('div');
  grid.style.cssText='flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(2,1fr);grid-auto-rows:minmax(160px,1fr);gap:8px';
  bar.style.cssText='display:flex;gap:8px;justify-content:center;flex-wrap:wrap';
  o.append(head,state,grid,bar);document.body.appendChild(o);return {o,state,grid,bar};
}
const tile=(c,id,name)=>{
  let t=c.ui.grid.querySelector('[data-uid="'+id+'"]');
  if(!t){t=el('div');t.dataset.uid=id;t.style.cssText='position:relative;border-radius:14px;background:#1c1c26;overflow:hidden;display:flex;align-items:center;justify-content:center';
    t.append(el('span','',name));c.ui.grid.appendChild(t)}
  return t;
};
async function leave(){
  const c=call;if(!c)return;call=null;
  c.ui.o.remove();
  try{c.tracks.forEach(t=>t.close());if(c.client)await c.client.leave()}catch(e){}
  xtDropOpts(c.conv);
  try{await rpc('group_call_leave',{p_session:c.id})}catch(e){}
}
async function join(conv,video,name){
  if(call||starting)return;
  if(typeof AGORA_SESSION!=='undefined'&&AGORA_SESSION)return toast('Finish your current call first');
  starting=true;let c=null;
  try{
    const s=await rpc('group_call_join',{p_conversation:conv,p_video:video});
    video=s.video;
    c=call={id:s.id,conv,tracks:[],client:null,ui:screen((name||'Group')+' · '+(video?'video':'voice')+' call')};
    c.ui.bar.append(btn('Leave',leave));
    const mod=await import('https://cdn.jsdelivr.net/npm/agora-rtc-sdk-ng@4.23.2/+esm'),R=mod.default||mod;
    const data=await agoraToken(s.id,'publisher');
    if(call!==c)return;
    const client=c.client=R.createClient({mode:'rtc',codec:'vp8'});
    client.on('token-privilege-will-expire',async()=>{try{await client.renewToken((await agoraToken(s.id,'publisher')).token)}catch(e){toast('Connection is about to expire')}});
    const count=()=>{const n=client.remoteUsers.length;c.ui.state.textContent=n?n+(n===1?' other person':' others')+' in the call':'Waiting for others to join…'};
    client.on('user-joined',u=>{tile(c,u.uid,'Member');count()});
    client.on('user-left',u=>{const t=c.ui.grid.querySelector('[data-uid="'+u.uid+'"]');if(t)t.remove();count()});
    client.on('user-published',async(u,type)=>{try{await client.subscribe(u,type)}catch(e){return}
      if(type==='audio')u.audioTrack.play();else{const t=tile(c,u.uid,'');t.textContent='';u.videoTrack.play(t)}});
    await client.join(data.appId,data.channel,data.token,data.uid);
    c.tracks=video?await R.createMicrophoneAndCameraTracks():[await R.createMicrophoneAudioTrack()];
    if(call!==c){c.tracks.forEach(t=>t.close());return client.leave()}
    await client.publish(c.tracks);
    const me=tile(c,'me','You');if(c.tracks[1]){me.textContent='';c.tracks[1].play(me)}
    const toggle=(track,on,off)=>{let live=true;const b=btn(on,async()=>{live=!live;await track.setEnabled(live);b.textContent=live?on:off});c.ui.bar.prepend(b)};
    if(c.tracks[1])toggle(c.tracks[1],'Camera off','Camera on');
    toggle(c.tracks[0],'Mute','Unmute');
    count();
  }catch(e){toast(e.message||'Could not join the call');if(c&&call===c)await leave()}
  finally{starting=false}
}
window.xtGroupCall=join;

/* the phone and video icons in a group chat start a group call, not a one-to-one call */
addEventListener('click',e=>{
  const conv=window.xtChatConv&&xtChatConv();if(!conv)return;
  const b=e.target.closest&&e.target.closest('.chd [onclick]'),m=b&&b.getAttribute('onclick').match(/(VoiceCall|VideoCall)/);
  if(!m)return;
  e.stopPropagation();e.preventDefault();join(conv,m[1]==='VideoCall',CN);
},true);

xtGroupSections.push(async(g,conv,s)=>{
  xtDropOpts(conv);const o=await xtGroupOpts(conv);
  s.append(el('b','','Group calls'),el('p','',o.calls_by==='admins'?'Only admins can start calls. Everyone can join.':'Any member can start a call.'));
  if(!o.admin)return;
  const pick=el('select');pick.style.width='100%';
  pick.add(new Option('Everyone can start calls','members',false,o.calls_by==='members'));
  pick.add(new Option('Only admins can start calls','admins',false,o.calls_by==='admins'));
  pick.onchange=async()=>{try{await rpc('group_set_option',{c:o.id,p_key:'calls_by',p_value:pick.value});toast('Saved');openS('GroupInfo',1,conv)}catch(e){toast(e.message)}};
  s.append(pick);
});

/* a join bar in the chat while a call is running */
let busy=false;
setInterval(async()=>{
  const conv=window.xtChatConv&&xtChatConv(),head=conv&&document.querySelector('.chd');
  if(!head||busy)return;busy=true;
  try{
    const o=await xtGroupOpts(conv,8000);let bar=$('xtjoin');
    if(!o.call||call){if(bar)bar.remove()}
    else if(!bar&&head.isConnected){
      bar=btn('Join the '+(o.call.video?'video':'voice')+' call',()=>join(conv,o.call.video,o.name));bar.id='xtjoin';bar.style.flex='0 0 auto';head.after(bar);
    }
  }catch(e){}
  busy=false;
},3000);

/* ring while the app is open */
setInterval(async()=>{
  if(!XDB.live()||call||document.hidden||$('xtring'))return;
  try{
    const [n]=await XDB.rest('notifications?select=id,payload&notification_type=eq.group_call&read_at=is.null&recipient_id=eq.'+encodeURIComponent(AUTH.uid())+'&created_at=gte.'+new Date(Date.now()-45000).toISOString()+'&order=created_at.desc&limit=1');
    if(!n||$('xtring'))return;
    await XDB.markNotification(n.id);
    const p=n.payload||{},box=el('div','glass card');box.id='xtring';
    box.style.cssText='position:fixed;left:12px;right:12px;top:12px;z-index:99998;background:#1c1c26;color:#fff';
    box.append(el('b','',(p.video?'Video':'Voice')+' call in '+(p.group||'your group')));
    const row=el('div');row.style.cssText='display:flex;gap:8px;margin-top:8px';
    row.append(btn('Join',()=>{box.remove();join(p.conversation_id,!!p.video,p.group)}),btn('Ignore',()=>box.remove()));
    box.append(row);document.body.appendChild(box);setTimeout(()=>box.remove(),30000);
    if(navigator.vibrate)navigator.vibrate([300,150,300]);
  }catch(e){}
},5000);

addEventListener('pagehide',()=>{
  if(call)fetch(SB.url+'/rest/v1/rpc/group_call_leave',{method:'POST',keepalive:true,headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({p_session:call.id})});
});
if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
