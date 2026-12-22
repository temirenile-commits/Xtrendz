/* Xtrendz stickers: make your own, kept on this device, sent as private chat attachments. */
(()=>{
let db,tab='all',query='';
const open=()=>db||(db=new Promise((ok,no)=>{const r=indexedDB.open('xt-stickers',1);r.onupgradeneeded=()=>r.result.createObjectStore('s',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>{db=null;no(r.error)}}));
const run=async(mode,fn)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('s',mode),r=fn(t.objectStore('s'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
const save=s=>run('readwrite',o=>o.put(s));
const fail=e=>toast((e&&e.message)||'Stickers are not available on this device');
const el=(tag,text,cls,fn)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(fn)e.onclick=fn;return e};
const pic=(s,size)=>{const i=el('img'),u=URL.createObjectURL(s.blob);i.onload=i.onerror=()=>URL.revokeObjectURL(u);i.src=u;i.alt=s.name;i.style.cssText='width:'+size+'px;height:'+size+'px;object-fit:contain;cursor:pointer';return i};

function create(){
  const input=el('input');input.type='file';input.accept='image/*';
  input.onchange=async()=>{
    try{
      const img=await createImageBitmap(input.files[0],{imageOrientation:'from-image'});
      const k=Math.min(1,512/Math.max(img.width,img.height)),c=document.createElement('canvas');
      c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const blob=await new Promise(r=>c.toBlob(r,'image/webp',.9));
      await save({id:Date.now(),name:(prompt('Name this sticker')||'Sticker').slice(0,30),blob,used:0,fav:false});
      tab='all';draw();
    }catch(e){toast('Could not make a sticker from that picture')}
  };
  input.click();
}

function preview(box,s){
  box.textContent='';
  const bar=el('div');
  bar.append(
    el('span','Send','sc',async()=>{
      const ext=s.blob.type==='image/webp'?'webp':'png';
      attachMsgFile(new File([s.blob],'sticker-'+Date.now()+'.'+ext,{type:s.blob.type}));
      $('epx').textContent='';s.used=Date.now();await save(s).catch(fail);
    }),
    el('span',s.fav?'★ Favourite':'☆ Favourite','sc',async()=>{s.fav=!s.fav;await save(s).catch(fail);preview(box,s)}),
    el('span','Delete','sc',async()=>{await run('readwrite',o=>o.delete(s.id)).catch(fail);draw()}),
    el('span','Back','sc',draw));
  box.append(pic(s,160),bar);
}

async function grid(box){
  const all=await run('readonly',o=>o.getAll());
  const list=all.filter(s=>(tab!=='fav'||s.fav)&&s.name.toLowerCase().includes(query)).sort((a,b)=>b.used-a.used||b.id-a.id);
  box.textContent='';
  if(!list.length)box.textContent=query?'No matching stickers':tab==='fav'?'No favourites yet':'No stickers yet. Tap + Create to make one.';
  list.forEach(s=>{const i=pic(s,72);i.onclick=()=>preview(box,s);box.appendChild(i)});
}

function draw(){
  const panel=$('epx');if(!panel)return;
  panel.textContent='';
  const tabs=el('div'),box=el('div');
  box.style.cssText='display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-height:190px;overflow-y:auto;padding:8px';
  [['all','Stickers'],['fav','Favourites'],['emoji','Emoji']].forEach(([k,label])=>tabs.appendChild(el('span',label,'sc'+(tab===k?' on':''),()=>{tab=k;draw()})));
  tabs.appendChild(el('span','+ Create','sc',create));
  panel.append(tabs);
  if(tab==='emoji')EMJ.forEach(m=>box.appendChild(el('span',m,'sc',()=>{$('cIx').value+=m;$('cIx').dispatchEvent(new Event('input'))})));
  else{
    const search=el('input');search.placeholder='Search stickers';search.value=query;search.style.cssText='width:100%;box-sizing:border-box';
    search.oninput=()=>{query=search.value.toLowerCase();grid(box).catch(fail)};
    panel.append(search);grid(box).catch(fail);
  }
  panel.append(box);
}
window.epT=()=>{const p=$('epx');if(p.firstChild)p.textContent='';else draw()};

/* stickers sit in the chat without a bubble */
setInterval(()=>{
  if(CUR!=='PrivateChat')return;
  document.querySelectorAll('#tlx .mw').forEach((w,i)=>{
    const m=(CV[CN]||[])[i],img=w.querySelector('.bub img');
    if(!img||!m||!m.a||!/^sticker-/.test(m.a[1]))return;
    Object.assign(img.closest('.bub').style,{background:'none',border:'0',boxShadow:'none',padding:'0'});
    img.style.maxWidth=img.style.maxHeight='150px';img.alt='Sticker';
  });
},300);
})();
