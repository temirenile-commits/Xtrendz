/* Follow from content, on the existing follows table (RLS blocks duplicates, self-follow and acting for others). */
(()=>{
const get=p=>XDB.rest(p),q=encodeURIComponent,meta={},ids={};
let mine=new Set(),owner='',ready=false,busy={},loading=false,at=0;
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xf-text{font:600 13px system-ui;color:#2f8bf5;background:none;border:0;padding:2px 8px;cursor:pointer;white-space:nowrap}.xf-text.on{color:var(--mut)}
.xf-plus{flex:none;width:26px;height:26px;border-radius:50%;border:0;background:#2f8bf5;color:#fff;font:600 17px/1 system-ui;margin-left:8px;cursor:pointer}.xf-plus.on{background:#fff3}
.xf-pill{flex:none;margin-left:auto;border:0;border-radius:999px;background:#e9edf6;color:#141a2c;font:600 13px system-ui;padding:9px 16px;cursor:pointer;white-space:nowrap}.xf-pill.on{background:#fff2;color:inherit}`}));

const paint=b=>{const on=mine.has(b.dataset.follow),plus=b.classList.contains('xf-plus'),text=plus?(on?'\u2713':'+'):(on?'\u2713 Following':'+ Follow');
  if(b.textContent!==text)b.textContent=text;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',on?'Unfollow':'Follow')};
const repaint=()=>document.querySelectorAll('[data-follow]').forEach(paint);
function button(id,cls){const b=document.createElement('button');b.type='button';b.className=cls;b.dataset.follow=id;paint(b);return b}

async function refresh(){
  if(loading||!XDB.live())return;loading=true;
  try{
    const u=AUTH.uid();
    const rows=await get('follows?select=following_id&follower_id=eq.'+u+'&limit=1000');
    owner=u;mine=new Set(rows.map(r=>r.following_id));ready=true;at=Date.now();repaint();
  }catch(e){console.warn('follows',e)}finally{loading=false}
}

/* who wrote each loaded post; the view hides authors of anonymous posts */
const asked=new Set();
async function authors(){
  const need=POSTS.map(p=>p.id).filter(i=>!asked.has(i)).slice(0,100);if(!need.length)return false;
  need.forEach(i=>asked.add(i));
  try{(await get('feed_posts?select=id,author_id,anonymous_mode,author_username&id=in.('+need+')')).forEach(r=>meta[r.id]=r);return true}
  catch(e){need.forEach(i=>asked.delete(i));return false}
}
const creator=id=>{const m=meta[id];return m&&m.author_id&&m.anonymous_mode==='none'&&m.author_id!==owner?m.author_id:null};
const followed=id=>{const a=creator(id);return !!a&&mine.has(a)};

/* older posts from followed creators, beyond the newest ones already loaded */
async function extras(){
  if(!mine.size)return;
  const rows=(await get('feed_posts?select=id,author_id,body,audience,created_at,author_username,author_display_name,author_avatar_url,anonymous_mode,is_reel,media&status=eq.published&anonymous_mode=eq.none&author_id=in.('+[...mine].slice(0,200)+')&order=created_at.desc&limit=50')).filter(r=>!P(r.id));
  if(!rows.length)return;
  const inn='in.('+rows.map(r=>r.id)+')';
  const [likes,comments,links]=await Promise.all([get('post_likes?select=post_id,user_id&post_id='+inn+'&limit=1000'),get('comments?select=post_id&status=eq.published&post_id='+inn+'&limit=1000'),get('post_media?select=post_id,media_id,sort_order&post_id='+inn+'&limit=1000')]);
  for(const r of rows){
    const sort=m=>(links.find(l=>l.post_id===r.id&&l.media_id===m.media_id)||{}).sort_order||0;
    const all=await Promise.all((r.media||[]).map(async m=>({...m,sort:sort(m),url:await XDB.mediaUrl(m).catch(()=>'')})));
    const items=all.filter(m=>m.sort<1000).sort((a,b)=>a.sort-b.sort).map(m=>{const poster=all.find(x=>x.sort===1000+m.sort);return {kind:/^video/.test(m.mime_type)?'vid':/^audio/.test(m.mime_type)?'aud':'img',url:m.url,raw:m,poster:poster?poster.url:''}});
    meta[r.id]=r;asked.add(r.id);if(P(r.id))continue;
    const f=items[0];
    POSTS.push({id:r.id,dbid:r.id,by:r.author_display_name||r.author_username,username:r.author_username,avatar:r.author_avatar_url||'',own:false,vf:0,tm:timeAgo(r.created_at),aud:String(r.audience||'public').replace(/^./,c=>c.toUpperCase()),tx:r.body||'',anonymous:false,isReel:!!r.is_reel,items,m:f?{t:f.kind==='vid'?'vid':'img',r:f.kind==='vid'?'16/9':'4/5',g:0,url:f.url,d:''}:null,lk:likes.filter(x=>x.post_id===r.id).length,liked:likes.some(x=>x.post_id===r.id&&x.user_id===owner),cm:comments.filter(x=>x.post_id===r.id).length,rp:0,extra:true});
  }
}
async function sync(){
  await refresh();await authors();
  await extras().catch(e=>console.warn('following feed',e));
  if(CUR==='HomeFeed'&&FT==='Following')feedR();
}

/* Following shows followed creators; For you keeps its own list, without the older extras */
const list=window.posts;
window.posts=()=>{
  if(ready&&typeof FT!=='undefined'&&FT==='Following')return POSTS.filter(p=>!p.isReel&&!p.hid&&followed(p.id)).sort((a,b)=>String((meta[b.id]||{}).created_at||'').localeCompare(String((meta[a.id]||{}).created_at||'')));
  return list().filter(p=>!p.extra);
};
const reels=window.rlist;
if(reels)window.rlist=()=>ready&&typeof RT2!=='undefined'&&RT2==='Following'?RLS.filter(r=>followed(r.pid)):reels().filter(r=>RT2==='Following'||!(P(r.pid)||{}).extra);

/* post cards: inline text after the name. Reels: plus beside the username. */
function decorate(){
  const main=$('main');if(!main)return;
  main.querySelectorAll('[onclick]').forEach(el=>{
    const id=(el.getAttribute('onclick').match(/[0-9a-f]{8}-[0-9a-f-]{27}/)||[])[0],p=id&&P(id),a=id&&creator(id);
    if(!a||!p)return;
    const card=el.closest('.card,.post');if(!card||card.querySelector('[data-follow="'+a+'"]')||card.closest('.rl'))return;
    const name=[...card.querySelectorAll('b,strong')].find(b=>b.textContent.trim().startsWith(p.by));
    if(name)name.after(button(a,'xf-text'));
  });
  document.querySelectorAll('#rfx .rl[data-i]').forEach(c=>{
    const r=RLS[c.dataset.i],a=r&&creator(r.pid),name=c.querySelector('.rinfo .ru b');
    if(a&&name&&!c.querySelector('[data-follow]'))name.after(button(a,'xf-plus'));
  });
}
/* search and discovery: a Follow pill at the far right of each creator row */
async function discover(){
  if(!/search|discover|explore/i.test(CUR))return;
  const found=[];
  $('main').querySelectorAll('small,span,p').forEach(e=>{
    const u=!e.children.length&&(e.textContent.trim().match(/^@([A-Za-z0-9_.]{2,30})(\s*\u00b7.*)?$/)||[])[1],row=u&&e.closest('.row,.card');
    if(row&&!row.dataset.xf){row.dataset.xf=1;found.push([u.toLowerCase(),row])}
  });
  const need=[...new Set(found.map(f=>f[0]).filter(u=>!(u in ids)))];
  if(need.length)(await get('profiles?select=id,username&username=in.('+need.map(q)+')')).forEach(p=>ids[p.username.toLowerCase()]=p.id);
  found.forEach(([u,row])=>{const a=ids[u];if(!a||a===owner)return;row.style.display='flex';row.style.alignItems='center';row.style.gap='8px';row.appendChild(button(a,'xf-pill'))});
}

async function toggle(id){
  if(!XDB.live())return toast('Sign in to follow');
  if(busy[id]||id===AUTH.uid())return;busy[id]=1;
  const on=mine.has(id);
  on?mine.delete(id):mine.add(id);repaint();
  try{
    if(on)await XDB.rest('follows?follower_id=eq.'+AUTH.uid()+'&following_id=eq.'+q(id),'DELETE',undefined,'return=minimal');
    else await XDB.rest('follows','POST',{follower_id:AUTH.uid(),following_id:id},'return=minimal').catch(e=>{if(!/duplicate|23505/i.test(e.message))throw e});
    if(!on)extras().catch(e=>console.warn(e));
  }catch(e){on?mine.add(id):mine.delete(id);repaint();toast(/row-level/i.test(e.message)?'You cannot follow this account':e.message||'Could not update follow')}
  delete busy[id];
}
window.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-follow]');if(!b)return;e.preventDefault();e.stopPropagation();toggle(b.dataset.follow)},true);

let working=false;
setInterval(async()=>{
  if(working||!XDB.live()||document.hidden)return;working=true;
  try{
    if(owner!==AUTH.uid()){ready=false;mine=new Set();await sync()}
    else if(Date.now()-at>60000)await sync();
    await authors();decorate();await discover();
  }catch(e){console.warn('follow',e)}
  working=false;
},700);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
})();
