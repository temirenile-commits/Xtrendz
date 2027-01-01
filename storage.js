/* Storage (general settings): wires the page's two switches and Clear cache, and shows what the app is using. */
(()=>{
const KEY='xt-storage';
let set={auto:true,high:false};
try{Object.assign(set,JSON.parse(localStorage.getItem(KEY)))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(set))}catch(e){}};

/* chat files are saved to the device only when this says yes (read by local-store.js) */
window.xtAutoDownload=()=>{
  const c=navigator.connection;
  return set.auto&&!(c&&(c.saveData||c.type==='cellular'));
};

/* with high quality off, photos are made smaller before the app reads them for upload */
async function shrink(file){
  if(!/^image\/(jpeg|webp)$/.test(file.type)||file.size<400000)return file;
  try{
    const img=await createImageBitmap(file),scale=Math.min(1,1920/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    const blob=await new Promise(ok=>canvas.toBlob(ok,file.type,.82));
    return blob&&blob.size<file.size?new File([blob],file.name,{type:blob.type,lastModified:file.lastModified}):file;
  }catch(e){return file}
}
const redone=new WeakSet();
window.addEventListener('change',e=>{
  const input=e.target;
  if(redone.has(input)||set.high||!input.matches||!input.matches('input[type=file]')||!window.DataTransfer)return;
  const files=[...input.files];
  if(!files.some(f=>/^image\/(jpeg|webp)$/.test(f.type)&&f.size>=400000))return;
  e.stopImmediatePropagation();
  Promise.all(files.map(shrink)).then(small=>{
    try{const dt=new DataTransfer();small.forEach(f=>dt.items.add(f));input.files=dt.files}catch(x){}
    redone.add(input);input.dispatchEvent(new Event('change',{bubbles:true}));redone.delete(input);
  });
},true);

const size=n=>n<1048576?(n/1024).toFixed(n?1:0)+' KB':(n/1048576).toFixed(1)+' MB';
const done=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function localDb(){
  if(!window.XtLocal||!AUTH.uid())return null;
  await XtLocal.messages('none');  /* lets local-store create its database first */
  return done(indexedDB.open('xtrend-local-'+AUTH.uid()));
}
async function usage(){
  const out={total:0,files:0,count:0,messages:0};
  if(navigator.storage&&navigator.storage.estimate)out.total=(await navigator.storage.estimate()).usage||0;
  const db=await localDb();
  if(db){
    const files=await done(db.transaction('files').objectStore('files').getAll());
    files.forEach(f=>{if(f.data){out.files+=f.data.byteLength;out.count++}});
    out.messages=await done(db.transaction('msg').objectStore('msg').count());
    db.close();
  }
  return out;
}
/* removes app caches and saved copies of chat files, but only copies the server can still give back */
async function clearCache(){
  if(!navigator.onLine)throw new Error('Connect to the internet first');
  let freed=0,kept=0;
  if(window.caches)await Promise.all((await caches.keys()).map(k=>caches.delete(k)));
  const db=await localDb();
  if(db){
    const files=await done(db.transaction('files').objectStore('files').getAll());
    for(const f of files.filter(f=>f.data)){
      let there=false;
      try{
        const url=await XDB.mediaUrl({bucket_id:'message-attachments',object_path:f.path,visibility:'private'});
        there=!!url&&(await fetch(url,{headers:{Range:'bytes=0-0'}})).ok;
      }catch(e){}
      if(there){await done(db.transaction('files','readwrite').objectStore('files').delete(f.id));freed+=f.data.byteLength}else kept++;
    }
    db.close();
  }
  return {freed,kept};
}

const row=(key,title,note)=>"<button type='button' class='xs-row' role='switch' data-st='"+key+"' aria-checked='"+set[key]+"'><span><b>"+title+"</b><small>"+note+"</small></span><span class='xs-sw'></span></button>";
const css=document.createElement('style');
css.textContent=`.xs-row{display:flex;gap:14px;align-items:center;justify-content:space-between;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;padding:14px 0}
.xs-row small{display:block;opacity:.75}.xs-sw{flex:none;width:52px;height:30px;border-radius:99px;background:#8886;position:relative}
.xs-sw::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0006}
[aria-checked=true]>.xs-sw{background:#1ed760}[aria-checked=true]>.xs-sw::after{left:25px}.xs-line{display:flex;justify-content:space-between;padding:6px 0}`;
document.head.appendChild(css);

async function figures(){
  const box=document.getElementById('xs-use');if(!box)return;
  try{
    const u=await usage();
    box.innerHTML="<b>Used on this device</b>"+[['Xtrendz in total',size(u.total)],['Saved chat files ('+u.count+')',size(u.files)],['Saved chat messages',u.messages]].map(([k,v])=>"<div class='xs-line'><span>"+k+"</span><b>"+v+"</b></div>").join('');
  }catch(e){box.textContent='Storage figures are not available right now.'}
}
function textEl(root,text){
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let n=walk.nextNode();n;n=walk.nextNode())if(n.nodeValue.trim()===text)return n.parentElement;
  return null;
}
function attach(){
  const main=document.getElementById('main');
  if(!main||document.getElementById('xtstorage'))return;
  const first=textEl(main,'Auto-download on Wi-Fi'),last=textEl(main,'Clear cache');
  if(!first||!last)return;
  let list=first.parentElement;
  while(list&&!list.contains(last))list=list.parentElement;
  if(!list)return;
  const kids=[...list.children],from=kids.findIndex(k=>k.contains(first)),to=kids.findIndex(k=>k.contains(last));
  if(from<0||to<from)return;
  const box=document.createElement('div');box.id='xtstorage';
  box.innerHTML="<div class='glass card' id='xs-use'>Checking storage...</div><div class='glass card'>"+row('auto','Auto-download on Wi-Fi','Save chat files to this device for offline use, but not on mobile data')+row('high','High media quality','Upload photos at full size. Uses more data')+"</div><button type='button' class='fol' id='xs-clear' style='width:100%;padding:13px'>Clear cache</button><small style='display:block;margin-top:8px'>Your messages and files stay on the server.</small>";
  list.insertBefore(box,kids[from]);
  kids.slice(from,to+1).forEach(k=>k.style.display='none');
  figures();
}
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('#xtstorage button');if(!t)return;
  e.stopPropagation();
  if(t.dataset.st){set[t.dataset.st]=!set[t.dataset.st];t.setAttribute('aria-checked',set[t.dataset.st]);save();if(set.auto&&window.XtLocal)XtLocal.sync();return}
  if(!confirm('Clear the cache and saved copies of chat files on this device?'))return;
  t.disabled=true;t.textContent='Clearing...';
  try{const r=await clearCache();toast('Freed '+size(r.freed)+(r.kept?'. Kept '+r.kept+' file(s) the server could not confirm':''))}
  catch(x){toast(x.message||'Could not clear the cache')}
  t.disabled=false;t.textContent='Clear cache';figures();
},true);
setInterval(attach,300);
})();
