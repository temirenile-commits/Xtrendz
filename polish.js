/* Xtrendz polish: swipeable categories, news search, video cover pictures and movie previews. Loaded last. */
(()=>{
const css=document.createElement('style');
css.textContent=`.xp-filters{flex-wrap:nowrap;overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none;padding-bottom:2px}
.xp-filters::-webkit-scrollbar{display:none}.xp-filters .sc{flex:none;scroll-snap-align:start}
#xnq{display:block;width:100%;box-sizing:border-box;font:inherit;color:inherit;background:#8882;border:1px solid #8886;border-radius:99px;padding:12px 18px}
video.xm-poster{display:block;object-fit:cover;pointer-events:none}`;
document.head.appendChild(css);

/* ---- cover pictures: take a frame that is not black from the video ---- */
const memory=new Map(),KEY='xt-cover:';
const once=(node,name)=>new Promise((ok,no)=>{const t=setTimeout(no,15000);
  node.addEventListener(name,()=>{clearTimeout(t);ok()},{once:true});node.addEventListener('error',()=>{clearTimeout(t);no()},{once:true})});
function draw(source,w,h){
  const s=Math.min(1,360/w),c=document.createElement('canvas');c.width=Math.max(1,w*s|0);c.height=Math.max(1,h*s|0);
  const x=c.getContext('2d');x.drawImage(source,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height).data;let sum=0,n=0;
  for(let i=0;i<d.length;i+=400){sum+=d[i]+d[i+1]+d[i+2];n+=3}
  return {light:sum/n,url:c.toDataURL('image/jpeg',.7)};
}
let queue=Promise.resolve();
function frame(src){
  const id=src.split(/[?#]/)[0];
  if(memory.has(id))return memory.get(id);
  try{const saved=localStorage.getItem(KEY+id);if(saved)return Promise.resolve(saved)}catch(e){}
  const job=queue.then(async()=>{
    const v=document.createElement('video');v.crossOrigin='anonymous';v.muted=true;v.playsInline=true;v.preload='auto';
    const ready=once(v,'loadeddata');v.src=src.split('#')[0];
    try{
      await ready;
      const length=isFinite(v.duration)?v.duration:10;let best=null;
      for(const at of [.1,.3,.55]){
        const moved=once(v,'seeked');v.currentTime=Math.max(.1,length*at);await moved;
        const f=draw(v,v.videoWidth,v.videoHeight);if(!best||f.light>best.light)best=f;
        if(best.light>35)break;
      }
      if(!src.startsWith('blob:'))try{localStorage.setItem(KEY+id,best.url)}catch(e){}
      return best.url;
    }catch(e){return ''}finally{v.removeAttribute('src');v.load()}
  });
  queue=job;memory.set(id,job);
  return job;
}
async function dark(poster){
  const i=new Image();i.crossOrigin='anonymous';const ready=once(i,'load');i.src=poster;
  try{await ready;return draw(i,i.naturalWidth,i.naturalHeight).light<12}catch(e){return false}
}
/* post and Reel videos with no cover, or a black one */
async function cover(v){
  v.dataset.cover=1;
  const src=v.getAttribute('src');if(!src)return;
  if(v.poster&&!await dark(v.poster))return;
  const url=await frame(src);
  if(!url||!v.isConnected)return;
  const idle=v.paused&&v.currentTime<1;
  v.poster=url;
  /* a "#t=" start point hides the cover, so load again without it */
  if(idle&&src.includes('#t='))v.src=src.split('#')[0];
}

/* ---- movies: cover pictures in the library and playable previews on Home ---- */
const links=new Map();
function link(id){
  const old=links.get(id);if(old&&Date.now()-old.at<3e6)return old.url;
  const url=(async()=>{
    const [m]=await XDB.rest('movies?select=video_path&id=eq.'+encodeURIComponent(id));
    if(!m)return '';
    if(!m.video_path.includes('/b2-'))return XDB.mediaUrl({bucket_id:'movie-media',object_path:m.video_path,visibility:'private'});
    const r=await fetch(SB.url+'/functions/v1/movie-storage',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({action:'play',id})});
    return r.ok?(await r.json()).url:'';
  })().catch(()=>'');
  links.set(id,{at:Date.now(),url});return url;
}
async function tile(holder){
  holder.dataset.cover=1;
  const url=await link(holder.parentElement.dataset.movie),pic=url&&await frame(url);
  if(!pic||!holder.isConnected)return;
  const img=new Image();img.className='xm-poster';img.alt='';img.src=pic;holder.replaceWith(img);
}
async function preview(card){
  card.dataset.cover=1;
  const v=card.querySelector('video'),url=await link(card.dataset.id);
  if(!v||!url)return;
  if(!v.getAttribute('src'))v.src=url; /* newer movies are not in Supabase storage */
  if(!v.poster){const pic=await frame(url);if(pic)v.poster=pic}
}

/* ---- news search, over every headline and not only the ones on screen ---- */
let words='',timer=0,turn=0;
async function search(){
  const list=$('xnl'),out=$('xns-found');if(!list||!out)return;
  const n=++turn,q=words.replace(/[%*(),]/g,' ').trim();
  list.style.display=q?'none':'';out.style.display=q?'':'none';
  if(!q){out.innerHTML='';return}
  try{
    const rows=await xtNews.items('limit=30&headline=ilike.'+encodeURIComponent('*'+q+'*'));
    const pics=await Promise.all(rows.map(xtNews.thumb));
    if(n===turn)out.innerHTML=rows.map((r,i)=>xtNews.row(r,pics[i])).join('')||xtCard('No news matches that search.');
  }catch(e){if(n===turn)out.innerHTML=xtCard(esc(xtWhy(e)))}
}
function newsBox(){
  const list=$('xnl');if(!list||$('xnq')||!window.xtNews)return;
  const page=list.parentElement,input=document.createElement('input'),found=document.createElement('div');
  input.id='xnq';input.type='search';input.placeholder='Search news';input.value=words;found.id='xns-found';
  input.oninput=()=>{words=input.value;clearTimeout(timer);timer=setTimeout(search,350)};
  page.insertBefore(input,page.querySelector('.xp-tiles').nextSibling);list.after(found);
  if(words)search();
}

function place(){
  newsBox();
  document.querySelectorAll('.xp-filters:not([data-seen])').forEach(row=>{
    row.dataset.seen=1;const on=row.querySelector('.on');
    if(on)row.scrollLeft=on.offsetLeft-row.firstElementChild.offsetLeft;
  });
  if(!XDB.live())return;
  document.querySelectorAll('video.xm:not([data-cover])').forEach(cover);
  document.querySelectorAll('[data-movie]>div.xm-poster:not([data-cover])').forEach(tile);
  document.querySelectorAll('.xh-movie:not([data-cover])').forEach(preview);
}
window.xtFrame=frame;
new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
setInterval(place,3000);
})();
