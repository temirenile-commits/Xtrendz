/* Search start page and a Discover video grid in Reels. Uses existing data only. */
(()=>{
if(typeof XDB==='undefined')return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const key=()=>'xt-recent-'+AUTH.uid();
const recent=()=>{try{return JSON.parse(localStorage.getItem(key()))||[]}catch(e){return []}};
const save=a=>{try{localStorage.setItem(key(),JSON.stringify(a.slice(0,8)))}catch(e){}};
const remember=()=>{const q=String(SQ||'').trim();if(q.length>1&&XDB.live())save([q,...recent().filter(x=>x!==q)])};
const row=(attr,main,sub,end)=>`<div class='glass row' ${attr} style='cursor:pointer'><div class='m' style='flex:1;min-width:0'><b>${main}</b>${sub?`<small style='display:block'>${sub}</small>`:''}</div>${end||''}</div>`;

/* ---- Search before typing ---- */
let home=null,at=0;
async function fetchHome(){
  const [tags,lives,people]=await Promise.all([
    rpc('trending_hashtags',{hours:168}).catch(()=>[]),
    XDB.rest('rtc_sessions?select=id,title,owner_id&session_type=eq.live&status=eq.active&limit=8').catch(()=>[]),
    XDB.rest('profiles?select=id,username,display_name&account_status=eq.active&id=neq.'+AUTH.uid()+'&order=created_at.desc&limit=30').catch(()=>[])]);
  const ids=[...new Set(lives.map(l=>l.owner_id))];
  const hosts=ids.length?await XDB.rest('profiles?select=id,username,display_name&id=in.('+ids.join(',')+')').catch(()=>[]):[];
  home={tags:tags.slice(0,8),lives:lives.map(l=>({...l,host:hosts.find(h=>h.id===l.owner_id)||{}})),people};at=Date.now();
}
const name=u=>u.display_name||u.username||'User';
function paint(){
  const e=$('sres');if(!e||String(SQ||'').trim())return;
  const r=recent(),h=home||{tags:[],lives:[],people:[]};
  const people=h.people.filter(u=>!isF(name(u))).slice(0,5);
  e.innerHTML=(r.length?`<h4>Recent searches <span class='tag' data-x='clear' style='float:right'>Clear</span></h4>`+r.map((q,i)=>row(`data-x='q' data-v='${i}'`,esc(q),'',`<span data-x='del' data-v='${i}' style='padding:8px'>✕</span>`)).join(''):'')
    +(h.lives.length?'<h4>Popular LIVE</h4>'+h.lives.map(l=>row(`data-x='person' data-v='${esc(name(l.host))}'`,esc(name(l.host)),esc(l.title||''),"<span style='color:#ff4d6d;font-weight:700'>LIVE</span>")).join(''):'')
    +(h.tags.length?"<h4>Trending</h4><div class='chips'>"+h.tags.map(t=>`<span class='sc' data-x='tag' data-v='${esc(t.tag)}'>#${esc(String(t.tag).replace(/^#/,''))}</span>`).join('')+'</div>':'')
    +(people.length?'<h4>Suggested people</h4>'+people.map(u=>row(`data-x='person' data-v='${esc(name(u))}'`,esc(name(u)),'@'+esc(u.username||''))).join(''):'')
    ||"<div class='glass card' style='text-align:center'>Search for people, posts, reels, music, groups or live.</div>";
}
const oldS=window.sR;
window.sR=()=>{
  oldS();
  if(!XDB.live()||String(SQ||'').trim())return;
  paint();if(Date.now()-at>60000)fetchHome().then(paint).catch(()=>{});
};
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='sqi')remember()});
document.addEventListener('click',e=>{
  const s=e.target.closest('#sres');if(!s)return;
  const b=e.target.closest('[data-x]');
  if(!b){remember();return}
  const x=b.dataset.x,v=b.dataset.v;
  if(x==='del'){const r=recent();r.splice(+v,1);save(r);paint()}
  else if(x==='clear'){save([]);paint()}
  else if(x==='q')srch(recent()[+v]);
  else if(x==='tag')srch('#'+v.replace(/^#/,''));
  else person(v);
},true);

/* ---- Discover ---- */
const clip=p=>(p.items||[]).find(i=>i.kind==='vid'&&i.url);
const vid=p=>!p.hid&&!!clip(p);
/* The Reels viewer lists reels only, so ordinary video posts are let in while it loads. */
const load=window.rLoad;
window.rLoad=async()=>{
  const real=XDB.loadFeed,added=[];
  XDB.loadFeed=async function(){await real.call(XDB);if(back.style.display!=='none')POSTS.forEach(p=>{if(vid(p)&&!p.isReel){p.isReel=true;added.push(p)}})};
  try{await load()}finally{XDB.loadFeed=real;added.forEach(p=>p.isReel=false)}
};
const box=document.createElement('div');
box.id='xd';
box.style.cssText='display:none;position:fixed;top:0;bottom:0;left:50%;transform:translateX(-50%);width:min(100vw,560px);z-index:60;color:var(--tx);overflow:auto';
const css=document.createElement('style');
css.textContent=`#xd .xdh{position:sticky;top:0;z-index:2;background:inherit;padding:calc(env(safe-area-inset-top,0px) + 10px) 10px 0}
#xd .xdt{display:flex;align-items:center;gap:8px;margin-bottom:10px}
#xd .xdb{flex:none;width:40px;height:40px;border:0;background:none;color:inherit;font-size:24px}
#xd .xds{flex:1;min-width:0;height:40px;display:flex;align-items:center;gap:8px;padding:0 14px;border:1px solid var(--bd);border-radius:20px}
#xd .xds input{flex:1;min-width:0;border:0;outline:0;background:none;color:inherit;font:inherit;padding:0}
#xd .xds svg{width:18px;height:18px;flex:none}
#xdc{display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;scrollbar-width:none;padding-bottom:10px}#xdc::-webkit-scrollbar{display:none}
#xdg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:0 4px calc(env(safe-area-inset-bottom,0px) + 8px)}
#xdg>div{position:relative;aspect-ratio:9/14;border-radius:8px;overflow:hidden;cursor:pointer}
#xdg canvas,#xdg img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#xdg>p{grid-column:1/-1;text-align:center;padding:48px 24px}
#xdg .xdv{position:absolute;left:6px;bottom:6px;z-index:1;color:#fff;font-weight:600;text-shadow:0 1px 3px #000}
#xdg .xdn{position:absolute;inset:0;padding:10px;font-size:12px;overflow:hidden;background:rgba(128,128,128,.18)}`;
document.head.appendChild(css);
box.innerHTML=`<div class='xdh'><div class='xdt'><button class='xdb' data-d='close' aria-label='Back'>\u2190</button><label class='xds'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M20 20l-4-4'/></svg><input id='xdq' type='search' placeholder='Search videos and creators'></label></div><div id='xdc'></div></div><div id='xdg'></div>`;
/* The same theme colour and wallpaper as the rest of the app. */
function skin(){
  const w=$('wp'),img=w&&+getComputedStyle(w).opacity>0?getComputedStyle(w).backgroundImage:'none';
  box.style.background=img&&img!=='none'?'linear-gradient(rgba(0,0,0,.36),rgba(0,0,0,.36)) fixed,'+img+' center/cover fixed,var(--bg)':'var(--bg)';
}
const back=document.createElement('button');back.className='btn';back.textContent='← Discover';
back.style.cssText='display:none;position:fixed;left:10px;top:calc(env(safe-area-inset-top,0px) + 64px);z-index:55';
document.body.append(box,back);
let list=[],shown=0,topic='',views={},score={},pos=0;
function rank(){
  let likes={};try{likes=JSON.parse(localStorage.getItem('xt-reel-interest'))||{}}catch(e){}
  const all=POSTS.filter(vid),n=all.length;
  const s=new Map(all.map((p,i)=>[p,(score[p.dbid||p.id]||0)+(isF(p.by)?10:0)+(String(p.tx).toLowerCase().match(/#?\w{4,}/g)||[]).reduce((a,w)=>a+(likes[w]||0),0)+(n-i)/n*8]));
  const sorted=all.sort((a,b)=>s.get(b)-s.get(a)),out=[];
  while(sorted.length){const last=out.length&&out[out.length-1].by;let k=sorted.findIndex(p=>p.by!==last);out.push(sorted.splice(k<0?0:k,1)[0])}
  return out;
}
/* One still frame is drawn from each video; the video is then released. */
const stills=new Map();
function fallback(t){t.classList.remove('skl');t.insertAdjacentHTML('afterbegin',`<div class='xdn'>${esc(t.caption||'Video')}</div>`)}
function still(t){
  const it=t.it;
  if(it.poster){const i=new Image();i.onload=()=>t.classList.remove('skl');i.onerror=()=>{i.remove();fallback(t)};i.src=it.poster;return t.prepend(i)}
  const old=stills.get(it.url);if(old){t.classList.remove('skl');return t.prepend(old)}
  const v=document.createElement('video');let done=false;
  const end=ok=>{if(done)return;done=true;clearTimeout(timer);
    if(ok){const c=document.createElement('canvas');c.width=270;c.height=420;
      const k=Math.max(270/v.videoWidth,420/v.videoHeight),w=v.videoWidth*k,h=v.videoHeight*k;
      c.getContext('2d').drawImage(v,(270-w)/2,(420-h)/2,w,h);stills.set(it.url,c);t.classList.remove('skl');t.prepend(c)}
    else fallback(t);
    v.removeAttribute('src');v.load()};
  const timer=setTimeout(()=>end(v.readyState>=2&&v.videoWidth>0),10000);
  v.muted=true;v.playsInline=true;v.preload='auto';
  v.onloadedmetadata=()=>{v.currentTime=Math.min(.5,(v.duration||1)/2)};
  v.onseeked=()=>end(v.videoWidth>0);v.onerror=()=>end(false);v.src=it.url;
}
const see=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){see.unobserve(x.target);still(x.target)}}),{root:box,rootMargin:'200px'});
function more(){
  const slice=list.slice(shown,shown+30);shown+=slice.length;
  slice.forEach(p=>{const t=document.createElement('div');t.dataset.id=p.id;t.it=clip(p);t.caption=p.tx;t.className='skl';
    t.innerHTML=`<small class='xdv'>\u25b6 ${views[p.dbid||p.id]!=null?fnum(views[p.dbid||p.id]):''}</small>`;
    $('xdg').appendChild(t);see.observe(t)});
  const ids=slice.map(p=>p.dbid||p.id);
  if(ids.length)rpc('search_previews',{p_posts:ids}).then(r=>slice.forEach(p=>{const i=p.dbid||p.id;if(!r[i])return;views[i]=r[i].views;const el=$('xdg').querySelector(`[data-id="${p.id}"] .xdv`);if(el)el.textContent='▶ '+fnum(views[i])})).catch(()=>{});
}
/* A category matches its own hashtag or these words in the caption. */
const CATS={'All':null,'#xtrendz':['xtrendz'],'#funny_memes':['funny_memes'],'#fyppp':['fyppp'],
  'Music':['music','musicvideo','song','afrobeats','dance'],'Sports':['sport','sports','football','basketball','soccer'],
  'Comedy':['comedy','funny','memes','funny_memes','skit'],'Entertainment':['entertainment','movie','movies','celebrity','show'],
  'Gaming':['gaming','game','games','gamer'],'Technology':['technology','tech','gadgets','ai','coding'],
  'Fashion':['fashion','style','outfit','ootd'],'Lifestyle':['lifestyle','vlog','travel','food','fitness']};
const fits=(p,c)=>{if(!CATS[c])return true;const w=String(p.tx).toLowerCase().match(/[a-z0-9_]+/g)||[];return CATS[c].some(x=>w.includes(x))};
function grid(){
  const q=$('xdq').value.trim().toLowerCase(),left=$('xdc').scrollLeft;
  list=rank().filter(p=>fits(p,topic||'All')&&(!q||(p.tx+' '+p.by+' '+p.username).toLowerCase().includes(q)));
  shown=0;$('xdg').innerHTML='';
  if(!list.length)$('xdg').innerHTML=`<p><b>No videos here yet</b><br>${q?'Try a different search.':topic?'Videos tagged for '+esc(topic)+' will show here.':'Post a video to get Discover started.'}</p>`;else more();
  $('xdc').innerHTML=Object.keys(CATS).map(c=>`<span class='sc${c===(topic||'All')?' on':''}' data-d='topic' data-v='${c}'>${c}</span>`).join('');
  $('xdc').scrollLeft=left;
}
async function discover(){
  skin();box.style.display='block';back.style.display='none';$('xdg').innerHTML="<div class='skl'></div>".repeat(9);
  try{
    if(XDB.live()){await XDB.loadFeed();
      const t=await Promise.all([false,true].map(reels=>rpc('trending_posts',{p_hours:168,p_reels:reels,p_limit:50}).catch(()=>[])));
      score={};t.flat().forEach(x=>score[x.post_id]=Math.min(30,Number(x.score)||0))}
    grid();
  }catch(e){$('xdg').innerHTML="<p>Could not load videos. Go back and try again.</p>"}
}
box.addEventListener('scroll',()=>{if(shown<list.length&&box.scrollTop+box.clientHeight>box.scrollHeight-500)more()});
box.addEventListener('input',e=>{if(e.target.id==='xdq')grid()});
box.addEventListener('click',e=>{
  const d=e.target.closest('[data-d]');
  if(d){if(d.dataset.d==='close')box.style.display='none';else{topic=d.dataset.v==='All'?'':d.dataset.v;box.scrollTop=0;grid()}return}
  const t=e.target.closest('[data-id]');if(!t)return;
  pos=box.scrollTop;box.style.display='none';back.style.display='block';window.RFIRST=null;openPostReel(t.dataset.id);
});
back.onclick=()=>{back.style.display='none';box.style.display='block';box.scrollTop=pos;document.querySelectorAll('#rfx video').forEach(v=>v.pause())};
/* Keep the return button only while the Reels viewer is on screen. */
setInterval(()=>{if(back.style.display!=='none'&&!$('rfx'))back.style.display='none'},800);
const reels=V.reels;
V.reels=(...a)=>String(reels(...a)).replace("</div><span class='rb2'","<span onclick='xtDiscover()'>Discover</span></div><span class='rb2'");
window.xtDiscover=discover;
})();
