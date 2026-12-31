/* Xtrendz Market promotions (preview only: no billing, targeting or ad policy yet).
   Reels: a small glass card flows right to left on the most viewed reels. Home: an occasional card when views are high. */
(()=>{
const SHARE=0.3,MIN_VIEWS=3,HOT_VIEWS=10;
let visible=new Set(),busy=false,checked=0,turn=0;
const css=document.createElement('style');
css.textContent=`
#rfx .rinfo.xt-has-ad .xr-next{display:none}
.xt-adlane{overflow:hidden;margin-bottom:10px;max-width:100%}
.xt-ad{display:flex;align-items:center;gap:8px;width:184px;height:52px;box-sizing:border-box;padding:6px 8px;border-radius:12px;cursor:pointer;color:#fff;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);animation:xt-flow 12s ease-in-out infinite}
.xt-ad i{flex:none;width:38px;height:38px;border-radius:8px}
.xt-ad span{min-width:0;display:block}.xt-ad b,.xt-ad small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
.xt-ad b{font-size:12px}.xt-ad small{font-size:10px;opacity:.8}
@keyframes xt-flow{0%{transform:translateX(100vw)}14%,80%{transform:translateX(0)}94%,100%{transform:translateX(-110%)}}
.xt-promo{display:flex;align-items:center;gap:12px;cursor:pointer}.xt-promo i{flex:none;width:72px;height:72px;border-radius:14px}`;
document.head.appendChild(css);

/* real Market listings when there are any, otherwise one clearly labelled sample */
function offer(){
  const paid=window.xtSponsored&&xtSponsored();if(paid)return paid;
  const list=PRODS.filter(p=>p.st>0);
  if(!list.length)return {title:'Discover Xtrend Market',note:'Sample ad \u00b7 tap to shop',art:g(3),open:()=>openS('MarketHome')};
  const p=list[turn++%list.length];
  return {title:p.n||p.t||p.title||p.name||'Market product',note:'Sponsored \u00b7 '+money(p.p),art:g(p.id),open:()=>openS('ProductDetails',0,p.id)};
}
function fill(node,ad){
  const art=document.createElement('i'),text=document.createElement('span'),title=document.createElement('b'),note=document.createElement('small');
  art.style.background=ad.art;title.textContent=ad.title;note.textContent=ad.note;
  text.append(title,note);node.replaceChildren(art,text);
  node.onclick=e=>{e.stopPropagation();ad.open()};
}

/* live streams reuse the same card (news.js) */
window.xtAd={offer,fill};

/* "highest visibility": the most viewed share of reels. Later policies belong here. */
async function measure(){
  if(!XDB.live()||busy||Date.now()-checked<60000)return;
  const ids=POSTS.map(p=>p.id);
  if(!ids.length)return;
  busy=true;checked=Date.now();
  try{
    const rows=await XDB.rest('rpc/post_view_counts','POST',{p_ids:ids});
    const views=Object.fromEntries(rows.map(r=>[r.post_id,Number(r.views)]));
    const reels=POSTS.filter(p=>p.isReel).sort((a,b)=>(views[b.id]||0)-(views[a.id]||0));
    visible=new Set(reels.slice(0,Math.ceil(reels.length*SHARE)).filter(p=>views[p.id]>=MIN_VIEWS).map(p=>p.id));
    const total=POSTS.filter(p=>!p.isReel).reduce((n,p)=>n+(views[p.id]||0),0);
    home(total>=HOT_VIEWS);
  }catch(e){console.warn('view counts unavailable',e)}
  finally{busy=false}
}

/* Home: when views are high, sometimes place one card between posts */
let promo=null,spot=0,until=0;
function home(hot){
  if(Date.now()<until)return;
  until=Date.now()+180000;
  promo=hot&&Math.random()<0.5?offer():null;
  spot=1+Math.floor(Math.random()*4);
}
function place(){
  measure();
  document.querySelectorAll('#rfx .rl[data-i]').forEach(card=>{
    const r=RLS[card.dataset.i],info=card.querySelector('.rinfo');
    if(!r||!info||!visible.has(r.pid)||info.querySelector('.xt-ad'))return;
    const lane=document.createElement('div'),box=document.createElement('div');
    lane.className='xt-adlane';box.className='xt-ad';fill(box,offer());
    box.addEventListener('animationiteration',()=>fill(box,offer()));
    lane.appendChild(box);info.prepend(lane);info.classList.add('xt-has-ad');
  });
  const feed=$('feedx');
  if(promo&&CUR==='HomeFeed'&&FT==='For you'&&feed&&feed.children.length>1&&!feed.querySelector('.xt-promo')){
    const card=document.createElement('div');card.className='glass card xt-promo';fill(card,promo);
    feed.insertBefore(card,feed.children[Math.min(spot,feed.children.length)]||null);
  }
}
new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
setInterval(place,5000);
})();
