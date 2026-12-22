/* Xtrendz profile photos: upload, save and show. Load after fixes.js. */
(()=>{
let uid=null,me=null,map={},loaded=0,loading=false,busy=false;
const ok=u=>typeof u==='string'&&u.startsWith(SB.url+'/storage/v1/object/public/profile-avatars/')&&!/["\\\s]/.test(u);
const set=(el,u)=>{if(el.dataset.av===u)return;el.dataset.av=u;el.style.background='center/cover no-repeat url("'+u+'")'};
const picker=()=>`<label class='sc'>${ic('camera',15)} <span class='avlbl'>${busy?'Uploading...':'Change photo'}</span><input class='avfile' type='file' accept='image/*' style='display:none'></label>`;
const big=`<div class='av avme' style='width:84px;height:84px;margin:0 auto 10px'></div>`;

async function load(){
  if(loading||!XDB.live())return;
  loading=true;
  try{
    const id=AUTH.uid(),q='profiles?select=id,username,display_name,bio,avatar_url';
    const [mine,others]=await Promise.all([XDB.rest(q+'&id=eq.'+encodeURIComponent(id)),XDB.rest(q+'&avatar_url=not.is.null&limit=500')]);
    const names={},next={};
    others.forEach(p=>new Set([p.display_name,p.username]).forEach(n=>{if(n)(names[n]=names[n]||[]).push(p.avatar_url)}));
    /* two people with the same name: show neither rather than the wrong face */
    Object.keys(names).forEach(n=>{if(names[n].length===1&&ok(names[n][0]))next[n]=names[n][0]});
    uid=id;me=mine[0]||null;map=next;loaded=Date.now();
    const box=document.querySelector('.avinfo');if(box)box.innerHTML=info();
    paint();
  }catch(e){loaded=Date.now()}finally{loading=false}
}
const info=()=>me?`<b>${esc(me.display_name||me.username)}</b><small style='display:block;color:var(--mut)'>@${esc(me.username||'')}${me.bio?' · '+esc(me.bio):''}</small>`:`<small style='color:var(--mut)'>Loading your profile...</small>`;

function paint(){
  if(!XDB.live()){
    if(uid){uid=me=null;map={};document.querySelectorAll('.av[data-av]').forEach(e=>{e.style.background='';delete e.dataset.av})}
    return;
  }
  if(uid!==AUTH.uid()){me=null;map={};load();return}
  if(Date.now()-loaded>60000)load();
  document.querySelectorAll('.av').forEach(el=>{
    let u;
    if(el.id==='hav'||el.classList.contains('avme'))u=me&&me.avatar_url;
    else{
      const m=(el.getAttribute('onclick')||'').match(/^person\("(.*)"\)$/);
      const b=el.parentElement&&el.parentElement.querySelector('b');
      u=map[m?m[1]:b?b.textContent.trim():''];
    }
    if(u&&ok(u))set(el,u);
  });
}

async function square(file){
  const img=await createImageBitmap(file,{imageOrientation:'from-image'});
  const s=Math.min(img.width,img.height),c=document.createElement('canvas');c.width=c.height=Math.min(512,s);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));
  return new File([blob],'avatar.jpg',{type:'image/jpeg'});
}
const label=t=>document.querySelectorAll('.avlbl').forEach(e=>e.textContent=t);
async function upload(file){
  if(busy||!file)return;
  if(!XDB.live())return toast('Sign in to add a profile photo');
  if(!/^image\//.test(file.type))return toast('Choose a photo');
  busy=true;label('Uploading...');
  try{
    let small;try{small=await square(file)}catch(e){throw new Error('That photo format is not supported. Try a JPG or PNG')}
    const media=await XDB.uploadFile('profile-avatars',small,'avatar',null,'public');
    const url=await XDB.mediaUrl(media);
    const rows=await XDB.rest('profiles?id=eq.'+encodeURIComponent(AUTH.uid()),'PATCH',{avatar_url:url});
    if(!rows||!rows.length)throw new Error('Photo was not saved');
    me=rows[0];loaded=0;toast('Profile photo updated');paint();
  }catch(e){toast(e.message||'Upload failed')}
  finally{busy=false;label('Change photo')}
}
document.addEventListener('change',e=>{const t=e.target;if(t.classList&&t.classList.contains('avfile')){upload(t.files[0]);t.value=''}});

const oldMe=V.me;
V.me=()=>XDB.live()?`<div class='glass card' style='text-align:center'>${big}<div class='avinfo'>${info()}</div><div style='margin-top:10px'>${picker()}</div></div>`:oldMe();
const oldEdit=S.EditProfile;
S.EditProfile=a=>(XDB.live()?`<div class='glass card' style='text-align:center'>${big}${picker()}</div>`:'')+oldEdit(a);

setInterval(paint,700);
})();

