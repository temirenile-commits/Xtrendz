/* Xtrendz reels layout and recommendations: compact frosted-glass controls over full-screen video. */
(()=>{
const GLASS='background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.22);-webkit-backdrop-filter:blur(14px) saturate(1.4);backdrop-filter:blur(14px) saturate(1.4);box-shadow:0 2px 10px rgba(0,0,0,.25);color:#fff';
const css=document.createElement('style');
css.textContent=`
#rfx .rl{border-radius:0;margin:0;padding:0;box-shadow:none}
#rfx .rv{bottom:0}
#rfx .rside{right:10px;bottom:62px;width:48px;gap:8px;align-items:center}
#rfx .rside .ra{order:0!important;gap:3px}
#rfx .ra>div{${GLASS};width:42px;height:42px;border-radius:50%;display:grid;place-items:center;cursor:pointer;filter:none;transition:transform .15s}
#rfx .ra>div:active{transform:scale(.9)}
#rfx .ra svg{width:21px;height:21px}
#rfx .ra>div.on{color:#ff4d6d}#rfx .ra>div.on svg{fill:currentColor}
#rfx .ra small{display:block;min-height:0;font-size:11px;font-weight:600;line-height:1.1;color:#fff;text-shadow:0 1px 3px #000}
#rfx .ra small:empty{display:none}
#rfx .rinfo{left:0;right:66px;bottom:0;padding:48px 8px 62px 14px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.7))}
#rfx .rinfo .ru{display:flex;align-items:center;gap:9px;margin-bottom:6px}
#rfx .rinfo .ru .av{display:block;flex:none;width:36px!important;height:36px!important;border:1.5px solid #fff;border-radius:50%}
#rfx .rinfo .ru b{font-size:15px}
#rfx .rinfo .rcap{font-size:13px;line-height:1.4;margin:0 0 4px}
#rfx .rinfo.xr-same .rtg{display:none}
.xr-disc{order:1;width:36px;height:36px;margin-top:4px;border-radius:50%;border:2px solid rgba(255,255,255,.6);cursor:pointer;animation:xr-spin 6s linear infinite}
.rl.pz .xr-disc{animation-play-state:paused}
@keyframes xr-spin{to{transform:rotate(360deg)}}
.xr-bar{${GLASS};position:absolute;left:10px;right:10px;bottom:10px;height:40px;border-radius:20px;z-index:4;display:flex;align-items:center;gap:9px;padding:0 14px;font-size:13px;font-weight:600;cursor:pointer}
.xr-bar span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xr-bar svg{width:17px;height:17px;flex:none}
.xr-line{position:absolute;left:24px;right:24px;bottom:5px;height:2px;background:#fff;z-index:4;border-radius:2px;transform-origin:left;transform:scaleX(0)}
.xr-next{${GLASS};display:block;width:fit-content;max-width:100%;box-sizing:border-box;margin-bottom:10px;padding:6px 12px;border-radius:14px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}`;
document.head.appendChild(css);

/* what this viewer lingers on, likes or saves; kept only on this device */
const KEY='xt-reel-interest';
let interest={};try{interest=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
const seen=new Set();
const STOP=new Set('this that with from your just what when have they them then than there here about into over some more very will would could should been being were does dont cant like love video reel'.split(' '));
const words=r=>[...new Set((String(r.cap||'').toLowerCase().replace(/#\w+/g,' ').match(/[a-z]{4,}/g)||[]).filter(w=>!STOP.has(w)))];
const tags=r=>(r.tags||[]).map(t=>t.toLowerCase());
const topics=r=>tags(r).concat(words(r));
function learn(r,weight){
  topics(r).forEach(t=>interest[t]=Math.min(20,(interest[t]||0)+weight));
  try{localStorage.setItem(KEY,JSON.stringify(Object.fromEntries(Object.entries(interest).sort((a,b)=>b[1]-a[1]).slice(0,100))))}catch(e){}
}

/* the related reel: shared hashtags count most, then creator, caption words, viewer interest and popularity */
function related(r,pool){
  const mine=tags(r),text=words(r);
  let best=null,top=0;
  pool.forEach(o=>{
    if(!o||o.pid===r.pid)return;
    const link=tags(o).filter(t=>mine.includes(t)).length*4+words(o).filter(w=>text.includes(w)).length*2+(!r.anon&&!o.anon&&o.u===r.u?3:0);
    const score=link+topics(o).reduce((n,t)=>n+(interest[t]||0),0)/10+Math.log10(1+(o.lk||0))-(seen.has(o.pid)?3:0);
    if(!best||score>top){best=o;top=score}
  });
  return best;
}
const term=r=>(r.tags&&r.tags[0])||words(r).sort((a,b)=>(interest[b]||0)-(interest[a]||0)||b.length-a.length)[0]||(!r.anon&&r.u)||'reels';

const el=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e};
function decorate(){
  const cards=[...document.querySelectorAll('#rfx .rl[data-i]')];
  if(!cards.length)return;
  const pool=cards.map(c=>RLS[c.dataset.i]);
  cards.forEach(card=>{
    const r=RLS[card.dataset.i],rail=card.querySelector('.rside');
    if(!r||!rail)return;
    if(!rail.querySelector('.xr-disc')){
      const disc=el('div','xr-disc'),face=card.querySelector('.ru .av');
      disc.style.background=face?face.style.background:g(1);
      disc.onclick=e=>{e.stopPropagation();if(!r.anon)person(r.by)};
      rail.appendChild(disc);
    }
    if(card.querySelector('.xr-bar'))return;
    const word=term(r),bar=el('div','xr-bar'),label=el('span','','Search \u00b7 '+word),video=card.querySelector('video'),info=card.querySelector('.rinfo');
    bar.innerHTML=ic('search',17);bar.append(label,el('b','','\u203a'));
    bar.onclick=e=>{e.stopPropagation();learn(r,2);tagSearch(word)};
    card.appendChild(bar);
    if(video){
      const line=el('i','xr-line');card.appendChild(line);
      video.addEventListener('timeupdate',()=>line.style.transform='scaleX('+(video.currentTime/(video.duration||1))+')');
    }
    if(!info)return;
    /* hashtags already written in the caption are not repeated underneath */
    const written=String(r.cap||'').toLowerCase();
    info.classList.toggle('xr-same',tags(r).every(t=>written.includes(t)));
    const next=related(r,pool);
    if(next){
      const caption=String(next.cap||'').trim().slice(0,28)||'another reel';
      const chip=el('div','xr-next','\u25b6  Watch next \u00b7 '+caption);
      chip.onclick=e=>{e.stopPropagation();learn(r,1);cards[pool.indexOf(next)].scrollIntoView({behavior:'smooth'})};
      info.prepend(chip);
    }
  });
}
new MutationObserver(decorate).observe(document.body,{childList:true,subtree:true});

/* a reel watched for a few seconds counts as interest */
let watching='',since=0;
setInterval(()=>{
  const card=document.querySelector('#rfx .rl.cur[data-i]'),r=card&&RLS[card.dataset.i];
  if(!r||document.hidden){watching='';return}
  if(watching!==r.pid){watching=r.pid;since=Date.now();return}
  if(since&&Date.now()-since>4000){since=0;seen.add(r.pid);learn(r,r.liked||r.sv?3:1)}
},1000);
decorate();
})();
