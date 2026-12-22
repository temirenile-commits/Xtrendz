/* Xtrendz live streaming and calls (Supabase + Agora). Load after the main script. */
(()=>{
const SDK='https://cdn.jsdelivr.net/npm/agora-rtc-sdk-ng@4.23.2/+esm';
let gen=0,remoteVideo=null,ringT=0;
const sdk=async()=>{const m=await import(SDK),R=m.default||m;R.onAutoplayFailed=()=>toast('Tap the screen to hear audio');return R};
const rpc=(f,b)=>XDB.rest('rpc/'+f,'POST',b);
const inCall=()=>AGORA_SESSION&&/1to1/.test(AGORA_SESSION.session_type);

async function connect(session,role){
  const R=await sdk(),data=await agoraToken(session.id,role),live=session.session_type==='live';
  AGORA_SESSION=Object.assign({},session,data,{viewer:live&&role==='audience'});
  const c=AGORA_CLIENT=R.createClient({mode:live?'live':'rtc',codec:'vp8'});
  if(live)await c.setClientRole(role==='publisher'?'host':'audience');
  c.on('token-privilege-will-expire',async()=>{try{await c.renewToken((await agoraToken(session.id,role)).token)}catch(e){toast('Connection is about to expire')}});
  c.on('user-published',async(u,type)=>{try{await c.subscribe(u,type)}catch(e){return}
    if(type==='audio'){u.audioTrack.play();if(AGORA_SESSION&&AGORA_SESSION.viewer)u.audioTrack.setVolume(LV.mute?0:LV.vol)}
    else{remoteVideo=u.videoTrack;place()}
    if(AGORA_SESSION&&AGORA_SESSION.viewer){LV.forced=0;if(LV.st!=='live')lvSet('live')}});
  c.on('user-joined',()=>{if(inCall()){rtcMsg('Connected');timer()}});
  c.on('user-left',()=>{if(c!==AGORA_CLIENT)return;
    if(AGORA_SESSION.viewer){toast('The live has ended');lvEnd(LV.l,0)}else if(inCall())endCall()});
  return {R,c,data};
}
const join=(c,d)=>c.join(d.appId,d.channel,d.token,d.uid);
function place(){
  if(!remoteVideo)return;
  const el=AGORA_SESSION&&AGORA_SESSION.viewer?document.querySelector('#lvr .lvstage'):$('rtcStage');
  if(el){if(el.id==='rtcStage')el.style.height='280px';remoteVideo.play(el)}
}
function timer(){
  clearInterval(TM);CT=0;
  TM=setInterval(()=>{const e=$('ct');if(!e)return;CT++;e.textContent=String(CT/60|0).padStart(2,'0')+':'+String(CT%60).padStart(2,'0')},1000);
}
async function sendTracks(R,c,type){
  if(type==='live'){
    /* reuse the preview camera so the camera and mic toggles apply to viewers */
    AGORA_TRACKS=[];const a=SL.stream&&SL.stream.getAudioTracks()[0],v=SL.stream&&SL.stream.getVideoTracks()[0];
    if(a)AGORA_TRACKS.push(R.createCustomAudioTrack({mediaStreamTrack:a}));
    if(v)AGORA_TRACKS.push(R.createCustomVideoTrack({mediaStreamTrack:v}));
  }else if(type==='video_1to1'){AGORA_TRACKS=await R.createMicrophoneAndCameraTracks()}
  else AGORA_TRACKS=[await R.createMicrophoneAudioTrack()];
  if(!AGORA_TRACKS.length)throw new Error('Turn on your camera or microphone');
  await c.publish(AGORA_TRACKS);
}

window.agoraStop=async()=>{
  gen++;const s=AGORA_SESSION,c=AGORA_CLIENT,t=AGORA_TRACKS;
  AGORA_SESSION=null;AGORA_CLIENT=null;AGORA_TRACKS=[];remoteVideo=null;
  try{t.forEach(x=>x&&x.close());if(c)await c.leave()}catch(e){}
  if(s&&XDB.live()){
    try{await rpc('leave_rtc_session',{p_session_id:s.id})}catch(e){}
    if(!s.viewer)try{await rpc('end_rtc_session',{p_session_id:s.id})}catch(e){}
  }
};

/* going live */
window.agoraPrepare=async type=>{
  if(!XDB.live())throw new Error('Sign in before going live');
  const [s]=await rpc('create_rtc_session',{p_session_type:type,p_target_user_id:null});
  AGORA_SESSION=s;return s;
};
window.agoraPublish=async()=>{
  const {R,c,data}=await connect(AGORA_SESSION,'publisher');
  await join(c,data);await sendTracks(R,c,AGORA_SESSION.session_type);
};
const go=slGo;
window.slGo=async()=>{
  const b=$('slgo');if(b)b.disabled=true;
  await go();
  const cancel=document.querySelector('.lvcd button');
  if(cancel)cancel.addEventListener('click',()=>agoraStop());else if(b)b.disabled=false;
};

/* watching */
const stop=lvStop;
window.lvStop=keep=>{if(AGORA_SESSION&&AGORA_SESSION.viewer)agoraStop();stop(keep)};
const render=lvR;
window.lvR=()=>{render();if(AGORA_SESSION&&AGORA_SESSION.viewer)place()};
const enter=lvEnter;
window.lvEnter=async(id,o={})=>{
  if(o.host){LV.host=0;return enter(id,o)}
  const l=L(id);if(l&&!l.st0)l.st0=new Date(l.created_at).getTime();
  enter(id,{force:'loading'});
  if(!l||!XDB.live())return;
  const g=++gen;
  try{
    await rpc('join_rtc_session',{p_session_id:l.id});
    const {c,data}=await connect({id:l.id,session_type:'live'},'audience');
    if(g!==gen)return;
    await join(c,data);
    if(g!==gen)await c.leave();
  }catch(e){if(g===gen){toast(e.message||'Could not join this live');lvSet('lost')}}
};
const retry=lvRetry;
window.lvRetry=()=>{if(!LV.host&&LV.l){agoraStop();lvEnter(LV.l.id)}else retry()};
S.LiveViewer=i=>{
  let [id,f]=String(i||'').split(':');
  const open=()=>{const l=L(id)||(!id&&lvOn()[0]);if(l)lvEnter(l.id,{force:f||''});else toast('This live has ended')};
  setTimeout(async()=>{if(!L(id))await ldLoad();open()});return '';
};

/* calls */
window.startRtcCall=async(kind,name)=>{
  if(AGORA_SESSION)return;
  CALLN=name;CALLTY=kind==='video_1to1'?'Video':'Voice';rtcMsg('Calling…');
  try{
    if(!XDB.live())throw new Error('Sign in before starting a call');
    const n=String(name||'').trim();
    const [p]=await XDB.rest('profiles?select=id&or=(username.eq.'+encodeURIComponent(n.toLowerCase())+',display_name.eq.'+encodeURIComponent(n)+')&limit=1');
    if(!p)throw new Error('That contact is not available for calls');
    const [s]=await rpc('create_rtc_session',{p_session_type:kind,p_target_user_id:p.id});
    AGORA_SESSION=s;
    const {R,c,data}=await connect(s,'publisher');
    await join(c,data);await sendTracks(R,c,kind);rtcMsg('Ringing…');
    setTimeout(()=>{if(AGORA_CLIENT===c&&!c.remoteUsers.length){toast('No answer');endCall()}},45000);
  }catch(e){await agoraStop();rtcMsg(e.message||'Could not start the call')}
};
window.acceptRtcCall=async()=>{
  const inv=RTC_INV;if(!inv||AGORA_SESSION)return;
  try{
    rtcMsg('Joining…');
    await rpc('join_rtc_session',{p_session_id:inv.session_id});
    CALLTY=inv.session_type==='video_1to1'?'Video':'Voice';
    const {R,c,data}=await connect({id:inv.session_id,session_type:inv.session_type},'publisher');
    await join(c,data);await sendTracks(R,c,inv.session_type);
    RTC_INV=null;rtcMsg('Connected');timer();
  }catch(e){await agoraStop();rtcMsg(e.message||'This call is no longer available')}
};
S.IncomingCall=()=>RTC_INV?call(RTC_INV.caller_display_name||'Someone','Incoming '+(RTC_INV.session_type==='video_1to1'?'video':'voice')+' call…',2):emptyH('No incoming call');
/* ring while the app is open */
async function ring(){
  if(!XDB.live()||AGORA_SESSION||document.hidden)return;
  try{
    const [n]=await XDB.rest('notifications?select=id,entity_id,payload&notification_type=eq.call&read_at=is.null&recipient_id=eq.'+encodeURIComponent(AUTH.uid())+'&created_at=gte.'+new Date(Date.now()-45000).toISOString()+'&order=created_at.desc&limit=1');
    if(!n)return;
    await XDB.markNotification(n.id);
    RTC_INV=Object.assign({},n.payload,{session_id:n.entity_id});openS('IncomingCall');
  }catch(e){}
}
ringT=setInterval(ring,4000);

/* end the session if the tab is closed */
addEventListener('pagehide',()=>{
  if(!AGORA_SESSION||AGORA_SESSION.viewer)return;
  fetch(SB.url+'/rest/v1/rpc/end_rtc_session',{method:'POST',keepalive:true,headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({p_session_id:AGORA_SESSION.id})});
});
})();
