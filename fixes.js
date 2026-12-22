/* Xtrendz fixes: calls start on tap, ringing, steady chat list, online status. Load after extras.js. */
(()=>{
const onCall=()=>CUR==='VoiceCall'||CUR==='VideoCall';

/* Tapping a phone or video icon places the call straight away */
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[onclick]'),m=b&&b.getAttribute('onclick').match(/(VoiceCall|VideoCall)/);
  if(!m)return;
  setTimeout(()=>{if(onCall()&&CN&&!AGORA_SESSION&&XDB.live())startRtcCall(m[1]==='VideoCall'?'video_1to1':'voice_1to1',CN)},50);
},true);

/* ringing, the retry button, and calls left behind by navigating away */
let audio=null,beat=0;
function beep(){
  try{navigator.vibrate&&navigator.vibrate([400,200,400]);
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume();
    const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=480;g.gain.value=.15;
    o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.8)}catch(e){}
}
setInterval(async()=>{
  const s=AGORA_SESSION;
  document.querySelectorAll('.vw .cb[onclick^="startRtcCall"]').forEach(b=>b.style.display=s?'none':'');
  if(s&&/1to1/.test(s.session_type)&&!onCall()&&CUR!=='IncomingCall')return agoraStop();
  if(CUR!=='IncomingCall'||!RTC_INV||s){beat=0;return}
  if(beat++%2===0)beep();
  const inv=RTC_INV;
  try{const [r]=await XDB.rest('rtc_sessions?select=status&id=eq.'+inv.session_id);
    if(RTC_INV===inv&&CUR==='IncomingCall'&&(!r||r.status!=='active')){RTC_INV=null;toast('Missed call');back()}}catch(e){}
},1000);

/* only redraw the chat list when something in it changed */
const list=window.ilist;
window.ilist=()=>{
  const e=$('il');if(!e)return;
  const sig=JSON.stringify([IBST,IF,IQ,IB,REQS,RQ]);
  if(e.firstChild&&e.dataset.sig===sig)return;
  list();e.dataset.sig=sig;
};

/* online and last seen (needs the presence migration) */
let ready=true,seen={};
const ago=t=>{const m=Math.round((Date.now()-new Date(t))/60000);return m<60?Math.max(1,m)+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
function paint(){
  let changed=false;
  IB.forEach(c=>{const on=!!(seen[c.n]&&seen[c.n].online);if(c.on!==on){c.on=on;changed=true}});
  if(changed&&CUR==='ChatsInbox')ilist();
  const h=CUR==='PrivateChat'&&!GR&&document.querySelector('.chd small');
  if(h){const p=seen[CN];h.textContent=!p?'':p.online?'Online':'Last seen '+ago(p.last_seen_at)}
}
async function presence(){
  if(!ready||document.hidden||!XDB.live())return;
  try{
    await XDB.rest('rpc/touch_presence','POST',{});
    const next={};(await XDB.rest('rpc/get_presence','POST',{})).forEach(r=>next[r.display_name||r.username]=r);
    seen=next;paint();
  }catch(e){if(e.status===404)ready=false}
}
setInterval(presence,20000);setTimeout(presence,3000);
setInterval(paint,1000);
})();
