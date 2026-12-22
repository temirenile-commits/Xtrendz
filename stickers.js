/* Xtrendz stickers: bottom sheet with categories and manage mode. Stickers stay on this device. */
(()=>{
let db,view='all',cat='',query='',searching=false,editing=false,sheet=null,picked=new Set();
const CATS=[['hi','👋 Hi'],['haha','😂 Haha'],['love','❤️ Love'],['sad','😢 Sad'],['wow','😮 Wow']];
const open=()=>db||(db=new Promise((ok,no)=>{const r=indexedDB.open('xt-stickers',1);r.onupgradeneeded=()=>r.result.createObjectStore('s',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>{db=null;no(r.error)}}));
const run=async(mode,fn)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('s',mode),r=fn(t.objectStore('s'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
const save=s=>run('readwrite',o=>o.put(s));
const fail=e=>toast((e&&e.message)||'Stickers are not available on this device');
const el=(tag,cls,text,fn)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(fn)e.onclick=fn;return e};

document.head.appendChild(el('style','',`
#tlx{flex:1 1 0!important;min-height:0!important;max-height:none!important;height:auto!important;overflow-y:auto!important}
#epx{flex:0 0 auto!important;height:auto!important}
.xs{flex:none;height:44vh;display:flex;flex-direction:column;background:#141a1f;color:#cfd5da;border-radius:24px 24px 0 0;margin-top:8px}
.xs:before{content:'';width:64px;height:5px;border-radius:3px;background:#8a9196;margin:8px auto}
.xs-top,.xs-row,.xs-foot{display:flex;align-items:center;gap:8px;padding:4px 12px;flex:none}
.xs-top{justify-content:space-between}.xs-top>span{cursor:pointer;min-width:56px;text-align:center}
.xs-seg{display:flex;border:1px solid #3a4248;border-radius:20px;overflow:hidden}.xs-seg span{padding:6px 28px;cursor:pointer}
.xs .on{background:#2b3238}
.xs-row{overflow-x:auto}.xs-row span{white-space:nowrap;border:1px solid #3a4248;border-radius:18px;padding:6px 14px;cursor:pointer}
.xs-body{flex:1;min-height:0;overflow-y:auto;padding:4px 8px}
.xs-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}
.xs-cell{position:relative;aspect-ratio:1;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-direction:column;font-size:12px;text-align:center}
.xs-cell img{width:100%;height:100%;object-fit:contain}
.xs-new{background:#232a30;border-radius:12px}.xs-new b{font-size:26px;color:#8b6cf6}
.xs-tick{position:absolute;top:2px;right:2px;width:22px;height:22px;border:3px solid #ddd;border-radius:50%;background:#0006}.xs-tick.on{background:#8b6cf6}
.xs-foot{justify-content:center;gap:32px}.xs-foot span{padding:4px 14px;border-radius:12px;font-size:22px;cursor:pointer}`));

async function add(blob,category){
  await save({id:Date.now(),name:(prompt('Name this sticker')||'Sticker').slice(0,30),cat:category,blob,used:0,fav:false});
  view='all';cat='';draw();
}
function create(){
  const input=el('input');input.type='file';input.accept='image/*';
  input.onchange=async()=>{
    try{
      const img=await createImageBitmap(input.files[0],{imageOrientation:'from-image'});
      const k=Math.min(1,512/Math.max(img.width,img.height)),c=el('canvas');
      c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const blob=await new Promise(r=>c.toBlob(r,'image/webp',.9));
      choose('Pick a category',v=>add(blob,v).catch(fail));
    }catch(e){toast('Could not make a sticker from that picture')}
  };
  input.click();
}
/* category chooser shown inside the sheet */
function choose(title,done){
  if(!sheet)return;
  const row=el('div','xs-row');
  CATS.forEach(([k,label])=>row.appendChild(el('span','',label,()=>done(k))));
  row.appendChild(el('span','','None',()=>done('')));
  sheet.textContent='';sheet.append(el('div','xs-top',title),row);
}
async function send(s){
  const ext=s.blob.type==='image/webp'?'webp':'png';
  attachMsgFile(new File([s.blob],'sticker-'+Date.now()+'.'+ext,{type:s.blob.type}));
  close();s.used=Date.now();await save(s).catch(fail);
}
function cell(s){
  const c=el('div','xs-cell'),img=el('img'),u=URL.createObjectURL(s.blob);
  img.onload=img.onerror=()=>URL.revokeObjectURL(u);img.src=u;img.alt=s.name;c.appendChild(img);
  if(editing)c.appendChild(el('i','xs-tick'+(picked.has(s.id)?' on':'')));
  c.onclick=()=>{if(!editing)return send(s);picked.has(s.id)?picked.delete(s.id):picked.add(s.id);draw()};
  return c;
}
async function fill(body){
  const all=(await run('readonly',o=>o.getAll())).sort((a,b)=>b.used-a.used||b.id-a.id);
  const match=all.filter(s=>(!cat||s.cat===cat)&&(s.name+' '+(s.cat||'')).toLowerCase().includes(query));
  const favs=match.filter(s=>s.fav),main=el('div','xs-grid');
  body.textContent='';
  if(view==='all'){
    const tile=el('div','xs-cell xs-new','',create);tile.append(el('b','','+'),el('span','','Create sticker'));
    main.appendChild(tile);match.forEach(s=>main.appendChild(cell(s)));body.appendChild(main);
  }
  if(favs.length){const g=el('div','xs-grid');favs.forEach(s=>g.appendChild(cell(s)));body.append(el('p','','Favorites'),g)}
  else if(view==='fav')body.textContent='No favourites yet. Use Manage to add some.';
}
async function each(fn){
  const all=await run('readonly',o=>o.getAll());
  for(const s of all.filter(x=>picked.has(x.id)))await fn(s);
  editing=false;picked.clear();draw();
}
function draw(){
  if(!sheet)return;
  sheet.textContent='';
  const top=el('div','xs-top'),body=el('div','xs-body');
  if(editing){
    top.append(el('span','','✕',()=>{editing=false;picked.clear();draw()}),el('b','','Edit '+(picked.size||'')),
      el('span','','★',()=>each(s=>{s.fav=!s.fav;return save(s)}).catch(fail)),
      el('span','','Category',()=>picked.size&&choose('Move to',v=>each(s=>{s.cat=v;return save(s)}).catch(fail))),
      el('span','','🗑',()=>picked.size&&confirm('Delete '+picked.size+' sticker(s)?')&&each(s=>run('readwrite',o=>o.delete(s.id))).catch(fail)));
  }else{
    const seg=el('div','xs-seg');
    seg.append(el('span',view==='emoji'?'on':'','☺',()=>{view='emoji';draw()}),el('span',view==='emoji'?'':'on','▢',()=>{view='all';draw()}));
    top.append(el('span','','🔍',()=>{searching=!searching;query='';view='all';draw()}),seg,el('span','','Manage',()=>{editing=true;view='all';draw()}));
  }
  sheet.appendChild(top);
  if(view==='emoji'){
    EMJ.forEach(m=>body.appendChild(el('span','sc',m,()=>{const t=$('cIx');t.value+=m;t.dispatchEvent(new Event('input'))})));
  }else{
    if(searching){
      const input=el('input');input.placeholder='Search stickers';input.value=query;input.style.cssText='margin:4px 12px';
      input.oninput=()=>{query=input.value.toLowerCase();fill(body).catch(fail)};sheet.appendChild(input);
    }
    if(!editing){
      const chips=el('div','xs-row');
      CATS.forEach(([k,label])=>chips.appendChild(el('span',cat===k?'on':'',label,()=>{cat=cat===k?'':k;view='all';draw()})));
      sheet.appendChild(chips);
    }
    fill(body).catch(fail);
  }
  const foot=el('div','xs-foot');
  foot.append(el('span',view==='all'?'on':'','🕘',()=>{view='all';draw()}),el('span',view==='fav'?'on':'','☆',()=>{view='fav';draw()}));
  sheet.append(body,foot);
}
function close(){if(sheet)sheet.remove();sheet=null;editing=false;picked.clear()}
window.epT=()=>{
  if(sheet&&sheet.isConnected){close();const t=$('cIx');if(t)t.focus();return}
  const bar=document.querySelector('.cmpz');if(!bar)return;
  if(document.activeElement)document.activeElement.blur();
  sheet=el('div','xs');bar.after(sheet);draw();
};
document.addEventListener('focusin',e=>{if(e.target.id==='cIx')close()});

/* keyboard icon while the sheet is open; stickers sit in the chat without a bubble */
let icon='';
setInterval(()=>{
  if(CUR!=='PrivateChat')return;
  const b=document.querySelector('.xtpill>span');
  if(b){const on=!!(sheet&&sheet.isConnected);if(on&&!b.dataset.kb){icon=b.innerHTML;b.textContent='⌨';b.dataset.kb=1}else if(!on&&b.dataset.kb){b.innerHTML=icon;delete b.dataset.kb}}
  document.querySelectorAll('#tlx .mw').forEach((w,i)=>{
    const m=(CV[CN]||[])[i],img=w.querySelector('.bub img');
    if(!img||!m||!m.a||!/^sticker-/.test(m.a[1]))return;
    Object.assign(img.closest('.bub').style,{background:'none',border:'0',boxShadow:'none',padding:'0'});
    img.style.maxWidth=img.style.maxHeight='180px';img.alt='Sticker';
  });
},300);
})();