/* Message bar: emoji, text, attach and camera in one pill; round mic that becomes send */
(()=>{
const css=document.createElement('style');
css.textContent='.cmpz[data-wa]{display:flex!important;align-items:flex-end!important;gap:6px!important;padding-left:8px!important;padding-right:8px!important;background:none!important;border:0!important}.xtpill{flex:1;min-width:0;display:flex;align-items:center;background:#1f252b;border-radius:24px;padding:0 6px;color:#9aa4ad;min-height:48px}.xtpill>span{flex:none;width:40px;height:48px;display:flex;align-items:center;justify-content:center;align-self:flex-end;cursor:pointer}.xtpill textarea{flex:1!important;min-width:0;width:100%;margin:0!important;border:0!important;outline:0;background:transparent!important;color:#fff!important;padding:13px 4px!important;min-height:48px;max-height:120px;box-sizing:border-box;resize:none}.xtgo{flex:none;width:48px;height:48px;border-radius:50%;background:#dfe5ee;color:#10141a;display:flex;align-items:center;justify-content:center;cursor:pointer}';
document.head.appendChild(css);
const el=(tag,cls,html)=>{const e=document.createElement(tag);e.className=cls||'';if(html)e.innerHTML=html;return e};
const tap=(node,fn)=>{node.onclick=fn;return node};
const svg=d=>`<svg width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>`;
const sticker=svg("<path d='M21 12a9 9 0 1 1-9-9c0 6 3 9 9 9z'/><path d='M8 14q3 3 6 1M8 9h.01'/>");
const clip=svg("<path d='M21 11l-9 9a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8'/>");

function camera(){
  const i=el('input');i.type='file';i.accept='image/*';i.capture='environment';
  i.onchange=()=>i.files[0]&&attachMsgFile(i.files[0]);i.click();
}

function build(bar){
  const text=bar.querySelector('#cIx');if(!text)return;
  const pill=el('div','xtpill'),go=el('span','xtgo');
  pill.append(tap(el('span','',sticker),()=>epT()),text,tap(el('span','',clip),()=>scr('Attachments')),tap(el('span','',ic('camera',21)),camera));
  bar.textContent='';bar.append(pill,go);bar.dataset.wa=1;

  let state='idle',rec=null,panel=null,file=null,url='',timer=0;
  const icon=()=>{const n=state==='rec'?'stop':state==='ready'||text.value.trim()?'share':'mic';
    if(go.dataset.i!==n){go.dataset.i=n;go.innerHTML=n==='stop'?'■':ic(n,21)}};
  const reset=()=>{
    state='idle';clearInterval(timer);
    if(rec){rec.onstop=null;if(rec.state!=='inactive')rec.stop();rec.stream.getTracks().forEach(t=>t.stop());rec=null}
    if(url)URL.revokeObjectURL(url);url='';file=null;
    if(panel)panel.remove();panel=null;pill.style.display='';icon();
  };
  async function record(){
    if(!window.MediaRecorder||!navigator.mediaDevices)return toast('Voice notes are not supported on this browser');
    state='asking';
    let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}
    catch(e){state='idle';return toast('Allow microphone access to record a voice note')}
    if(!bar.isConnected){state='idle';return stream.getTracks().forEach(t=>t.stop())}
    const parts=[],began=Date.now(),time=el('b');
    rec=new MediaRecorder(stream);state='rec';
    panel=el('div','xtpill');panel.append(tap(el('span','','✕'),reset),time);
    pill.style.display='none';bar.insertBefore(panel,go);
    const tick=()=>{if(!bar.isConnected)return reset();const s=(Date.now()-began)/1000|0;time.textContent='● Recording '+(s/60|0)+':'+String(s%60).padStart(2,'0')};
    tick();timer=setInterval(tick,500);
    rec.ondataavailable=e=>parts.push(e.data);
    rec.onstop=()=>{
      clearInterval(timer);stream.getTracks().forEach(t=>t.stop());
      const type=(rec.mimeType||'audio/webm').split(';')[0],ext=/mp4/.test(type)?'m4a':/ogg/.test(type)?'ogg':'webm';
      file=new File(parts,'voice-'+Date.now()+'.'+ext,{type});url=URL.createObjectURL(file);
      const player=el('audio');player.controls=true;player.src=url;player.style.cssText='flex:1;min-width:0;height:40px';
      time.replaceWith(player);state='ready';icon();
    };
    rec.start();icon();
  }
  go.onmousedown=e=>e.preventDefault();
  go.onclick=()=>{
    if(state==='rec')return rec.stop();
    if(state==='ready'){const f=file;reset();return attachMsgFile(f)}
    if(state!=='idle')return;
    if(text.value.trim()){cSend();text.style.height='';icon();return}
    record().catch(e=>{reset();toast(e.message||'Could not record')});
  };
  text.addEventListener('input',icon);
  const watch=setInterval(()=>{if(!bar.isConnected){clearInterval(watch);reset()}else icon()},400);
  icon();
}
setInterval(()=>{const bar=document.querySelector('.cmpz:not([data-wa])');if(bar)build(bar)},250);
})();
