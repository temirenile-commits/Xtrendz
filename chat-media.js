/* Shared media, links and files: a short preview on the chat info page, full-screen lists behind it,
   and a preview card under links in messages. */
(()=>{
const URLS=/https?:\/\/[^\s<>"']+/g,PRIVATE=/#(once|gift|gpoll|join)=/;
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xm .gpg{margin-top:8px}.xm-tile{position:relative;border:0;padding:0;overflow:hidden;cursor:pointer;color:#fff;font:700 20px system-ui}
.xm-tile img,.xm-tile video{width:100%;height:100%;object-fit:cover}.xm-tile span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#0009}
.xm-row{display:flex;align-items:center;gap:12px;padding:10px 0;cursor:pointer;min-width:0}.xm-row>div{flex:1;min-width:0}.xm-row b,.xm-row small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xm-row small{opacity:.65}
.xm-logo{flex:none;width:46px;height:46px;border-radius:12px;background:#8884 center/cover;display:flex;align-items:center;justify-content:center;font-weight:700;overflow:hidden}.xm-logo img{width:28px;height:28px}
.xm-copy{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:#8883;color:inherit;font-size:18px;cursor:pointer}
.xm-page{position:fixed;inset:0;z-index:9000;background:#0e1114;color:#fff;overflow-y:auto;padding:0 12px calc(16px + env(safe-area-inset-bottom,0px))}
.xm-head{position:sticky;top:0;background:#0e1114;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 0 10px;z-index:1;font-size:18px;font-weight:700}
.bub .xm-row{margin-top:6px;padding:8px;border-radius:12px;background:#8883;max-width:260px}`}));
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const site=link=>{try{return new URL(link).hostname.replace(/^www\./,'')}catch(e){return 'link'}};

/* the site's own icon; its first letter if it has none */
function logo(link){
  const box=el('span','xm-logo'),img=el('img'),host=site(link);
  img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>{box.textContent=host.charAt(0).toUpperCase()};
  try{img.src=new URL(link).origin+'/favicon.ico'}catch(e){}
  box.appendChild(img);return box;
}
const copy=text=>{const b=el('button','xm-copy','\u29c9');b.setAttribute('aria-label','Copy');b.onclick=async e=>{e.stopPropagation();try{await navigator.clipboard.writeText(text);toast('Copied')}catch(x){toast('Could not copy')}};return b};
function row(icon,title,sub,action,extra){
  const r=el('div','xm-row'),m=el('div');m.append(el('b','',title),el('small','',sub));r.append(icon,m);if(extra)r.append(extra);
  r.onclick=e=>{e.stopPropagation();action()};return r;
}
const linkRow=(link,extra)=>row(logo(link),site(link),link,()=>window.open(link,'_blank','noopener,noreferrer'),extra);
const address=a=>XDB.mediaUrl({bucket_id:'message-attachments',object_path:a.storage_path,visibility:'private'});
async function download(a){
  try{
    const r=await fetch(await address(a));if(!r.ok)throw 0;
    const u=URL.createObjectURL(await r.blob()),l=el('a');l.href=u;l.download=a.file_name||'file';document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
  }catch(e){toast('Could not download this file')}
}
const fileRow=a=>{const name=a.file_name||'File';return row(el('span','xm-logo',(name.split('.').pop()||'file').slice(0,4).toUpperCase()),name,a.mime_type||'File',()=>download(a),copy(name))};

/* pictures and videos load only when they scroll into view */
const lazy=new IntersectionObserver(seen=>seen.forEach(async s=>{
  if(!s.isIntersecting)return;lazy.unobserve(s.target);
  const a=s.target.xmItem;
  try{const u=await address(a),m=el(a.mime_type[0]==='v'?'video':'img');if(m.tagName==='VIDEO'){m.preload='metadata';m.playsInline=true}m.src=u;s.target.prepend(m)}catch(e){}
}));
function tile(a,onTap){
  const t=el('div','xm-tile');t.xmItem=a;lazy.observe(t);
  t.onclick=onTap||(()=>{const m=t.querySelector('img,video');if(!m)return;
    const over=el('div','xm-page'),big=m.cloneNode();over.style.cssText='display:flex;align-items:center;justify-content:center;z-index:9500';
    big.style.cssText='max-width:100%;max-height:100%';if(big.tagName==='VIDEO'){big.controls=true;big.autoplay=true;big.setAttribute('controlsList','nodownload')}
    over.onclick=e=>{if(e.target!==big||big.tagName==='IMG')over.remove()};over.append(big);document.body.append(over)});
  return t;
}
function page(title,fill){
  const p=el('div','xm-page'),head=el('div','xm-head'),back=el('button','xm-copy','\u2039'),body=el('div');
  back.setAttribute('aria-label','Back');back.onclick=()=>p.remove();head.append(back,el('span','',title));
  p.append(head,body);p.dataset.screen=CUR;fill(body);document.body.append(p);
}
setInterval(()=>document.querySelectorAll('.xm-page[data-screen]').forEach(p=>{if(p.dataset.screen!==CUR)p.remove()}),500);

async function cards(host,conv){
  const rows=await XDB.rest('messages?select=body,message_attachments(storage_path,file_name,mime_type)&deleted_at=is.null&conversation_id=eq.'+encodeURIComponent(conv)+'&order=created_at.desc&limit=1000');
  /* sticker sound files belong to their sticker, so they are not listed as files */
  const all=rows.flatMap(r=>r.message_attachments||[]).filter(a=>!/^sticksound-/.test(a.file_name||''));
  const pics=all.filter(a=>/^(image|video)\//.test(a.mime_type)),files=all.filter(a=>!pics.includes(a));
  const links=[...new Set(rows.flatMap(r=>String(r.body||'').match(URLS)||[]))].filter(l=>!PRIVATE.test(l));
  const card=title=>{const c=el('div','glass card');c.append(el('b','',title));return c};
  const media=card('Photos and videos ('+pics.length+')'),grid=el('div','gpg');media.append(grid);
  const openMedia=()=>page('Photos and videos ('+pics.length+')',body=>{const g=el('div','gpg');pics.forEach(a=>g.append(tile(a)));body.append(g)});
  pics.slice(0,6).forEach((a,i)=>{
    const more=i===5&&pics.length>6,t=tile(a,more?openMedia:null);
    if(more)t.append(el('span','','+'+(pics.length-5)));
    grid.append(t);
  });
  if(pics.length>6){const b=el('button','fol','See all');b.style.cssText='width:100%;margin-top:10px';b.onclick=openMedia;media.append(b)}
  const summary=(title,icon,count,word,list,draw)=>{const c=card(title);c.append(row(icon,count+' '+word+(count===1?'':'s'),count?'Tap to see all':'Nothing shared yet',()=>{if(count)page(title,body=>list.forEach(x=>body.append(draw(x))))},el('span','','\u203a')));return c};
  host.replaceChildren(media,
    summary('Shared links',links.length?logo(links[0]):el('span','xm-logo','\ud83d\udd17'),links.length,'link',links,l=>linkRow(l,copy(l))),
    summary('Shared files',el('span','xm-logo','\ud83d\udcc4'),files.length,'file',files,fileRow));
}
function mount(host,conv){
  host.classList.add('xm');
  cards(host,conv).catch(e=>{host.textContent=e.message||'Could not load shared items'});
}

/* group page: replace the long grid in the Overview tab */
function groups(){
  const root=$('xgp'),pane=root&&root.querySelector("[data-p='0']");
  if(!pane||pane.dataset.xm||!pane.querySelector('.gpg')||!root.dataset.conv)return;
  pane.dataset.xm=1;
  const host=el('div');[...pane.children].slice(0,3).forEach(c=>c.remove());pane.prepend(host);mount(host,root.dataset.conv);
}
/* link previews under messages */
function previews(){
  document.querySelectorAll('#tlx .bub').forEach(b=>{
    if(b.dataset.xl)return;b.dataset.xl=1;
    const link=(b.textContent.match(URLS)||[]).find(l=>!PRIVATE.test(l));
    if(link)b.appendChild(linkRow(link));
  });
}
new MutationObserver(()=>{groups();previews()}).observe(document.body,{childList:true,subtree:true});

/* one-to-one chat info gets the same three cards */
const info=S.ChatInfo;
S.ChatInfo=a=>{
  if(GR)return info(a);
  setTimeout(()=>{const host=$('xmchat'),c=IB.find(c=>c.n===CN&&c.k!=='g');if(host&&c&&c.dbid)mount(host,c.dbid)},60);
  return info(a)+"<div id='xmchat'></div>";
};
})();
