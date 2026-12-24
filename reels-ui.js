/* Xtrendz reels layout and recommendations. Uses the app's own glass style and font, and only real reel data. */
(()=>{
const css=document.createElement('style');
css.textContent=`
#rfx .rl{border-radius:0;margin:0;padding:0;box-shadow:none}
#rfx .rv{bottom:46px}
#rfx .rside{right:8px;bottom:60px;width:56px;gap:10px}
#rfx .ra{order:6}#rfx .ra>div{background:none;border:0;box-shadow:none;color:#fff;filter:drop-shadow(0 1px 3px #000a);cursor:pointer}
#rfx .ra svg{width:32px;height:32px}
#rfx .ra.xr-solid svg{fill:currentColor}
#rfx .ra>div.on{color:#ff3b5c}
#rfx .ra small{display:block;font-size:12px;font-weight:700;color:#fff;text-shadow:0 1px 3px #000}
#rfx .ra:nth-of-type(1){order:1}#rfx .ra:nth-of-type(2){order:2}#rfx .ra:nth-of-type(5){order:3}#rfx .ra:nth-of-type(4){order:4}#rfx .ra:nth-of-type(3){order:5}
#rfx .rinfo{left:0;right:68px;bottom:46px;padding:40px 8px 12px 14px;color:#fff}
#rfx .rinfo .ru .av{display:none}#rfx .rinfo .ru b{font-size:17px}
.xr-av,.xr-disc{flex:none;border-radius:50%;border:2px solid #fff;cursor:pointer}
.xr-av{order:0;width:50px;height:50px}.xr-disc{order:7;width:44px;height:44px;animation:xr-spin 6s linear infinite}
.rl.pz .xr-disc{animation-play-state:paused}
@keyframes xr-spin{to{transform:rotate(360deg)}}
.xr-bar{position:absolute;left:0;right:0;bottom:0;height:46px;z-index:4;display:flex;align-items:center;gap:8px;padding:0 14px;border-radius:0;color:#fff;background-color:#000c;font-weight:700;cursor:pointer}
.xr-bar span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xr-line{position:absolute;left:0;bottom:46px;height:3px;width:0;background:#fff;z-index:4}
.xr-next{display:inline-block;max-width:100%;margin-bottom:8px;padding:6px 12px;border-radius:16px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}`;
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
const picture=r=>/^https:\/\/[^"'()\s\\]+$/.test(r.avatar||'')?'center/cover no-repeat url("'+r.avatar+'")':g(1);
function circle(r,cls){
  const c=el('div',cls);c.style.background=picture(r);
  c.onclick=e=>{e.stopPropagation();if(!r.anon)person(r.by)};
  return c;
}
function decorate(){
  const cards=[...document.querySelectorAll('#rfx .rl[data-i]')];
  if(!cards.length)return;
  const pool=cards.map(c=>RLS[c.dataset.i]);
  cards.forEach(card=>{
    const r=RLS[card.dataset.i],rail=card.querySelector('.rside');
    if(!r||!rail)return;
    if(!rail.querySelector('.xr-av')){
      rail.prepend(circle(r,'xr-av'));rail.appendChild(circle(r,'xr-disc'));
      rail.querySelectorAll('.ra').forEach((a,i)=>{if(i!==2&&i!==5)a.classList.add('xr-solid')});
    }
    if(card.querySelector('.xr-bar'))return;
    const word=term(r),bar=el('div','glass xr-bar'),line=el('i','xr-line'),video=card.querySelector('video');
    bar.append(el('b','','\ud83d\udd0d'),el('span','','Search \u00b7 '+word),el('b','','\u203a'));
    bar.onclick=e=>{e.stopPropagation();learn(r,2);tagSearch(word)};
    card.append(line,bar);
    if(video)video.addEventListener('timeupdate',()=>line.style.width=(video.currentTime/(video.duration||1)*100)+'%');
    const next=related(r,pool),info=card.querySelector('.rinfo');
    if(next&&info){
      const caption=String(next.cap||'').trim().slice(0,40)||'another reel';
      const chip=el('div','glass xr-next','\u25b6 Watch next \u00b7 '+(next.anon?'':'@'+next.u+': ')+caption);
      chip.onclick=e=>{e.stopPropagation();learn(r,1);const target=document.querySelector('#rfx .rl[data-i="'+next.i+'"]')||cards[pool.indexOf(next)];target.scrollIntoView({behavior:'smooth'})};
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
