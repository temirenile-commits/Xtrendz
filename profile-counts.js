/* Xtrendz counts beside the icons, and creator labels on saved items. Loaded after profile-manage.js. */
(()=>{
const css=document.createElement('style');
css.textContent=`.xtstat{display:none!important}
.xtby{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:4px;padding:4px 6px;background:#000a;color:#fff;font-size:11px;line-height:16px;text-align:left}
.xtby i{flex:none;width:16px;height:16px;border-radius:50%;background:#687d9c center/cover no-repeat}
.xtby span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.xtsv .txt{padding-bottom:28px}`;
document.head.appendChild(css);

/* ---- saves and shares come from the database ---- */
const counts={},asked={};
async function fetchCounts(ids){
  const need=[...new Set(ids)].filter(id=>id&&!(Date.now()-asked[id]<20000));
  if(!need.length)return;
  need.forEach(id=>asked[id]=Date.now());
  try{
    const rows=await XDB.rest('rpc/post_engagement_counts','POST',{p_ids:need});
    rows.forEach(r=>counts[r.post_id]={saves:Number(r.saves),shares:Number(r.shares)});
    paint();
  }catch(e){console.warn(e)}
}
const refresh=id=>{delete asked[id];fetchCounts([id])};

const share=window.sharePost;
window.sharePost=(id,...a)=>{
  const out=share(id,...a);
  if(XDB.live())XDB.rest('post_shares?on_conflict=post_id,user_id','POST',{post_id:String(id),user_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal').then(()=>refresh(String(id))).catch(e=>console.warn(e));
  return out;
};
const save=window.saveP;
window.saveP=async(id,...a)=>{const out=await save(id,...a);if(XDB.live())refresh(String(id));return out};

/* keep the icon, replace whatever number or label sits beside it */
function setNum(el,n){
  if(!el)return;
  const text=fnum(n),icon=[...el.children].find(c=>c.matches('svg')||c.querySelector('svg'));
  if(!icon||(el.dataset.n===text&&el.textContent.trim()===text))return;
  el.dataset.n=text;el.replaceChildren(icon,document.createTextNode(' '+text));
}
const eyeSvg="<svg width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><path d='M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'/><circle cx='12' cy='12' r='3'/></svg>";

function paint(){
  if(!XDB.live())return;
  const ids=[];
  /* post cards: comment, repost, like, views, save, share */
  document.querySelectorAll('[onclick^="likeP("]').forEach(like=>{
    if(like.closest('.fsv,.rl'))return;
    const m=like.getAttribute('onclick').match(/[0-9a-f-]{36}/),p=m&&P(m[0]),row=like.closest('.acts')||like.parentElement;
    if(!p||!row)return;
    ids.push(p.id);
    const kids=[...row.children],i=kids.findIndex(k=>k===like||k.contains(like));
    const find=(fn,at)=>kids.find(k=>k.matches('[onclick*="'+fn+'("]')||k.querySelector('[onclick*="'+fn+'("]'))||kids[at];
    setNum(kids[i-1],(p.rp||0)+(p.rpd?1:0));
    setNum(kids[i+1],p.views||0);
    const c=counts[p.id];
    if(c){setNum(find('saveP',i+2),c.saves);setNum(find('sharePost',i+3),c.shares)}
  });
  /* reels: the buttons down the side */
  document.querySelectorAll('#rfx .rl[data-i]').forEach(card=>{
    const r=RLS[card.dataset.i],p=r&&P(r.pid),side=card.querySelector('.rside');
    if(!p||!side)return;
    ids.push(p.id);
    card.querySelectorAll('.rinfo > small').forEach(s=>{if(/ views$/.test(s.textContent))s.remove()});
    let eye=side.querySelector('.xteye');
    if(!eye){eye=document.createElement('div');eye.className='ra xteye';eye.innerHTML='<div>'+eyeSvg+'</div><small></small>';side.insertBefore(eye,side.children[3]||null)}
    const label=(el,n)=>{if(el&&el.textContent!==fnum(n))el.textContent=fnum(n)};
    label(eye.querySelector('small'),p.views||0);
    const c=counts[p.id],items=[...side.querySelectorAll('.ra:not(.xteye)')];
    if(c&&items[3]&&items[4]){label(items[3].querySelector('small'),c.shares);label(items[4].querySelector('small'),c.saves)}
  });
  fetchCounts(ids);
}

/* ---- saved items: creator picture and @username ---- */
const who={},wanted=new Set();
function creators(){
  const tiles=[...document.querySelectorAll('.xtsv button[data-id]')],need=[];
  tiles.forEach(b=>{
    const id=b.dataset.id,c=who[id];
    if(!c){if(!wanted.has(id)){wanted.add(id);need.push(id)}return}
    if(b.querySelector('.xtby'))return;
    const tag=document.createElement('div'),pic=document.createElement('i'),name=document.createElement('span');
    tag.className='xtby';name.textContent=c.name;
    if(c.avatar&&!/["\\\s]/.test(c.avatar))pic.style.backgroundImage='url("'+c.avatar+'")';
    tag.append(pic,name);b.appendChild(tag);
  });
  if(need.length)XDB.rest('feed_posts?select=id,author_username,author_avatar_url,anonymous_mode&id=in.('+need.join(',')+')').then(rows=>{
    rows.forEach(r=>{const anon=r.anonymous_mode&&r.anonymous_mode!=='none';
      who[r.id]={name:anon?'Anonymous':'@'+(r.author_username||'unknown'),avatar:anon?'':r.author_avatar_url||''}});
    creators();
  }).catch(e=>{need.forEach(id=>wanted.delete(id));console.warn(e)});
}

new MutationObserver(()=>{paint();creators()}).observe(document.body,{childList:true,subtree:true});
setInterval(paint,1500);
})();
