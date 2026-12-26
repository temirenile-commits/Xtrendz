/* 12. Voice notes: record in the chat itself (groups and private chats), then send or cancel. */
(()=>{
if(typeof XDB==='undefined')return;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const MAX=300;
let rec=null,asking=false;
const where=()=>CUR==='PrivateChat'&&CN;
function stop(send){
  const r=rec;if(!r)return;rec=null;
  clearInterval(r.timer);r.bar.remove();r.box.style.display='';
  r.media.onstop=async()=>{
    r.stream.getTracks().forEach(t=>t.stop());
    if(!send)return;
    if(CN!==r.name)return toast('Voice note not sent: you left the chat');
    if(!r.chunks.length)return toast('Nothing was recorded');
    const type=(r.media.mimeType||'audio/webm').split(';')[0],ext=/mp4|aac/.test(type)?'m4a':/ogg/.test(type)?'ogg':'webm';
    await persistMessageFile(new File(r.chunks,'voice-'+Date.now()+'.'+ext,{type}),'audio');
  };
  if(r.media.state!=='inactive')r.media.stop();else r.media.onstop();
}
async function start(box){
  if(rec||asking)return;
  if(!XDB.live())return toast('Sign in to send voice messages');
  if(!navigator.mediaDevices||!window.MediaRecorder)return toast('This browser cannot record audio');
  const name=CN;asking=true;let stream;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
  catch(e){return toast('Allow microphone access to record')}
  finally{asking=false}
  if(!box.isConnected||CN!==name||!where())return stream.getTracks().forEach(t=>t.stop());
  let media;try{media=new MediaRecorder(stream)}catch(e){stream.getTracks().forEach(t=>t.stop());return toast('Could not start recording')}
  const bar=el('div'),dot=el('span',null,'●'),time=el('b',null,'0:00'),cancel=el('button','sc','Cancel'),send=el('button','btn','Send');
  bar.id='xtrec';bar.style.cssText='display:flex;align-items:center;gap:12px;padding:12px;flex:none';
  dot.style.color='#ef4444';time.style.flex='1';send.style.padding='10px 20px';cancel.type=send.type='button';
  bar.append(dot,time,cancel,send);box.style.display='none';box.after(bar);
  const r=rec={media,stream,bar,box,name,chunks:[],from:Date.now()};
  media.ondataavailable=e=>{if(e.data.size)r.chunks.push(e.data)};
  cancel.onclick=()=>stop(false);send.onclick=()=>stop(true);
  media.start(1000);
  r.timer=setInterval(()=>{
    if(!bar.isConnected||!where()||CN!==name){stop(false);return}
    const s=Math.floor((Date.now()-r.from)/1000);
    time.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');dot.style.opacity=s%2?'.3':'1';
    if(s>=MAX)stop(true);
  },500);
}
/* the mic button beside the message box */
addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('.cmpz [onclick*="VoiceMessages"]');
  if(!b||!where())return;
  e.stopPropagation();e.preventDefault();start(b.closest('.cmpz'));
},true);
addEventListener('hashchange',()=>stop(false));
addEventListener('pagehide',()=>stop(false));
/* the older full-screen recorder called a function that did not exist */
window.vrR=()=>{const b=$('vrx');if(b)b.innerHTML="<div class='glass card' style='text-align:center'><button id='vrb' class='btn' style='padding:12px 22px' onclick='voiceRecord()'>Record voice message</button><small id='vrm' style='display:block;margin-top:8px'>Your browser will ask for microphone access.</small></div>"};
})();
