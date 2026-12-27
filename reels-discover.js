/* Xtrendz Reels: a Discover tab with its own grid page, and a centred message when a tab has no reels. */
(()=>{
const css=document.createElement('style');
css.textContent=`
#rfx .xd-page{position:absolute;inset:0;overflow-y:auto;padding:76px 8px 24px;box-sizing:border-box;color:#fff}
#rfx .xd-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
#rfx .xd-tile{position:relative;aspect-ratio:9/16;border:0;padding:0;border-radius:8px;overflow:hidden;cursor:pointer;color:#fff;font:inherit}
#rfx .xd-tile video,#rfx .xd-tile img{width:100%;height:100%;object-fit:cover;pointer-events:none}
#rfx .xd-tile span{position:absolute;left:0;right:0;bottom:0;padding:18px 6px 6px;font-size:11px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:linear-gradient(transparent,#000c)}
#rfx .xd-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;color:#fff}
#rfx .xd-empty b{font-size:19px}#rfx .xd-empty p{margin:0;opacity:.75;max-width:280px}`;
document.head.appendChild(css);

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
const own=r=>POSTS.some(p=>p.id===r.pid&&p.own);
const earlier=window.rlist;

/* Discover: creators you don't follow yet; if there are none, other people's most liked reels */
window.rlist=()=>{
  if(RT2!=='Discover')return earlier();
  const others=RLS.map((r,i)=>Object.assign({i},r)).filter(r=>!own(r));
  const fresh=others.filter(r=>!isF(r.by)&&!FRIENDS.includes(r.by));
  return (fresh.length?fresh:others).sort((a,b)=>(b.lk||0)-(a.lk||0));
};

function tab(){
  const tabs=document.querySelector('.rtop .rtabs');
  if(!tabs||tabs.querySelector('.xd-tab'))return;
  const chip=el('span','sc xd-tab'+(RT2==='Discover'?' on':''),'Discover');
  chip.onclick=()=>{RT2='Discover';openS('ReelsFeed',1)};
  tabs.insertBefore(chip,tabs.children[1]||null);
}

function grid(box,cards){
  const page=el('div','xd-page'),list=el('div','xd-grid');
  cards.forEach(card=>{
    const i=Number(card.dataset.i),r=RLS[i];
    if(!r)return;
    const tile=el('button','xd-tile'),media=card.querySelector('video,img:not(.av)');
    tile.style.background=g(i);
    const src=media&&(media.getAttribute('src')||(media.querySelector('source')||{}).src);
    if(src){
      const copy=el(media.tagName.toLowerCase());
      if(copy.tagName==='VIDEO'){copy.muted=true;copy.playsInline=true;copy.preload='metadata';copy.src=src.split('#')[0]+'#t=0.5'}
      else copy.src=src;
      tile.appendChild(copy);
    }
    tile.appendChild(el('span','',(r.anon?'':'@'+r.u+' ')+(r.cap||'')));
    tile.onclick=()=>{window.RFIRST=i;RT2='For you';openS('ReelsFeed',1)};
    list.appendChild(tile);
  });
  page.appendChild(list);
  box.querySelectorAll('video').forEach(v=>v.pause());
  box.replaceChildren(page);
}

function empty(box){
  const wrap=el('div','xd-empty'),button=el('span','sc on','Create a reel');
  const text={Following:'People you follow haven\u2019t posted a reel.',Friends:'Your friends haven\u2019t posted a reel.',Trending:'No reels are trending yet.',Discover:'There are no new creators to show yet.'}[RT2]||'Publish the first one.';
  button.onclick=()=>openS('CreateReel');
  wrap.append(el('b','','No reels here yet'),el('p','',text),button);
  box.replaceChildren(wrap);
}

function update(){
  if(CUR!=='ReelsFeed')return;
  tab();
  const box=$('rfx');
  if(!box||box.querySelector('.xd-page,.xd-empty'))return;
  const cards=[...box.querySelectorAll('.rl[data-i]')];
  if(cards.length){if(RT2==='Discover')grid(box,cards)}
  else if(box.textContent.includes('No reels here yet'))empty(box);
}
new MutationObserver(update).observe(document.body,{childList:true,subtree:true});
update();
})();
