/* Rich search results: previews come from one search_previews call. Load after discovery.js. */
(()=>{
if(typeof XDB==='undefined')return;
const rpc=(f,b)=>XDB.rest('rpc/'+f,'POST',b);
const find=(q,c,o=0)=>rpc(/^(groups|music|live)$/.test(c)?'search_xtrend_more':'search_xtrend',{q,cat:c,page_size:20,page_offset:o});
const n=v=>fnum(Number(v)||0),tick=v=>v?' ✔️':'';
const pub=(b,p)=>p?SB.url+'/storage/v1/object/public/'+b+'/'+String(p).split('/').map(encodeURIComponent).join('/'):'';
const face=(u,s=44)=>`<div style='width:${s}px;height:${s}px;flex:none;border-radius:50%;overflow:hidden;background:var(--bd)'>${u?`<img src='${esc(u)}' loading='lazy' style='width:100%;height:100%;object-fit:cover'>`:''}</div>`;
const faces=a=>`<span style='display:inline-flex;padding-left:8px'>${a.map(u=>`<span style='margin-left:-8px'>${face(u,22)}</span>`).join('')}</span>`;
const who=(d,sub)=>`<div style='display:flex;gap:10px;align-items:center'>${face(d.avatar)}<div style='flex:1;min-width:0'><b>${esc(d.name||d.username||'User')}${tick(d.verified)}</b><small style='display:block;color:var(--mut)'>${sub}</small></div></div>`;
const text=t=>t?`<p style='margin:8px 0'>${esc(t)}</p>`:'';
const small=t=>`<small style='color:var(--mut)'>${t}</small>`;
const act=(a,l)=>`<button class='fol' data-a='${a}' style='margin-top:8px'>${l}</button>`;
const draw={
  people:d=>who(d,(d.username?'@'+esc(d.username):'')+(d.creator?' · Creator':''))+text(d.bio)
    +small(`${n(d.followers)} followers · ${n(d.following)} following · ${n(d.posts)} posts`)
    +(d.mutual&&d.mutual.n?`<div>${faces(d.mutual.faces)} ${small('Followed by '+esc(d.mutual.first)+(d.mutual.n>1?' and '+(d.mutual.n-1)+' more you follow':''))}</div>`:'')
    +(d.me?'':`<div>${act('follow',d.followed?'Following':'Follow')}</div>`),
  posts:d=>{
    const video=d.media&&String(d.media.mime_type).startsWith('video/');
    const box=d.media?`<div class='sm' style='position:relative;border-radius:12px;overflow:hidden;background:#000;${d.reel?'width:120px;height:200px':'width:100%;height:170px'};margin-top:8px'>${video||d.reel?`<span style='position:absolute;left:8px;top:8px;color:#fff;z-index:1'>${ic('play',22)}</span>`:''}${d.n_media>1?`<span style='position:absolute;right:8px;top:8px;color:#fff;z-index:1'>+${d.n_media-1}</span>`:''}</div>`:'';
    return who(d,(d.username?'@'+esc(d.username)+' · ':'')+timeAgo(d.at))+text(d.body)+box+`<div>${small(`${n(d.views)} views · ${n(d.likes)} likes · ${n(d.comments)} comments · ${n(d.reposts)} reposts · ${n(d.shares)} shares`)}</div>`;
  },
  groups:d=>(d.cover?`<img src='${esc(pub('community-media',d.cover))}' loading='lazy' style='width:100%;height:90px;object-fit:cover;border-radius:12px;margin-bottom:8px'>`:'')
    +who({name:d.name,avatar:pub('community-media',d.avatar)},(d.private?'Private':'Public')+(d.category?' · '+esc(d.category):''))+text(d.about)
    +`<div>${faces(d.faces||[])} ${small(n(d.members)+' members')}</div>`
    +act(d.status==='active'?'open':'join',d.status==='active'?'Open group':d.status==='requested'?'Requested':d.status==='invited'?'Accept invite':d.private?'Request to join':'Join')
};
/* Private post media needs a signed link, requested only when the card is on screen. */
const io=new IntersectionObserver(es=>es.forEach(async e=>{
  if(!e.isIntersecting)return;const box=e.target;io.unobserve(box);
  try{
    const m=box.media,url=await XDB.mediaUrl(m),video=String(m.mime_type).startsWith('video/');
    const el=document.createElement(video?'video':'img');
    if(video){el.muted=true;el.playsInline=true;el.preload='metadata';el.src=url+'#t=0.1'}else el.src=url;
    el.style.cssText='width:100%;height:100%;object-fit:cover';box.appendChild(el);
  }catch(x){box.insertAdjacentHTML('beforeend',"<small style='color:#fff;padding:8px'>Preview unavailable</small>")}
}));
async function open(x,d){
  if(x.category==='hashtags'){SC='Posts';return srch(x.title)}
  if(x.category==='people'||x.category==='creators')return person((d&&d.name)||x.snippet||x.title);
  if(x.category==='groups'){
    if(!d||d.status!=='active')return toast('Join this group to open it');
    await XDB.loadConversations();return chatOpen(d.name,true);
  }
  if(x.category==='music'||x.category==='live')return toast('Opening this from search is coming next');
  if(!P(x.id))await XDB.loadFeed();
  if(!P(x.id))return toast('This post is not available here yet');
  x.category==='reels'?openPostReel(x.id):openS('Comments',0,x.id);
}
function card(x,d){
  const c=document.createElement('div');c.className='glass card';c.style.cursor='pointer';
  const kind=x.category==='creators'?'people':x.category==='reels'?'posts':x.category;
  const paint=()=>{
    c.innerHTML=d&&draw[kind]?draw[kind](d):`<b>${esc(x.title)}${tick(x.verified)}</b><p>${esc(x.snippet||'')}</p>`;
    const box=c.querySelector('.sm');if(box){box.media=d.media;io.observe(box)}
  };
  paint();
  c.onclick=async e=>{
    const b=e.target.closest('[data-a]');
    try{
      if(!b)return await open(x,d);
      if(b.dataset.a==='open')return await open(x,d);
      b.disabled=true;
      if(b.dataset.a==='follow'){await XDB.toggleFollow(d.username,!d.followed);d.followed=!d.followed;d.followers=Number(d.followers)+(d.followed?1:-1)}
      else{d.status=await rpc('community_action',{c:x.id,action:'join'});if(d.status==='active')d.members++}
      paint();
    }catch(err){if(b)b.disabled=false;toast(err.message||'Could not complete that')}
  };
  return c;
}
async function cards(rows){
  const ids=k=>rows.filter(r=>k.includes(r.category)).map(r=>r.id);
  let info={};
  try{info=await rpc('search_previews',{p_people:ids(['people','creators']),p_posts:ids(['posts','reels']),p_groups:ids(['groups'])})}catch(e){console.warn(e)}
  return rows.map(r=>card(r,info[r.id]));
}
let turn=0,timer;
async function run(e,t){
  const q=SQ.trim(),all=SC==='All';
  const cats=all?['People','Posts','Reels','Groups','Music','Creators','Live']:[SC];
  const names=q.startsWith('#')?['Hashtags'].concat(cats):cats;
  const found=await Promise.all(names.map(c=>find(q,c.toLowerCase()).catch(()=>null)));
  const built=await cards(found.flatMap(r=>(r||[]).slice(0,all?3:20)));
  if(t!==turn||!e.isConnected)return;
  e.textContent='';
  found.forEach((r,i)=>{
    if(!r||!r.length)return;
    const h=document.createElement('h4');h.textContent=names[i];e.appendChild(h);
    built.splice(0,Math.min(r.length,all?3:20)).forEach(c=>e.appendChild(c));
    const more=(label,fn)=>{const b=document.createElement('button');b.className='fol';b.textContent=label;b.onclick=()=>fn(b);e.appendChild(b)};
    if(all&&r.length>3)more('See all',()=>{SC=names[i];openS('UniversalSearch')});
    let at=r.length;
    if(!all&&r.length===20)more('Load more',async b=>{
      b.disabled=true;
      try{const next=await find(q,names[i].toLowerCase(),at);at+=next.length;(await cards(next)).forEach(c=>e.insertBefore(c,b));if(next.length<20)b.remove();else b.disabled=false}
      catch(x){b.disabled=false;toast('Could not load more')}
    });
  });
  if(!e.children.length)e.innerHTML="<div class='glass card' style='text-align:center'>"+(found.includes(null)?'Search failed. Type again to retry.':'No results')+'</div>';
}
const prev=window.sR;
window.sR=()=>{
  const e=$('sres');if(!e)return;
  if(!XDB.live()||!SQ.trim()){turn++;clearTimeout(timer);return prev()}
  const t=++turn;clearTimeout(timer);
  e.innerHTML="<div class='glass card' style='text-align:center'>Searching...</div>";
  timer=setTimeout(()=>run(e,t),300);
};
})();
