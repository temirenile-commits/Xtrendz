/* Chat info keeps its original rows, connected to chat-media.js. Shared pages show the app background. */
(()=>{
const glass='background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.18)!important;-webkit-backdrop-filter:blur(18px) saturate(150%);backdrop-filter:blur(18px) saturate(150%);box-shadow:0 8px 28px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.12)!important;border-radius:20px';
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`.xt-glass,.xm>.card,#xgp .card{${glass}}
#xmchat.xt-source{display:none!important}
.xt-grid{display:grid!important;grid-template-columns:repeat(3,1fr);gap:12px;margin:12px 0}.xt-grid .xm-tile{aspect-ratio:3/5;border-radius:18px;overflow:hidden;background:#8882}
body.xt-shared #main{visibility:hidden}
.xm-page[data-screen]{background:transparent!important;top:var(--xt-top,0px)!important}
.xm-page[data-screen] .xm-head{${glass};padding:10px 12px!important;margin:8px 0 12px}
.xm-page[data-screen] .xm-row{${glass};padding:12px!important;margin-bottom:10px}
.xm-page[data-screen] .xm-row b{white-space:normal;overflow-wrap:anywhere}
.xm-tile em{position:absolute;left:6px;bottom:6px;z-index:1;padding:3px 8px;border-radius:10px;background:#000b;color:#fff;font:600 11px system-ui;pointer-events:none}`}));
const text=e=>e.textContent.replace(/\s+/g,' ').trim();

/* say what each tile is */
function label(){
  document.querySelectorAll('.xm-tile').forEach(t=>{
    const a=t.xmItem;if(!a||t.querySelector('em'))return;
    const tag=document.createElement('em');
    tag.textContent=/^sticker/i.test(a.file_name||'')?'Sticker':/^video/.test(a.mime_type)?'Video':'Picture';
    t.appendChild(tag);
  });
}

/* the original "Shared links" / "Shared files" row, whatever it is built from */
function oldRow(page,host,name){
  const whole=new RegExp('^'+name+' ?\\d+ (links?|files?)$');
  let el=[...page.querySelectorAll('*')].find(e=>!host.contains(e)&&!e.children.length&&text(e)===name);
  while(el&&el!==page&&!whole.test(text(el)))el=el.parentElement;
  if(!el||el===page)return null;
  while(el.parentElement!==page&&whole.test(text(el.parentElement)))el=el.parentElement;
  return el;
}
/* the three empty boxes sit just before the first row, possibly one wrapper up */
function oldGrid(row,page){
  for(let el=row;el&&el!==page;el=el.parentElement){
    const before=el.previousElementSibling;
    if(before)return !text(before)&&before.children.length>=3?before:null;
  }
  return null;
}
function connect(){
  const host=document.getElementById('xmchat');
  if(!host)return;
  const cards=[...host.children].filter(c=>c.classList.contains('card'));
  if(cards.length<3)return;
  const page=document.getElementById('main'),[media,links,files]=cards;
  if(!host.xtOld){
    const rows=[oldRow(page,host,'Shared links'),oldRow(page,host,'Shared files')];
    if(!rows[0]||!rows[1])return; /* original rows not found: leave the working sections visible */
    host.xtOld=rows;
    const grid=oldGrid(rows[0],page),live=media.querySelector('.gpg');
    if(grid){
      if(live&&live.children.length){live.className='xt-grid';grid.replaceWith(live)}
      else grid.replaceWith(Object.assign(document.createElement('p'),{textContent:'No photos or videos yet'}));
    }else if(live&&live.children.length){live.className='xt-grid';rows[0].before(live)}
    host.classList.add('xt-source');
    rows.forEach((row,i)=>{
      const source=(i?files:links).querySelector('.xm-row');
      if(!source)return;
      const found=(text(source).match(/\d+ (links?|files?)/)||[])[0];
      const count=[...row.querySelectorAll('*')].find(e=>!e.children.length&&/^\d+ (links?|files?)$/.test(text(e)));
      if(found&&count)count.textContent=found;
      row.classList.add('xt-glass');row.style.cursor='pointer';
      row.onclick=e=>{e.stopPropagation();if(/^0 /.test(found||'0 '))toast('Nothing shared yet');else source.click()};
    });
  }
}
function shared(){
  const open=document.querySelector('.xm-page[data-screen]');
  document.body.classList.toggle('xt-shared',!!open);
  if(!open)return;
  const bar=document.querySelector('header'),main=document.getElementById('main');
  const top=bar?bar.getBoundingClientRect().bottom:Math.min(120,Math.max(0,main.getBoundingClientRect().top));
  open.style.setProperty('--xt-top',Math.max(0,top)+'px');
}
function run(){connect();label();shared()}
new MutationObserver(run).observe(document.body,{childList:true,subtree:true});
run();
})();
