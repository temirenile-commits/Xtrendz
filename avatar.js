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
