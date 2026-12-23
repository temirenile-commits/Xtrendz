/* Saves, reposts, views, reel playback in comments, some reels on Home. Loaded after media.js. */
(()=>{
const inn=()=>'in.('+POSTS.map(p=>p.id).join(',')+')';
async function state(){
  if(!XDB.live()||!POSTS.length)return;
  const me=AUTH.uid();
  const [sv,rp,vw]=await Promise.all([
    XDB.rest('saved_posts?select=post_id&user_id=eq.'+me+'&post_id='+inn()),
    XDB.rest('post_reposts?select=post_id,user_id&post_id='+inn()+'&limit=1000'),
    XDB.rest('rpc/post_view_counts','POST',{p_ids:POSTS.map(p=>p.id)})]);
  POSTS.forEach(p=>{
    p.sv=sv.some(x=>x.post_id===p.id);
    const r=rp.filter(x=>x.post_id===p.id);
    p.rpd=r.some(x=>x.user_id===me);p.rp=r.length-(p.rpd?1:0);
    p.views=Number((vw.find(x=>x.post_id===p.id)||{}).views||0);
  });
}
const load=XDB.loadFeed;
XDB.loadFeed=window.xtLoadFeed=async()=>{await load();await state().catch(e=>console.warn(e))};

/* toggle a row, checking the database first so it is never inserted twice */
async function toggle(table,id){
  const q=table+'?post_id=eq.'+id+'&user_id=eq.'+AUTH.uid();
  const had=(await XDB.rest(q+'&select=post_id')).length>0;
  if(had)await XDB.rest(q,'DELETE');
  else await XDB.rest(table,'POST',{post_id:id,user_id:AUTH.uid()},'return=minimal');
  return !had;
}
const saveLocal=window.saveP;
window.saveP=async id=>{
  if(!XDB.live())return saveLocal(id);
  const p=P(id);if(!p)return;
  try{p.sv=await toggle('saved_posts',p.id);toast(p.sv?'Saved':'Removed from saved');if(CUR==='HomeFeed')feedR()}
  catch(e){toast(e.message||'Could not save')}
};
const act=window.rAct,busy={};
window.rAct=async(i,k)=>{
  if(!XDB.live()||(k!=='rpd'&&k!=='sv'))return act(i,k);
  const r=RLS[i],p=P(r.pid);if(!p||busy[k+p.id])return;
  busy[k+p.id]=1;
  try{
    if(k==='rpd'){const on=await toggle('post_reposts',p.id);p.rpd=on;r.rpd=!on;toast(on?'Reposted':'Repost removed')}
    else{await saveP(p.id);r.sv=p.sv;r.rpd=!r.rpd}
    await act(i,'rpd');
  }catch(e){toast(e.message||'Could not update')}
  busy[k+p.id]=0;
};
const draw=window.rl;
window.rl=()=>{
  RLS.forEach(r=>{const p=P(r.pid);if(p){r.sv=p.sv;r.rpd=p.rpd;r.rp=p.rp||0;r.cm=p.cm}});
  draw();
  document.querySelectorAll('#rfx .rl[data-i]').forEach(c=>{
    const r=RLS[c.dataset.i],p=r&&P(r.pid),info=c.querySelector('.rinfo');
    if(p&&info){const s=document.createElement('small');s.textContent=fnum(p.views||0)+' views';info.appendChild(s)}
  });
};

/* reel video stays playable above its comments */
const media=window.cpMedia;
window.cpMedia=p=>{
  const it=p.isReel&&p.items&&p.items[0];
  if(!it||it.kind!=='vid'||!it.url)return media(p);
  return "<video class='xm' data-p='"+p.id+"' data-i='0' src='"+it.url.replace(/'/g,'%27')+"' controls autoplay loop playsinline onerror='xtMediaError(this)' style='width:100%;max-height:360px;border-radius:14px'></video>";
};

/* one view per signed-in person per post: the table key is (post_id,user_id) */
const seen=new Set();
const eye=new IntersectionObserver(es=>es.forEach(x=>{
  const id=x.target.dataset.p;
  if(x.intersectionRatio<.6||seen.has(id)||!XDB.live())return;
  seen.add(id);
  XDB.rest('post_views','POST',{post_id:id,user_id:AUTH.uid()},'return=minimal').catch(e=>{if(!/duplicate|23505/i.test(e.message))seen.delete(id)});
}),{threshold:.6});
setInterval(()=>document.querySelectorAll('.xm[data-p]').forEach(e=>eye.observe(e)),1500);

/* about one reel in three also shows on the For you feed, the same ones each time */
const list=window.posts;
window.posts=()=>{
  const out=list().slice();
  if(typeof FT!=='undefined'&&FT!=='For you')return out;
  POSTS.filter(p=>p.isReel&&!p.hid&&parseInt(p.id.slice(-2),16)%3===0).forEach((p,i)=>out.splice(Math.min(out.length,i*4+2),0,p));
  return out;
};
if(XDB.live())XDB.loadFeed().then(()=>{if(CUR==='HomeFeed')feedR()}).catch(()=>{});
})();
