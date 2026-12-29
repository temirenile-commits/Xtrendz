/* Double tap a sticker you don't have: it opens in the composer's sticker editor,
   where you can edit it or add it as it is to any collection. */
(()=>{
let timer=0,last=null;
const composer=()=>{const f=document.querySelector('iframe[title="Message composer"]'),w=f&&f.contentWindow;return w&&w.eval('typeof studio')==='function'?w:null};
const digest=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).join(',');
const get=async url=>{const r=await fetch(url);if(!r.ok)throw new Error('Could not load this sticker');return r.blob()};

/* stickers are not photos: take off the picture link so a tap never opens the photo viewer */
function mark(){
  if(typeof CUR==='undefined'||CUR!=='PrivateChat')return;
  document.querySelectorAll('#tlx .mw').forEach((row,i)=>{
    const m=(CV[CN]||[])[i];
    if(!m||!m.a||!String(m.a[1]).startsWith('sticker-'))return;
    const img=row.querySelector('.bub img');
    if(!img)return;
    img.dataset.sticker=m.a[1];img.style.touchAction='manipulation';
    const link=img.closest('a');if(link)link.replaceWith(img);
  });
}
new MutationObserver(mark).observe(document.body,{childList:true,subtree:true});

/* the matching sound travels as its own file: sticksound-<same number> */
function soundOf(img){
  const id=(/^sticker-(\d+)\./.exec(img.dataset.sticker)||[])[1];
  const rows=[...document.querySelectorAll('#tlx .mw')];
  const i=(CV[CN]||[]).findIndex(m=>m.a&&String(m.a[1]).startsWith('sticksound-'+id+'.'));
  const audio=id&&i>=0&&rows[i]&&rows[i].querySelector('audio');
  return audio&&audio.src?audio.src:null;
}

async function open(img){
  const win=composer();
  if(!win)return toast('Stickers are still loading. Try again');
  if(!img.getAttribute('src'))return toast('This sticker is still loading');
  const blob=await get(img.src),hash=await digest(blob),mine=win.eval('mine');
  for(const item of mine.items){
    if(item.hash===hash||(item.blob&&item.blob.size===blob.size&&await digest(item.blob)===hash))return toast('Already in your collection: '+item.col);
  }
  const address=soundOf(img),sound=address?await get(address):null;
  win.eval('studio')();
  const doc=win.document,studio=doc.getElementById('studio');
  const give=(kind,data,name)=>{
    const input=[...studio.querySelectorAll('input[type=file]')].find(x=>x.accept.includes(kind));
    if(!input)return;
    const box=new win.DataTransfer();box.items.add(new win.File([data],name,{type:data.type}));
    input.files=box.files;input.dispatchEvent(new win.Event('change'));
  };
  give('image',blob,img.dataset.sticker);
  if(sound)give('audio',sound,'sound');

  const el=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n};
  const row=el('div'),select=el('select'),add=el('button','Add as it is');
  row.className='chips';row.style.cssText='align-items:center;gap:8px;padding:8px';
  const names=mine.cols.length?mine.cols:['My stickers'];
  names.forEach(c=>select.add(new win.Option(c,c)));select.add(new win.Option('＋ New collection',''));
  select.setAttribute('aria-label','Collection');add.type='button';add.className='go';
  add.onclick=()=>{
    const name=select.value||(win.prompt('Name the new collection')||'').trim().slice(0,30);
    if(!name)return;
    if(!mine.cols.includes(name))mine.cols.push(name);
    mine.items.push({id:Date.now(),name:'Saved sticker',col:name,kind:'image',blob,audio:sound,sound:!!sound,text:'',hash});
    win.eval('save()');studio.remove();toast('Added to '+name);
  };
  row.append(select,add,el('span','or edit it below'));
  studio.prepend(row);
}

window.addEventListener('click',e=>{
  const img=e.target.closest&&e.target.closest('#tlx img[data-sticker]');
  if(!img)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(timer&&last===img){
    clearTimeout(timer);timer=0;
    return void open(img).catch(x=>toast(x.message||'Could not open this sticker'));
  }
  clearTimeout(timer);last=img;
  /* a single tap still plays the sticker's sound */
  timer=setTimeout(()=>{timer=0;const badge=img.nextElementSibling;if(badge&&badge.textContent==='🔊')badge.click()},300);
},true);
mark();
})();
