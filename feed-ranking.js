/* Xtrendz curation: orders "For you" and "Trending" using the ranking functions in the database
   (for_you_posts and trending_posts). If they cannot be reached, the normal newest-first order stays. */
(()=>{
let trend={},range=24;
const load=XDB.loadFeed;
const scores=async(name,args)=>{
  const [posts,reels]=await Promise.all([false,true].map(r=>XDB.rest('rpc/'+name,'POST',Object.assign({p_reels:r},args))));
  return Object.fromEntries(posts.concat(reels).map(x=>[x.post_id,Number(x.score)]));
};
async function rank(){
  if(!XDB.live())return;
  try{
    const [mine,hot]=await Promise.all([scores('for_you_posts',{}),scores('trending_posts',{p_hours:range})]);
    trend=hot;
    const at=p=>p.id in mine?mine[p.id]:-1e9;
    POSTS.sort((a,b)=>at(b)-at(a));
  }catch(e){console.warn('ranking unavailable',e)}
}
XDB.loadFeed=async(...args)=>{await load(...args);await rank()};

/* Trending tab on Home and Reels */
const homeList=window.posts,reelList=window.rlist;
window.posts=()=>FT==='Trending'?POSTS.filter(p=>!p.hid&&!p.isReel&&p.id in trend).sort((a,b)=>trend[b.id]-trend[a.id]):homeList();
window.rlist=()=>RT2==='Trending'?RLS.map((r,i)=>Object.assign({i},r)).filter(r=>r.pid in trend).sort((a,b)=>trend[b.pid]-trend[a.pid]):reelList();

/* choose the time range trending is measured over */
function chips(){
  const feed=$('feedx'),old=document.querySelector('.xt-range');
  if(CUR!=='HomeFeed'||FT!=='Trending'||!feed){if(old)old.remove();return}
  if(old)return;
  const row=document.createElement('div');row.className='xt-range';row.style.margin='8px 0';
  [[1,'Last hour'],[24,'Today'],[168,'This week']].forEach(([hours,label])=>{
    const b=document.createElement('span');b.className='sc'+(hours===range?' on':'');b.textContent=label;
    b.onclick=async()=>{range=hours;row.remove();await rank();feedR();chips()};
    row.appendChild(b);
  });
  feed.before(row);
}
new MutationObserver(chips).observe(document.body,{childList:true,subtree:true});

rank().then(()=>{if(CUR==='HomeFeed')feedR()});
})();
