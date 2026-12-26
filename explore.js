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
const vid=p=>!p.hid&&p.items&&p.items[0]&&p.items[0].kind==='vid'&&p.items[0].url;
/* The Reels viewer lists reels only, so ordinary video posts are let in while it loads. */
const load=window.rLoad;
window.rLoad=async()=>{
  const real=XDB.loadFeed,added=[];
  XDB.loadFeed=async function(){await real.call(XDB);if(back.style.display!=='none')POSTS.forEach(p=>{if(vid(p)&&!p.isReel){p.isReel=true;added.push(p)}})};
  try{await load()}finally{XDB.loadFeed=real;added.forEach(p=>p.isReel=false)}
};
const box=document.createElement('div');
box.style.cssText='display:none;position:fixed;inset:0;z-index:60;background:var(--bg);color:var(--tx);overflow:auto;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)';
box.innerHTML="<div style='display:flex;gap:8px;padding:10px'><button class='btn' data-d='close'>Back</button><input id='xdq' placeholder='Search videos and creators' style='flex:1;min-width:0;border-radius:18px;padding:0 14px;border:1px solid var(--bd);background:transparent;color:inherit'></div><div class='chips' id='xdc' style='padding:0 10px'></div><div id='xdg' style='display:grid;grid-template-columns:repeat(3,1fr);gap:2px'></div>";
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
const see=new IntersectionObserver(es=>es.forEach(x=>{if(!x.isIntersecting)return;const t=x.target,it=t.it;see.unobserve(t);
  const m=document.createElement(it.poster?'img':'video');
  if(!it.poster){m.muted=true;m.playsInline=true;m.preload='metadata'}
  m.src=it.poster||it.url+'#t=0.1';m.style.cssText='width:100%;height:100%;object-fit:cover';t.prepend(m)}),{root:box,rootMargin:'200px'});
function more(){
  const slice=list.slice(shown,shown+30);shown+=slice.length;
  slice.forEach(p=>{const t=document.createElement('div');t.dataset.id=p.id;t.it=p.items[0];
    t.style.cssText='position:relative;aspect-ratio:9/14;background:#222;overflow:hidden;cursor:pointer';
    t.innerHTML=`<small class='xdv' style='position:absolute;left:6px;bottom:6px;color:#fff;text-shadow:0 1px 3px #000;z-index:1'>▶ ${views[p.dbid||p.id]!=null?fnum(views[p.dbid||p.id]):''}</small>`;
    $('xdg').appendChild(t);see.observe(t)});
  const ids=slice.map(p=>p.dbid||p.id);
  if(ids.length)rpc('search_previews',{p_posts:ids}).then(r=>slice.forEach(p=>{const i=p.dbid||p.id;if(!r[i])return;views[i]=r[i].views;const el=$('xdg').querySelector(`[data-id="${p.id}"] .xdv`);if(el)el.textContent='▶ '+fnum(views[i])})).catch(()=>{});
}
function grid(){
  const q=$('xdq').value.trim().toLowerCase();
  list=rank().filter(p=>(!topic||String(p.tx).toLowerCase().includes(topic))&&(!q||(p.tx+' '+p.by+' '+p.username).toLowerCase().includes(q)));
  shown=0;$('xdg').innerHTML='';
  if(!list.length)$('xdg').innerHTML="<p style='grid-column:1/-1;text-align:center;padding:30px'>No videos found.</p>";else more();
  const tags=[...new Set(POSTS.filter(vid).flatMap(p=>String(p.tx).toLowerCase().match(/#\w+/g)||[]))].slice(0,10);
  $('xdc').innerHTML=['',...tags].map(t=>`<span class='sc${t===topic?' on':''}' data-d='topic' data-v='${esc(t)}'>${t?esc(t):'All'}</span>`).join('');
}
async function discover(){
  box.style.display='block';back.style.display='none';$('xdg').innerHTML="<p style='grid-column:1/-1;text-align:center;padding:30px'>Loading...</p>";
  try{
    if(XDB.live()){await XDB.loadFeed();
      const t=await Promise.all([false,true].map(reels=>rpc('trending_posts',{p_hours:168,p_reels:reels,p_limit:50}).catch(()=>[])));
      score={};t.flat().forEach(x=>score[x.post_id]=Math.min(30,Number(x.score)||0))}
    grid();
  }catch(e){$('xdg').innerHTML="<p style='grid-column:1/-1;text-align:center;padding:30px'>Could not load videos. Go back and try again.</p>"}
}
box.addEventListener('scroll',()=>{if(shown<list.length&&box.scrollTop+box.clientHeight>box.scrollHeight-500)more()});
box.addEventListener('input',e=>{if(e.target.id==='xdq')grid()});
box.addEventListener('click',e=>{
  const d=e.target.closest('[data-d]');
  if(d){if(d.dataset.d==='close')box.style.display='none';else{topic=d.dataset.v;grid()}return}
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
