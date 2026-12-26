/* News spacing and tabs, wallet recipient name, keyboard-style sticker panel, group info tabs, group status upload. */
(()=>{
const css=document.createElement('style');
css.textContent=`
.xp-tiles{align-items:stretch;margin-bottom:16px}.xp-tiles+*{margin-top:16px!important}.xp-tile{justify-content:center;padding:14px 4px;gap:8px;font-size:13px;line-height:1.25}
.xp-filters,.gtb{display:flex;flex-wrap:nowrap!important;gap:0!important;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid #8884;margin-bottom:12px}
.xp-filters .sc,.gtb button{flex:none;font:inherit;color:var(--mut);background:none!important;border:0!important;border-bottom:3px solid transparent!important;border-radius:0!important;box-shadow:none!important;padding:12px 14px!important}
.xp-filters .sc.on,.gtb button.on{color:inherit!important;border-bottom-color:currentColor!important;font-weight:600}
.xp-filters+hr{display:none}
body>.xs{position:fixed;left:0;right:0;bottom:0;width:100%;height:320px!important;margin:0!important;border-radius:0!important;padding-bottom:env(safe-area-inset-bottom,0px);z-index:60}
body.xskb .cmpz{margin-bottom:calc(320px + env(safe-area-inset-bottom,0px))!important}
body>.xs .xs-body .sc{display:inline-block;font-size:26px;padding:6px;margin:0}
#xtgi .gtp>*{margin:0 0 12px}#xtgi .gtp:empty:after{content:'Nothing here yet';color:var(--mut)}
.gst{max-width:520px;margin:0 auto}.gst textarea{width:100%;box-sizing:border-box;min-height:140px;background:#8882!important;color:inherit!important;border:1px solid #8885!important;border-radius:16px;padding:14px;font:inherit;resize:none}
.gsd{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:180px;margin:14px 0;border:2px dashed #8887;border-radius:16px;cursor:pointer;overflow:hidden;text-align:center}
.gsd img,.gsd video{width:100%;max-height:320px;object-fit:contain}.gsd input{display:none}`;
document.head.appendChild(css);

/* wallet: show who the address belongs to before money can be sent */
function wallet(){
  const i=document.querySelector("#xtw input[data-k='to']");if(!i||i.dataset.ux)return;i.dataset.ux=1;
  const send=i.closest('.card').querySelector('button'),out=document.createElement('small');
  out.style.cssText='display:block;padding:6px 0;font-weight:600';i.after(out);send.disabled=true;
  i.placeholder='XTU-XXXX-XXXX-XXXX';let t,n=0;
  i.oninput=()=>{clearTimeout(t);send.disabled=true;const v=i.value.trim().toUpperCase(),run=++n;out.textContent='';
    if(!/^XT[A-Z](-[A-Z0-9]{4}){3}$/.test(v))return;
    out.textContent='Checking...';
    t=setTimeout(async()=>{
      try{const r=await XDB.rest('rpc/wallet_resolve','POST',{p_address:v});if(run!==n)return;
        if(!r)out.textContent='No wallet found with this address';
        else if(r.is_self)out.textContent='This is your own wallet';
        else{out.textContent='\u2713 '+(r.name||r.username)+(r.username?' (@'+r.username+')':r.type==='group'?' (group)':'');send.disabled=false}
      }catch(e){if(run===n)out.textContent=e.message||'Could not check the address'}
    },400);
  };
}

/* stickers: a fixed, full width panel like a phone keyboard */
function stickers(){
  const s=document.querySelector('.xs'),bar=document.querySelector('.cmpz');
  if(s&&!bar)s.remove();else if(s&&s.parentNode!==document.body)document.body.appendChild(s);
  const on=!!(s&&bar);if(document.body.classList.contains('xskb')!==on)document.body.classList.toggle('xskb',on);
}

/* group info: sections become swipeable tabs */
const TABS=['Overview','Members','Settings'];
function group(){
  const box=$('xtgi');if(!box||!box.dataset.conv)return;
  let bar=box.querySelector(':scope>.gtb');
  if(!bar){
    bar=document.createElement('div');bar.className='gtb';
    TABS.forEach((t,i)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>show(box,i);bar.appendChild(b)});
    const panels=TABS.map(()=>{const p=document.createElement('div');p.className='gtp';return p});
    box.firstElementChild.after(bar,...panels);
    let x=0,y=0;
    box.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY};
    box.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
      if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))show(box,Math.max(0,Math.min(2,+box.dataset.tab+(dx<0?1:-1))))};
    show(box,+box.dataset.tab||0);
  }
  const panels=box.querySelectorAll(':scope>.gtp');
  [...box.children].slice(1).forEach(el=>{
    if(el===bar||el.classList.contains('gtp')||(el.id==='xtgs'&&!el.childNodes.length))return;
    const head=((el.querySelector('b,h3,h4')||el).textContent||'').toLowerCase();
    const i=el.id==='xtgs'?2:/member|add friend|invite|request/.test(head)?1:/setting|permission|admin|leave|delete|privacy|wallet|mute|report/.test(head)?2:0;
    panels[i].appendChild(el);
  });
}
function show(box,i){
  box.dataset.tab=i;
  box.querySelectorAll(':scope>.gtb button').forEach((b,j)=>b.classList.toggle('on',i===j));
  box.querySelectorAll(':scope>.gtp').forEach((p,j)=>p.hidden=i!==j);
}

/* group status: a proper upload area with a preview */
function status(){
  const t=document.querySelector("textarea[placeholder='Type a status or a caption']");if(!t||t.dataset.ux)return;t.dataset.ux=1;
  const wrap=t.parentElement,f=wrap.querySelector("input[type=file]");wrap.classList.add('gst');if(!f)return;
  const drop=document.createElement('label'),hint=document.createElement('div');drop.className='gsd';hint.textContent='+ Add a photo or video';
  f.before(drop);drop.append(f,hint);
  f.addEventListener('change',()=>{
    drop.querySelectorAll('img,video').forEach(e=>e.remove());
    const file=f.files[0];hint.textContent=file?'Tap to change':'+ Add a photo or video';if(!file)return;
    const m=document.createElement(/^video/.test(file.type)?'video':'img');m.src=URL.createObjectURL(file);m.muted=true;if(m.tagName==='VIDEO')m.controls=true;drop.prepend(m);
  });
}

/* news: swipe the stories to move between categories */
let nx=0,ny=0;
document.addEventListener('touchstart',e=>{nx=e.touches[0].clientX;ny=e.touches[0].clientY},{passive:true});
document.addEventListener('touchend',e=>{
  if(!e.target.closest||!e.target.closest('#xnl'))return;
  const dx=e.changedTouches[0].clientX-nx,dy=e.changedTouches[0].clientY-ny;
  if(Math.abs(dx)<60||Math.abs(dx)<2*Math.abs(dy))return;
  const all=[...document.querySelectorAll('.xp-filters .sc[data-cat]')],next=all[all.findIndex(c=>c.classList.contains('on'))+(dx<0?1:-1)];
  if(next)next.click();
},{passive:true});
function news(){
  const on=document.querySelector('.xp-filters .sc.on');if(!on||on.dataset.ux)return;on.dataset.ux=1;
  const bar=on.parentElement;bar.scrollLeft=on.offsetLeft-bar.offsetLeft-bar.clientWidth/2+on.offsetWidth/2;
}

new MutationObserver(()=>{wallet();stickers();group();status();news()}).observe(document.body,{childList:true,subtree:true});
})();
