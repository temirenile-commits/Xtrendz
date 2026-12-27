/* View once posts in the feed: the usual post card with a view once box in place of the text. Loads after the other post wrappers. */
(()=>{
const RX=/#once=([0-9a-f-]{36})/i;
const seen=()=>{try{return JSON.parse(localStorage.getItem('xt-once-seen'))||[]}catch(e){return []}};
const remember=id=>{try{localStorage.setItem('xt-once-seen',JSON.stringify([...seen(),id].slice(-500)))}catch(e){}};
const eye="<svg viewBox='0 0 24 24' width='1em' height='1em'><path fill='currentColor' fill-rule='evenodd' d='M1 12C4 7 8 5 12 5s8 2 11 7c-3 5-7 7-11 7S4 17 1 12zm11-4a4 4 0 100 8 4 4 0 000-8zm0 2.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3z'/></svg>";
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.vo1b{margin:10px 0;padding:28px 12px;border:1px solid #8884;border-radius:18px;background:#8881;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;cursor:pointer}
.vo1b i{width:58px;height:58px;border:2px dashed currentColor;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:30px}.vo1b span{color:var(--mut)}
.vo1v{position:fixed;inset:0;z-index:200;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px}
.vo1v img,.vo1v video{max-width:100%;max-height:80%}.vo1v p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:20px;overflow:auto;max-height:80%}`}));

/* the same card as every other post; only the text is swapped for the view once box */
const base=postH;
postH=function(p){
  const hit=RX.exec(p&&p.tx||'');if(!hit)return base(p);
  if(seen().includes(hit[1]))return `<article id='p${p.id}' hidden></article>`;
  return base(p).replace(/<div class='ptx'>[\s\S]*?<\/div>/,()=>`<div class='vo1b' data-once='${hit[1]}' data-post='${esc(p.id)}'><i>${eye}</i><b>Tap to view once</b><span>This post will disappear<br>from chat after being viewed.</span></div>`);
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
  const box=e.target.closest&&e.target.closest('[data-once]');
  if(box){e.stopPropagation();view(box)}
},true);
if(/#once=/.test(document.body.textContent))openS(CUR,1);
})();
