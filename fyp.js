/* Xtrendz For you: server-mixed order (fyp_feed), "also liked this", Not interested, search signals and the private account switch.
   If the database cannot be reached the existing order stays. */
(()=>{
let info={};
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.fyp-bar{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:4px 0;font-size:12px;color:var(--mut,#999)}
.fyp-no{margin-left:auto;background:rgba(20,20,24,.7);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}`}));

async function rank(){
  if(!XDB.live())return;
  try{
    const [a,b]=await Promise.all([false,true].map(r=>rpc('fyp_feed',{p_reels:r,p_limit:100})));
    info=Object.fromEntries(a.concat(b).map(x=>[x.post_id,x]));
  }catch(e){console.warn('for you unavailable',e)}
}
const base=XDB.loadFeed;
XDB.loadFeed=window.xtLoadFeed=async(...args)=>{await base(...args);await rank()};

const at=id=>info[id]?info[id].pos:1e9;
const homeList=window.posts,reelList=window.rlist;
window.posts=()=>{const a=homeList();return FT==='For you'?a.filter(p=>!p.hid).sort((x,y)=>at(x.id)-at(y.id)):a};
window.rlist=()=>{const a=reelList();return RT2==='For you'?a.filter(r=>!(P(r.pid)||{}).hid).sort((x,y)=>at(x.pid)-at(y.pid)):a};

const bar=p=>{
  const who=info[p.id]&&info[p.id].liked_by;
  if(p.own&&!who)return '';
  return "<div class='fyp-bar'>"+(who?"<span>@"+esc(who)+" also liked this</span>":'')+(p.own?'':"<button class='fyp-no' data-fyp-hide='"+esc(p.id)+"'>Not interested</button>")+"</div>";
};
const head=window.cpostH;
window.cpostH=p=>head(p)+(XDB.live()?bar(p):'');
const reels=window.rl;
window.rl=()=>{
  reels();
  if(!XDB.live())return;
  document.querySelectorAll('#rfx .rl[data-i]').forEach(c=>{
    const r=RLS[c.dataset.i],p=r&&P(r.pid),box=c.querySelector('.rinfo');
    if(p&&box&&!box.querySelector('.fyp-bar'))box.insertAdjacentHTML('beforeend',bar(p));
  });
};
document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('[data-fyp-hide]');
  if(!b)return;
  e.preventDefault();e.stopPropagation();b.disabled=true;
  try{
    await rpc('fyp_hide',{p_post:b.dataset.fypHide});
    const p=P(b.dataset.fypHide);if(p)p.hid=true;
    toast('You will see less like this');
    if(CUR==='HomeFeed')feedR();else if(CUR==='ReelsFeed')rl();
  }catch(x){b.disabled=false;toast('Could not save. Try again')}
},true);

/* search history: record what was typed once the person pauses */
const rest=XDB.rest;let timer;
XDB.rest=function(path,method,body,...more){
  if(path==='rpc/search_xtrend'&&body&&String(body.q||'').trim().length>=3){
    clearTimeout(timer);const q=String(body.q).trim();
    timer=setTimeout(()=>rpc('record_search',{p_q:q}).catch(()=>{}),1500);
  }
  return rest.call(this,path,method,body,...more);
};

/* Private account switch, placed under "Allow tags and mentions" in Settings */
async function bind(label){
  const row=label.closest('.row')||label.parentElement;
  if(row.dataset.fypPriv)return;row.dataset.fypPriv=1;
  const mine=document.createElement('label');mine.className=row.className;
  mine.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:12px';
  mine.innerHTML="<span><b>Private account</b><small style='display:block'>Hidden from search and suggestions. Online status hidden.</small></span>";
  const box=document.createElement('input');box.type='checkbox';box.disabled=true;
  mine.appendChild(box);row.after(mine);
  try{
    const [r]=await XDB.rest('profile_settings?select=profile_visibility&user_id=eq.'+AUTH.uid());
    box.checked=!!r&&r.profile_visibility==='private';box.disabled=false;
  }catch(e){mine.remove();delete row.dataset.fypPriv;return}
  box.onchange=async()=>{
    box.disabled=true;
    try{await XDB.rest('profile_settings?on_conflict=user_id','POST',{user_id:AUTH.uid(),profile_visibility:box.checked?'private':'public'},'resolution=merge-duplicates,return=minimal')}
    catch(e){box.checked=!box.checked;toast('Could not save. Try again')}
    box.disabled=false;
  };
}
new MutationObserver(()=>{
  if(!XDB.live())return;
  document.querySelectorAll('b,span,div,label,p').forEach(e=>{if(!e.children.length&&e.textContent.trim()==='Allow tags and mentions')bind(e)});
}).observe(document.body,{childList:true,subtree:true});

rank().then(()=>{if(CUR==='HomeFeed')feedR()});
})();
