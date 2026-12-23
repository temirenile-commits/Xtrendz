/* Real reels, comments, saves, reposts and unique views. */
(()=>{
const R=(p,m,b,pr)=>XDB.rest(p,m,b,pr);
const keep='resolution=ignore-duplicates,return=minimal';
const vid=p=>p&&p.m&&p.m.t==='vid'&&p.m.url;
const toggle=(table,verb)=>async(id,on)=>{const u=AUTH.uid();if(!u)throw new Error('Sign in to '+verb);return on?R(table,'POST',{post_id:id,user_id:u},keep):R(table+'?post_id=eq.'+id+'&user_id=eq.'+u,'DELETE',undefined,'return=minimal')};
XDB.setSaved=toggle('saved_posts','save posts');
XDB.setRepost=toggle('post_reposts','repost');

const load=XDB.loadFeed;
XDB.loadFeed=async function(){
  await load.call(this);
  if(!POSTS.length)return;
  const ids=POSTS.map(p=>p.dbid),f='post_id=in.('+ids.join(',')+')';
  try{
    const [s,r,v]=await Promise.all([R('saved_posts?select=post_id&user_id=eq.'+AUTH.uid()+'&'+f),R('post_reposts?select=post_id,user_id&'+f),R('rpc/post_view_counts','POST',{p_ids:ids})]);
    POSTS.forEach(p=>{p.sv=s.some(x=>x.post_id===p.dbid);const rp=r.filter(x=>x.post_id===p.dbid);p.rp=rp.length;p.rpd=rp.some(x=>x.user_id===AUTH.uid());p.vw=Number((v.find(x=>x.post_id===p.dbid)||{}).views||0)});
  }catch(e){console.error(e)}
};

const seen=new Set();
function view(id){
  const k=AUTH.uid()+id;if(!XDB.live()||seen.has(k))return;seen.add(k);
  R('post_views','POST',{post_id:id,user_id:AUTH.uid()},keep).catch(()=>seen.delete(k));
}

/* Comments */
async function comments(box,id){
  const list=box.querySelector('.xl');
  try{
    const c=await R('comments?select=body,author_id&post_id=eq.'+id+'&status=eq.published&order=created_at.asc&limit=500');
    const a=[...new Set(c.map(x=>x.author_id))];
    const n=a.length?await R('profiles?select=id,username,display_name&id=in.('+a.join(',')+')'):[];
    list.innerHTML=c.map(x=>{const u=n.find(y=>y.id===x.author_id)||{};return `<div class='glass row'><div class='av'></div><div class='m'><b>${esc(u.display_name||u.username||'User')}</b><small>${esc(x.body)}</small></div></div>`}).join('')||`<small>No comments yet.</small>`;
    const p=P(id);if(p)p.cm=c.length;
    document.querySelectorAll('[data-cm="'+id+'"]').forEach(e=>e.textContent=c.length);
  }catch(e){list.textContent='Could not load comments'}
}
const panel=id=>`<div class='xl' style='flex:1;overflow:auto'>Loading...</div><form class='inp' data-id='${id}'><input placeholder='Add a comment...' maxlength='1000'><button class='btn'>Send</button></form>`;
document.addEventListener('submit',async e=>{
  const f=e.target;if(!f.dataset.id||!f.closest('.xc'))return;e.preventDefault();
  const i=f.querySelector('input'),t=i.value.trim();if(!t||f.busy)return;f.busy=1;
  try{await XDB.addComment(f.dataset.id,t);i.value='';await comments(f.closest('.xc'),f.dataset.id)}
  catch(x){toast(x.message||'Comment could not be posted')}
  f.busy=0;
});
const oldC=S.Comments;
S.Comments=id=>{
  const p=P(id);if(!XDB.live()||!p)return oldC(id);
  setTimeout(()=>{const b=document.getElementById('xpc');if(b)comments(b,p.dbid)});
  return `<div class='glass card'><b>${esc(p.by)}</b><p>${esc(p.tx).slice(0,120)}</p></div><div class='xc' id='xpc'>${panel(p.dbid)}</div>`;
};

/* Reels */
let start=null,muted=true,io;
const btn=(a,icon,on,n,cm)=>`<div class='ra'><div class='${on?'on':''}' data-a='${a}'>${ic(icon,22)}</div><small ${cm?`data-cm='${cm}'`:''}>${n}</small></div>`;
const side=p=>btn('like','heart',p.liked,p.lk)+btn('cm','comment',0,p.cm,p.dbid)+btn('rp','repost',p.rpd,p.rp)+btn('sv','mark',p.sv,'Save')+btn('mute','vol',!muted,p.vw+' views');
const item=p=>`<section data-id='${p.dbid}' style='height:100%;scroll-snap-align:start;display:flex;flex-direction:column;background:#000;color:#fff'><div style='position:relative;flex:1;min-height:0'><video src='${esc(p.m.url)}' loop playsinline ${muted?'muted':''} style='width:100%;height:100%;object-fit:contain'></video><div style='position:absolute;left:12px;bottom:12px;right:64px'><b>@${esc(p.username)}</b><div>${esc(p.tx)}</div></div><div class='rside'>${side(p)}</div></div><div class='xc' style='display:none;height:55%;flex-direction:column;padding:8px;background:var(--bg);color:var(--tx)'></div></section>`;
function draw(){
  const e=document.getElementById('xr');if(!e)return;
  const a=POSTS.filter(vid);
  const k=a.findIndex(p=>p.dbid===start);if(k>0)a.unshift(a.splice(k,1)[0]);start=null;
  e.innerHTML=a.map(item).join('')||`<div class='glass card'>No reels yet.</div>`;
  if(io)io.disconnect();
  io=new IntersectionObserver(es=>es.forEach(x=>{const v=x.target,s=v.closest('section');clearTimeout(v.t);
    if(x.intersectionRatio>.6){v.play().catch(()=>{});v.t=setTimeout(()=>{if(v.isConnected&&!v.paused)view(s.dataset.id)},2000)}else v.pause()}),{threshold:[0,.7]});
  e.querySelectorAll('video').forEach(v=>io.observe(v));
}
const oldR=V.reels;
V.reels=()=>{if(!XDB.live())return oldR();setTimeout(async()=>{if(!POSTS.length||!POSTS.some(p=>p.dbid===start)&&start)await XDB.loadFeed().catch(()=>{});draw()});return `<div id='xr' style='height:75dvh;overflow-y:auto;scroll-snap-type:y mandatory'><div class='glass card'>Loading reels...</div></div>`};
window.openPostReel=id=>{const p=P(id);if(!p)return;start=p.dbid;openS('ReelsFeed')};
document.addEventListener('click',async e=>{
  const root=e.target.closest('#xr');if(!root)return;
  const s=e.target.closest('section');if(!s)return;
  if(e.target.tagName==='VIDEO'){const v=e.target;v.paused?v.play():v.pause();return}
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a,id=s.dataset.id,p=P(id);if(!p)return;
  if(a==='mute'){muted=!muted;root.querySelectorAll('video').forEach(v=>v.muted=muted);b.classList.toggle('on',!muted);return}
  if(a==='cm'){const c=s.querySelector('.xc');if(c.style.display==='none'){c.style.display='flex';c.innerHTML=panel(id);comments(c,id)}else c.style.display='none';return}
  if(p.busy)return;p.busy=1;
  try{
    if(a==='like'){await XDB.toggleLike(id,!p.liked);p.liked=!p.liked;p.lk+=p.liked?1:-1}
    if(a==='rp'){await XDB.setRepost(id,!p.rpd);p.rpd=!p.rpd;p.rp+=p.rpd?1:-1}
    if(a==='sv'){await XDB.setSaved(id,!p.sv);p.sv=!p.sv;toast(p.sv?'Saved':'Removed from saved')}
    s.querySelector('.rside').innerHTML=side(p);
  }catch(x){toast(x.message||'Could not update')}
  p.busy=0;
});

/* Some reels also appear in Home: yours, ones with activity, and about one in three of the rest. */
const all=posts;
window.posts=function(){const hide=POSTS.filter(p=>p.isReel&&!p.own&&!(p.lk+p.cm+p.rp)&&parseInt(p.dbid.slice(-2),16)%3);const was=hide.map(p=>p.hid);hide.forEach(p=>p.hid=true);try{return all()}finally{hide.forEach((p,i)=>p.hid=was[i])}};

/* A feed post counts as viewed after 1.5s on screen. */
const fio=new IntersectionObserver(es=>es.forEach(x=>{const t=x.target;clearTimeout(t.t);if(x.isIntersecting)t.t=setTimeout(()=>{if(t.isConnected)view(t.dataset.view)},1500)}),{threshold:.8});
setInterval(()=>{if(!XDB.live())return;document.querySelectorAll('[onclick*="Comments"]:not([data-view])').forEach(el=>{const p=POSTS.find(p=>el.getAttribute('onclick').includes(p.dbid));if(p){el.dataset.view=p.dbid;fio.observe(el)}})},1000);
})();
