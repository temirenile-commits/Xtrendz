/* Xtrendz Home: News and Movies categories, For You picks from each person's interests, 3-minute movie previews and the busy-time pop-up ad. */
(()=>{
const PREVIEW=180,GENRES=['Drama','Comedy','Action','Romance','Thriller','Documentary','Animation','Other'];
const {CATS,items,thumb,row}=window.xtNews;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const card=xtCard;
let prefs=null,news=[],movies=[],loadedAt=0,loading=false;
FD.News='News from verified channels, your favourite topics first.';
FD.Movies='Movies from members, your favourite genres first.';
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xh-movie video{width:100%;max-height:60vh;border-radius:14px;background:#000}.xh-movie b{display:block;overflow-wrap:anywhere}
.xh-pop{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:11;width:min(92vw,420px);display:flex;align-items:center;gap:8px}
.xh-pop .xt-ad{flex:1;width:auto;animation:none;background:rgba(20,20,24,.86)}
.xh-pop button{flex:none;width:32px;height:32px;border-radius:50%;border:0;background:rgba(20,20,24,.86);color:#fff;cursor:pointer}`}));

const score=(kind,key)=>(prefs||[]).filter(p=>p.kind===kind&&p.key===key).reduce((n,p)=>n+p.score+(p.picked?10:0),0);
const has=kind=>(prefs||[]).some(p=>p.kind===kind&&(p.score>0||p.picked));
const byTaste=(list,kind,key)=>[...list].sort((a,b)=>score(kind,b[key])-score(kind,a[key]));
const sign=async p=>{try{return await XDB.mediaUrl({bucket_id:'movie-media',object_path:p,visibility:'private'})}catch(e){return ''}};

/* learning: reading, watching and picking all count; once per item per visit */
const counted=new Set();
window.xtLearn=(kind,key,weight,item)=>{
  if(!XDB.live()||!key||(item&&counted.has(item)))return;
  if(item)counted.add(item);
  rpc('record_interest',{p_kind:kind,p_key:key,p_weight:weight||1}).then(()=>{
    if(!prefs)return;
    let p=prefs.find(x=>x.kind===kind&&x.key===key);
    if(!p)prefs.push(p={kind,key,score:0,picked:false});
    p.score+=weight||1;
  }).catch(()=>{});
};

async function load(force){
  if(!XDB.live()||loading||(!force&&Date.now()-loadedAt<60000))return;
  loading=true;
  try{
    const [mine,list,films]=await Promise.all([
      XDB.rest('content_interests?select=kind,key,score,picked&user_id=eq.'+AUTH.uid()).catch(()=>null),
      items('limit=60').catch(()=>[]),
      XDB.rest('movies?select=id,title,genre,video_path,poster_path&status=eq.approved&order=created_at.desc&limit=60').catch(()=>[])]);
    prefs=mine;news=list;
    movies=await Promise.all(films.map(async m=>({...m,poster:m.poster_path?await sign(m.poster_path):''})));
    loadedAt=Date.now();
    if(CUR==='HomeFeed')feedR();
  }finally{loading=false}
}

/* ---- News and Movies categories ---- */
let token=0;
async function newsTab(e){
  const n=++token,list=byTaste(news,'news','category'),pics=await Promise.all(list.map(thumb));
  if(n!==token||FT!=='News')return;
  e.innerHTML=list.map((r,i)=>row(r,pics[i])).join('')||card('No news yet.');
}
const tile=m=>"<div data-movie='"+esc(m.id)+"'>"+(m.poster?"<img class='xm-poster' alt='' src='"+esc(m.poster)+"'>":"<div class='xm-poster'>"+ic('play',34)+"</div>")+"<b>"+esc(m.title)+"</b><small>"+esc(m.genre)+"</small></div>";
function moviesTab(e){
  token++;
  e.innerHTML=movies.length?"<div class='xm-grid'>"+byTaste(movies,'movie','genre').map(tile).join('')+"</div>":card('No movies yet.');
}

/* ---- For You ---- */
const skipKey=()=>'xt_picks_'+AUTH.uid();
const skipped=()=>{try{return localStorage.getItem(skipKey())==='1'}catch(e){return false}};
function picker(){
  const chip=(kind,key,label)=>"<span class='sc' data-pick='"+kind+"' data-key='"+esc(key)+"'>"+esc(label)+"</span>";
  const d=document.createElement('div');d.className='glass card xh-pick';
  d.innerHTML="<b>What would you like in For you?</b><p>News</p>"+CATS.map(c=>chip('news',c[0],c[1])).join('')+"<p>Movies</p>"+GENRES.map(g=>chip('movie',g,g)).join('')+
    "<div style='margin-top:12px'><button class='btn' style='padding:10px 22px' data-picks='save'>Save</button> <button class='fol' data-picks='skip'>Not now</button></div>";
  return d;
}
let preview=null;
function movieCard(m){
  if(preview&&preview.dataset.id===m.id)return preview; /* kept across redraws so playback is not restarted */
  const d=preview=document.createElement('div');d.className='glass card xh-movie';d.dataset.id=m.id;
  d.innerHTML="<b>"+esc(m.title)+"</b><small>"+esc(m.genre)+" · first 3 minutes</small><video controls playsinline preload='none' controlslist='nodownload'"+(m.poster?" poster='"+esc(m.poster)+"'":'')+"></video><button class='fol' data-movie='"+esc(m.id)+"'>Watch full movie</button>";
  const v=d.querySelector('video');
  sign(m.video_path).then(u=>{if(u)v.src=u});
  const limit=()=>{if(v.currentTime>=PREVIEW){if(!v.paused){v.pause();toast('Preview ended. Open the full movie to keep watching.')}if(v.currentTime>PREVIEW+1)v.currentTime=PREVIEW}if(v.currentTime>=15)xtLearn('movie',m.genre,1,'preview'+m.id)};
  v.addEventListener('timeupdate',limit);v.addEventListener('seeking',limit);
  return d;
}
let pending=null;
function mix(e){
  if(prefs===null)return; /* preferences unavailable: leave the normal feed alone */
  if(!has('news')&&!has('movie')){if(!skipped())e.prepend(picker());return}
  const likedNews=byTaste(news.filter(r=>score('news',r.category)>0),'news','category').slice(0,3);
  const film=byTaste(movies.filter(m=>score('movie',m.genre)>0),'movie','genre')[0];
  const put=(node,at)=>e.insertBefore(node,e.children[at]||null);
  if((likedNews.length||film)&&!posts().length)e.innerHTML=''; /* no "nothing here" card above real picks */
  likedNews.forEach((r,i)=>{const d=document.createElement('div');d.innerHTML=row(r,'');put(d.firstChild,1+i*3)});
  if(film)put(movieCard(film),2);
}
const draw=window.feedR;
window.feedR=()=>{
  const e=$('feedx');
  if(e&&(FT==='News'||FT==='Movies')){
    if(!XDB.live()){e.innerHTML=card('Sign in to use this section.');return}
    if(!loadedAt){e.innerHTML=card('Loading...');load();return}
    FT==='News'?newsTab(e):moviesTab(e);load();return;
  }
  draw();
  if(e&&FT==='For you'&&XDB.live()&&FEEDST==='ok'){mix(e);load()}
};
/* once someone has news interests, For You shows news from those topics only */
const list=window.posts;
window.posts=()=>{
  const a=list();
  if(FT!=='For you'||!has('news'))return a;
  const hidden=new Set(news.map(r=>r.post_id).filter(Boolean));
  return a.filter(p=>p.own||!hidden.has(p.id));
};

document.addEventListener('click',async ev=>{
  const el=ev.target.closest&&ev.target.closest('[data-pick],[data-picks]');
  if(!el)return;
  if(el.dataset.pick){el.classList.toggle('on');return}
  try{
    if(el.dataset.picks==='save'){
      const chosen=[...document.querySelectorAll('.xh-pick [data-pick].on')];
      if(!chosen.length)return toast('Choose at least one');
      el.disabled=true;
      for(const c of chosen)await rpc('record_interest',{p_kind:c.dataset.pick,p_key:c.dataset.key,p_weight:0,p_picked:true});
      await load(true);toast('Saved');
    }else{try{localStorage.setItem(skipKey(),'1')}catch(e){}feedR()}
  }catch(e){el.disabled=false;toast(xtWhy(e))}
});

/* ---- pop-up ad on Home while many people are active ---- */
let lastAd=0,checking=false;
const closeAd=()=>{const d=document.querySelector('.xh-pop');if(d)d.remove()};
async function popAd(){
  if(CUR!=='HomeFeed'){closeAd();return}
  if(!XDB.live()||checking||!window.xtAd||Date.now()-lastAd<300000||$('fs').style.display==='flex')return;
  checking=true;
  try{
    if(await rpc('home_ad_eligible')!==true||CUR!=='HomeFeed')return;
    lastAd=Date.now();closeAd();
    const d=document.createElement('div');d.className='xh-pop';
    const box=document.createElement('div'),x=document.createElement('button');box.className='xt-ad';x.textContent='✕';x.setAttribute('aria-label','Close ad');
    xtAd.fill(box,xtAd.offer());const go=box.onclick;box.onclick=ev=>{closeAd();go(ev)};x.onclick=closeAd;
    d.append(box,x);document.body.appendChild(d);setTimeout(()=>{if(d.isConnected)d.remove()},12000);
  }catch(e){}finally{checking=false}
}
setInterval(popAd,5000);
load();
})();
