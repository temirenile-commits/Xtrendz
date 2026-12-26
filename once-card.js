/* View once posts in the feed: the card from the Xtrendz design, opened in place. Loads after the other post wrappers. */
(()=>{
const RX=/#once=([0-9a-f-]{36})/i,meta={},want=new Set();let timer=0;
const seen=()=>{try{return JSON.parse(localStorage.getItem('xt-once-seen'))||[]}catch(e){return []}};
const remember=id=>{try{localStorage.setItem('xt-once-seen',JSON.stringify([...seen(),id].slice(-500)))}catch(e){}};
const eye="<svg viewBox='0 0 24 24' width='1em' height='1em'><path fill='currentColor' fill-rule='evenodd' d='M1 12C4 7 8 5 12 5s8 2 11 7c-3 5-7 7-11 7S4 17 1 12zm11-4a4 4 0 100 8 4 4 0 000-8zm0 2.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3z'/></svg>";
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
article.vo1{background:#101116!important;color:#fff;border:1px solid #2c2e36!important;border-radius:24px!important;padding:16px!important}
.vo1h{display:flex;align-items:center;gap:12px}.vo1h .av{flex:none;width:52px;height:52px;border-radius:50%;background:#333 center/cover}
.vo1h>div:nth-child(2){flex:1;min-width:0}.vo1h b{display:block;font-size:18px}.vo1h small{color:#8d8f97;font-size:14px}
.vo1p{flex:none;display:flex;align-items:center;gap:6px;align-self:flex-start;border:1px solid #45474f;background:#1b1c22;border-radius:99px;padding:6px 12px;font-size:13px}
.vo1b{position:relative;overflow:hidden;margin:14px 0;aspect-ratio:3/2;border:1px solid #34363e;border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;cursor:pointer;background:#171920}
.vo1b:before{content:'';position:absolute;inset:-30px;filter:blur(28px);background:radial-gradient(circle at 50% 35%,#0b0b0e 0 16%,transparent 34%),radial-gradient(circle at 80% 25%,#3a3f52,transparent 50%),radial-gradient(circle at 55% 100%,#3b2b27,transparent 45%),#1d202a}
.vo1b>*{position:relative}.vo1b i{width:70px;height:70px;border:2px dashed #cfd0d4;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:40px}
.vo1b strong{font-size:19px;margin:12px 0 8px}.vo1b span{color:#8d8f97;font-size:15px;line-height:1.4}
.vo1f{display:flex;justify-content:space-between;align-items:center;padding:0 6px}.vo1f b{color:#8b6cf6;font-size:17px;display:flex;align-items:center;gap:10px}.vo1f b em{font-style:normal;font-size:26px;line-height:1}.vo1f small{color:#8d8f97}
.vo1v{position:fixed;inset:0;z-index:200;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px}
.vo1v img,.vo1v video{max-width:100%;max-height:80%}.vo1v p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:20px;overflow:auto;max-height:80%}`}));

function card(p,id){
  const m=meta[p.id]||{},when=m.created_at?new Date(m.created_at):null,av=m.author_avatar_url;
  return `<article class='glass card post vo1' id='p${p.id}'><div class='vo1h'><div class='av'${av&&!/['"()\\\s]/.test(av)?` style='background-image:url(${av})'`:''}></div><div><b>${esc(m.author_display_name||p.by)}</b><small>@${esc(m.author_username||p.username||'')}${when?' \u00b7 '+when.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):''}</small></div><div class='vo1p' data-vomenu='${esc(p.id)}'>${eye} View Once</div></div><div id='pmn${p.id}'></div><div class='vo1b' data-once='${id}' data-post='${esc(p.id)}'><i>${eye}</i><strong>Tap to view once</strong><span>This post will disappear<br>from chat after being viewed.</span></div><div class='vo1f'><b><em>\ud835\udd4f</em>Xtrendz</b><small>${when?when.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):''}</small></div></article>`;
}
async function details(){
  const ids=[...want];want.clear();
  try{(await XDB.rest('feed_posts?select=id,created_at,author_username,author_display_name,author_avatar_url&id=in.('+ids+')')).forEach(r=>{
    meta[r.id]=r;const el=$('p'+r.id);if(el&&el.classList.contains('vo1'))postR(r.id)})}catch(e){}
}
const base=postH;
postH=function(p){
  const hit=RX.exec(p&&p.tx||'');if(!hit)return base(p);
  if(seen().includes(hit[1]))return `<article id='p${p.id}' hidden></article>`;
  if(!meta[p.id]){meta[p.id]={};want.add(p.id);clearTimeout(timer);timer=setTimeout(details,50)}
  return card(p,hit[1]);
};
async function view(box){
  const id=box.dataset.once,post=box.dataset.post;
  if(box.dataset.busy)return;box.dataset.busy=1;
  const gone=()=>{remember(id);const el=$('p'+post);if(el)el.hidden=true};
  let r;
  try{r=await XDB.rest('rpc/once_open','POST',{p_id:id})}
  catch(e){delete box.dataset.busy;if(/already viewed|no longer available/i.test(e.message))gone();return toast(e.message||'Could not open')}
  const v=document.createElement('div');v.className='vo1v';
  const m=document.createElement(r.kind==='image'?'img':r.kind==='video'?'video':'p');
  if(r.kind==='image')m.src=r.content;else if(r.kind==='video'){m.src=r.content;m.autoplay=true;m.controls=true;m.playsInline=true;m.setAttribute('controlsList','nodownload')}else m.textContent=r.content;
  const b=document.createElement('button');b.className='fol';b.textContent='Close';b.onclick=()=>v.remove();
  v.append(m,b);document.body.appendChild(v);gone();
}
document.addEventListener('click',e=>{
  if(!e.target.closest)return;
  const box=e.target.closest('[data-once]'),menu=e.target.closest('[data-vomenu]');
  if(box){e.stopPropagation();view(box)}else if(menu){e.stopPropagation();pm(menu.dataset.vomenu)}
},true);
if(/#once=/.test(document.body.textContent))openS(CUR,1);
})();
