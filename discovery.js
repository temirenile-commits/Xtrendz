/* Xtrend discovery: server search inside the existing Search screen, and Trending tabs. */
(()=>{
const rpc=(f,b)=>XDB.rest('rpc/'+f,'POST',b);
const search=(q,cat,offset=0)=>rpc(/^(groups|music|live)$/.test(cat)?'search_xtrend_more':'search_xtrend',{q,cat,page_size:20,page_offset:offset});
const local=window.sR;let turn=0,timer;
function row(x){
  const d=document.createElement('div');d.className='glass card';d.style.cursor='pointer';
  const b=document.createElement('b'),s=document.createElement('p');
  b.textContent=x.title+(x.verified?' ✔️':'');s.textContent=x.snippet||'';d.append(b,s);
  d.onclick=async()=>{
    try{
      if(x.category==='hashtags'){SC='Posts';return srch(x.title)}
      if(x.category==='people'||x.category==='creators')return person(x.snippet||x.title);
      if(x.category==='groups'){const r=await rpc('community_action',{c:x.id,action:'join'});return toast(r==='requested'?'Join request sent':'You are in this group. Find its chat in Messages')}
      if(x.category==='music'||x.category==='live')return toast('Opening this from search is coming next');
      if(!P(x.id))await XDB.loadFeed();
      x.category==='reels'?openPostReel(x.id):openS('Comments',0,x.id);
    }catch(e){toast(e.message||'Could not open')}
  };
  return d;
}
async function run(e,n){
  const q=SQ.trim(),all=SC==='All';
  const cats=all?['People','Posts','Reels','Groups','Music','Creators','Live']:[SC];
  const names=q.startsWith('#')?['Hashtags'].concat(cats):cats;
  const found=await Promise.all(names.map(c=>search(q,c.toLowerCase()).catch(()=>null)));
  if(n!==turn||!e.isConnected)return;
  e.textContent='';
  found.forEach((r,i)=>{
    if(!r||!r.length)return;
    const h=document.createElement('h4');h.textContent=names[i];e.appendChild(h);
    r.slice(0,all?3:20).forEach(x=>e.appendChild(row(x)));
    const more=(label,fn)=>{const b=document.createElement('button');b.className='fol';b.textContent=label;b.onclick=()=>fn(b);e.appendChild(b)};
    if(all&&r.length>3)more('See all',()=>{SC=names[i];openS('UniversalSearch')});
    let at=r.length;
    if(!all&&r.length===20)more('Load more',async b=>{
      b.disabled=true;
      try{const next=await search(q,names[i].toLowerCase(),at);at+=next.length;next.forEach(x=>e.insertBefore(row(x),b));if(next.length<20)b.remove();else b.disabled=false}
      catch(x){b.disabled=false;toast('Could not load more')}
    });
  });
  if(!e.children.length)e.innerHTML="<div class='glass card' style='text-align:center'>"+(found.includes(null)?'Search failed. Type again to retry.':'No results')+'</div>';
}
window.sR=()=>{
  const e=$('sres');if(!e)return;
  if(!XDB.live()||!SQ.trim()){turn++;clearTimeout(timer);return local()}
  const n=++turn;clearTimeout(timer);
  e.innerHTML="<div class='glass card' style='text-align:center'>Searching...</div>";
  timer=setTimeout(()=>run(e,n),300);
};

/* Trending tabs use the server ranking; with too little activity the old order stays */
const cache={};
function ranked(reels){
  const k=reels?'r':'p',c=cache[k]||(cache[k]={at:0,ids:[]});
  if(XDB.live()&&Date.now()-c.at>60000){
    c.at=Date.now();
    rpc('trending_posts',{reels,hours:72}).then(r=>{const ids=r.map(x=>x.id);if(ids.join()!==c.ids.join()){c.ids=ids;reels?rl():feedR()}}).catch(console.warn);
  }
  return c.ids;
}
const order=(list,ids,key)=>{const a=ids.map(id=>list.find(x=>x[key]===id)).filter(Boolean);return a.length?a:list};
const posts0=window.posts;
window.posts=()=>FT==='Trending'?order(posts0(),ranked(false),'id'):posts0();
const reels0=window.rlist;
window.rlist=()=>RT2==='Trending'?order(reels0(),ranked(true),'pid'):reels0();
})();
