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
/* never show a stored file name as the preview of a picture, sticker or recording */
const kind=t=>/^sticker-\d+\.(webp|png)$/i.test(t)?'Sticker':/^voice-\d+\.\w+$/i.test(t)?'Voice message'
  :/^[^\n]+\.(png|jpe?g|gif|webp|heic)$/i.test(t)?'Image':/^[^\n]+\.(mp4|mov|webm)$/i.test(t)?'Video'
  :/^[^\n]+\.(mp3|m4a|ogg|wav|aac)$/i.test(t)?'Audio message':'';
window.ilist=()=>{
  const e=$('il');if(!e)return;
  const sig=JSON.stringify([IBST,IF,IQ,IB,REQS,RQ]);
  if(e.firstChild&&e.dataset.sig===sig)return;
  list();e.dataset.sig=sig;
  e.querySelectorAll('small').forEach(s=>{const label=kind(s.textContent.trim());if(label)s.textContent=label});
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

/* chat fills the screen, composer stays at the bottom; undone on every other page */
let pinned=null;
function unpin(){
  if(!pinned)return;
  Object.assign(pinned.style,{display:'',flexDirection:'',boxSizing:'',height:''});
  pinned=null;
}
function fit(){
  if(CUR!=='PrivateChat')return unpin();
  grow();
  const head=document.querySelector('.chd');
  let bar=$('cIx');
  if(!head||!bar)return unpin();
  while(bar.parentElement&&!bar.parentElement.contains(head))bar=bar.parentElement;
  const root=bar.parentElement,log=bar.previousElementSibling;
  if(!root||!log||log.contains(head))return;
  if(pinned!==root)unpin();
  pinned=root;
  const view=window.visualViewport?visualViewport.height:innerHeight;
  Object.assign(root.style,{display:'flex',flexDirection:'column',boxSizing:'border-box',height:Math.max(240,view-root.getBoundingClientRect().top)+'px'});
  Object.assign(log.style,{flex:'1 1 0',minHeight:'0',height:'auto',maxHeight:'none',overflowY:'auto'});
  bar.style.flex='none';
}
setInterval(fit,500);
window.visualViewport&&visualViewport.addEventListener('resize',fit);
/* react as soon as the page changes, so the next screen is never squeezed */
new MutationObserver(fit).observe($('main'),{childList:true});

/* message box grows with the text, then scrolls */
const size=t=>{t.style.height='auto';t.style.height=Math.min(t.scrollHeight,120)+'px'};
function grow(){
  let t=$('cIx');if(!t)return;
  if(t.tagName==='INPUT'){
    const a=document.createElement('textarea');
    [...t.attributes].forEach(x=>{if(x.name!=='type'&&x.name!=='value')a.setAttribute(x.name,x.value)});
    a.value=t.value;a.rows=1;
    a.style.cssText+=';resize:none;max-height:120px;overflow-y:auto;font:inherit;color:inherit;background:transparent;border:0;outline:0;flex:1;min-width:0;width:100%';
    a.addEventListener('input',()=>size(a));
    a.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey)e.preventDefault()});
    t.replaceWith(a);t=a;
  }
  size(t);
}

/* private files need a signed link */
const open=XDB.mediaUrl.bind(XDB),links={};
XDB.mediaUrl=async m=>{
  if(!m||m.visibility!=='private')return open(m);
  const key=m.bucket_id+'/'+m.object_path.split('/').map(encodeURIComponent).join('/'),old=links[key];
  if(old&&Date.now()-old.at<3000000)return old.url;
  const r=await fetch(SB.url+'/storage/v1/object/sign/'+key,{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:'{"expiresIn":3600}'});
  const d=await r.json();
  if(!r.ok||!d.signedURL)throw new Error('Media access was denied');
  links[key]={at:Date.now(),url:SB.url+'/storage/v1'+d.signedURL};
  return links[key].url;
};

/* show pictures, video, audio and files; fold long messages */
const bubble=window.bub,more={},id=x=>x.dbid||x.m;
window.xtMore=(i,n)=>{const k=id(CV[CN][i]);more[k]=n?(more[k]||1)+1:1;const log=$('tlx'),y=log.scrollTop;tl();log.scrollTop=y};
window.bub=(x,i)=>{
  let h=bubble(x,i);if(x.del)return h;
  if(x.a&&x.a[2]){
    const u=esc(x.a[2]),name=String(x.a[1]),box="style='max-width:100%;max-height:320px;border-radius:12px;display:block' onclick='event.stopPropagation()'";
    const media=/\.(png|jpe?g|gif|webp)$/i.test(name)?`<a href='${u}' target='_blank' onclick='event.stopPropagation()'><img src='${u}' alt='Photo' style='max-width:100%;max-height:320px;border-radius:12px;display:block'></a>`
      :x.kind==='audio'||/\.(mp3|m4a|ogg|wav)$/i.test(name)?`<audio controls preload='metadata' src='${u}' ${box}></audio>`
      :/\.(mp4|webm|mov)$/i.test(name)?`<video controls playsinline preload='metadata' src='${u}' ${box}></video>`
      :`<a href='${u}' target='_blank' style='color:inherit' onclick='event.stopPropagation()'>${ic('share',18)} ${name}</a>`;
    const old=x.v?`${ic('play',16)} Voice \u00b7 ${x.v}`:`${ic(x.a[0],18)} ${name}`;
    return h.replace(old,()=>media);
  }
  const text=Array.from(x.m||'');
  if(!x.v&&!x.pd&&!x.a&&text.length>400){
    const n=more[id(x)]||1,link=(label,v)=>` <u onclick='event.stopPropagation();xtMore(${i},${v})'>${label}</u>`;
    const cut=n*400<text.length?esc(text.slice(0,n*400).join(''))+'…'+link('See more',1):esc(x.m);
    h=h.replace(esc(x.m),()=>cut+(n>1?link('See less',0):''));
  }
  return h;
};

/* People > Requests: one card per outgoing request */
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
async function outgoing(){
  const uid=XDB.live()&&AUTH.uid();if(!uid)return;
  const card=[...document.querySelectorAll('.card:not([data-out])')].find(e=>e.textContent.trim().startsWith('Outgoing requests are shown after sign-in'));
  if(!card)return;
  card.dataset.out=1;
  try{
    const rows=await XDB.rest('friend_requests?select=id,recipient_id,status&sender_id=eq.'+uid+'&limit=50');
    const ids=[...new Set(rows.map(r=>r.recipient_id))];
    const people=ids.length?await XDB.rest('profiles?select=id,username,display_name&id=in.('+ids.join(',')+')'):[];
    if(!rows.length){card.textContent='No outgoing requests';return}
    card.textContent='';card.className='';card.dataset.out=1;
    rows.forEach(r=>{
      const p=people.find(x=>x.id===r.recipient_id)||{},row=el('div','glass row'),m=el('div','m'),info=el('small','','@'+(p.username||'')+' · '+title(r.status));
      m.append(el('b','',p.display_name||p.username||'Unknown person'),info);
      row.append(el('div','av'),m);
      if(r.status==='pending'){
        const b=el('span','sc','Cancel');
        b.onclick=async()=>{
          try{await XDB.rest('friend_requests?id=eq.'+r.id,'PATCH',{status:'cancelled',responded_at:new Date().toISOString()},'return=minimal');
            info.textContent='@'+(p.username||'')+' · Cancelled';b.remove()}
          catch(e){toast(e.message||'Could not cancel')}
        };
        row.appendChild(b);
      }
      card.appendChild(row);
    });
  }catch(e){card.textContent='Could not load outgoing requests';console.warn(e)}
}
setInterval(outgoing,1000);

/* Chats > Requests: a request to someone who is now a friend is no longer pending */
let friends=new Set(),asked=0;
async function statuses(){
  if(CUR!=='MessageRequests'||RT!=='out'||!XDB.live())return;
  if(Date.now()-asked>8000){
    asked=Date.now();
    const uid=AUTH.uid();
    const rows=await XDB.rest('friend_requests?select=sender_id,recipient_id&status=eq.accepted&or=(sender_id.eq.'+uid+',recipient_id.eq.'+uid+')');
    const ids=rows.map(r=>r.sender_id===uid?r.recipient_id:r.sender_id);
    const people=ids.length?await XDB.rest('profiles?select=username,display_name&id=in.('+ids.join(',')+')'):[];
    friends=new Set(people.map(p=>p.display_name||p.username));
  }
  document.querySelectorAll('#rqx .card').forEach(c=>{
    const b=c.querySelector('b'),s=c.querySelector('small');
    if(b&&s&&s.textContent==='Pending'&&friends.has(b.textContent))s.textContent='Accepted · you are now friends';
  });
}
setInterval(()=>statuses().catch(e=>console.warn(e)),700);

/* Find friends: add a picture slot that avatar.js fills in */
setInterval(()=>document.querySelectorAll('#xtfind .row').forEach(r=>{if(!r.querySelector('.av'))r.prepend(el('div','av'))}),500);
})();
