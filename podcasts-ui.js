/* Podcast screens laid out to the design mockups: discovery, show page, full player, home card. Loaded after podcasts-more.js. */
(()=>{
const CATS=['News & Politics','Technology','Business','Education','Entertainment','Comedy','Sports','Health & Lifestyle','Society & Culture','Religion & Philosophy','Science','True Crime','Music'];
const rest=(p,m,b,pr)=>XDB.rest(p,m||'GET',b,pr||(m?'return=minimal':undefined));
const EP='podcast_episodes?select=*,show:podcast_shows(id,title,category,cover_path,owner_id,status,visibility)';
const live=()=>EP+'&status=in.(published,scheduled)&published_at=lte.'+new Date().toISOString()+'&order=published_at.desc';
const safe=p=>rest(p).catch(e=>{console.warn(e);off=true;return []});let off=false;
const att=s=>esc(String(s==null?'':s)).replace(/'/g,'&#39;').replace(/"/g,'&quot;');
const mins=s=>s?Math.ceil(s/60)+' min':'';

document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.pu h2{margin:0;font-size:24px}.pu h3{margin:22px 0 12px;font-size:17px}.pu hr{border:0;border-top:1px solid #8884;margin:18px 0 0}
.pu-top{display:flex;justify-content:space-between;align-items:center}.pu-top span{cursor:pointer;padding:6px}
.pu-tabs{display:flex;gap:6px;overflow-x:auto;margin:12px 0}.pu-chip{flex:none;border:0;border-radius:99px;padding:7px 13px;background:#8882;color:inherit;font:inherit;font-size:13px;cursor:pointer}
.pu-tabs .pu-chip{background:none}.pu-tabs .pu-chip.on,.pu-chip.on{background:rgba(150,100,230,.22);color:#a47cf0}.pu-green{background:rgba(30,215,96,.15);color:#17a34a}
.pu-art{flex:none;background:#8882 center/cover;display:grid;place-items:center;border-radius:14px;color:#a47cf0}
.pu-hero{width:100%;aspect-ratio:16/9}.pu-row{display:flex;gap:14px;align-items:center;margin-bottom:12px}.pu-row>div:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}
.pu-row small,.pu-mut{color:var(--mut);display:block}.pu-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.pu-grid>div{cursor:pointer;overflow-wrap:anywhere}.pu-grid .pu-art{width:100%;aspect-ratio:1}
.pu-go{flex:none;width:36px;height:36px;border-radius:50%;border:0;background:currentColor;cursor:pointer}.pu-go i{display:grid;place-items:center;filter:invert(1)}
.pu-bar{height:6px;border-radius:9px;background:#8884;margin-top:8px;overflow:hidden}.pu-bar i{display:block;height:100%;background:#a88b32}
.pu-two{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.pu-btn{border:0;border-radius:14px;padding:14px;font:inherit;font-weight:700;background:#8883;color:inherit;cursor:pointer}.pu-btn.w{background:#fff;color:#111;border:1px solid #8884}
#pufull{position:fixed;inset:0;z-index:70;background:#000;color:#fff;overflow:auto;padding:calc(14px + env(safe-area-inset-top,0px)) 20px 24px;text-align:center}
#pufull button{background:none;border:0;color:#fff;font:inherit;cursor:pointer;min-width:44px;min-height:44px}#pufull .pu-art{width:min(100%,420px);aspect-ratio:1;margin:12px auto}
#pufull input{width:100%;accent-color:#a88b32}.pu-line{display:flex;justify-content:space-between;align-items:center}#pufull .pu-play{background:#fff;color:#000;width:76px;height:76px;border-radius:50%;font-weight:700}`}));

const art=(path,cls,style)=>"<div class='pu-art "+(cls||'')+"' style='"+(style||'width:64px;height:64px')+"' data-art='"+att(path||'')+"'>"+ic('mic',26)+'</div>';
setInterval(()=>document.querySelectorAll('.pu-art[data-art]').forEach(async el=>{const p=el.dataset.art;el.removeAttribute('data-art');if(!p)return;
  const u=await XDB.mediaUrl({bucket_id:'podcast-media',object_path:p,visibility:'private'}).catch(()=>'');if(u){el.style.backgroundImage='url("'+u+'")';el.innerHTML=''}}),600);
const go=(id)=>"<button class='pu-go' data-pod='play' data-id='"+id+"' aria-label='Play'><i>"+ic('play',16)+'</i></button>';
const row=(e,extra)=>"<div class='pu-row'>"+art(e.cover_path||e.show.cover_path)+'<div><b>'+esc(e.title)+'</b><small>'+esc(e.show.title)+(e.duration_seconds?' · '+mins(e.duration_seconds):'')+'</small>'+(extra||'')+'</div>'+go(e.id)+'</div>';
const showTile=s=>"<div data-pod='show' data-id='"+s.id+"'>"+art(s.cover_path,'','')+'<b>'+esc(s.title)+"</b><small class='pu-mut'>"+esc(s.category)+'</small></div>';
const empty=t=>"<small class='pu-mut'>"+t+'</small>';
const favs=()=>{try{return JSON.parse(localStorage.getItem('xtPodFavs'))||['Technology','Entertainment','Business','Education']}catch(e){return ['Technology','Entertainment','Business','Education']}};

/* ---- A. discovery ---- */
let tab='For You',cat='',term='',searching=false;
async function discover(){
  const box=$('pud');if(!box)return;off=false;
  const q=term?'&title=ilike.*'+encodeURIComponent(term.replace(/[*(),]/g,' '))+'*':'';
  const [shows,eps,prog,follows]=await Promise.all([
    safe('podcast_shows?select=*&status=eq.published&visibility=eq.public&order=created_at.desc&limit=30'+q+(cat?'&category=eq.'+encodeURIComponent(cat):'')),
    safe(live()+'&limit=30'+q),safe('podcast_listening_progress?select=episode_id,position_seconds&completed=is.false&order=updated_at.desc&limit=3'),
    safe('podcast_show_follows?select=show_id')]);
  const open=eps.filter(e=>e.show&&e.show.status==='published'&&e.show.visibility==='public'&&(!cat||e.show.category===cat));
  const going=prog.length?await safe(EP+'&id=in.('+prog.map(p=>p.episode_id).join(',')+')'):[];
  const stats=open.length?await rest('rpc/podcast_episode_stats','POST',{p_ids:open.map(e=>e.id)},'return=representation').catch(()=>[]):[];
  const plays=e=>Number((stats.find(s=>s.episode_id===e.id)||{}).plays||0);
  const trending=[...open].sort((a,b)=>plays(b)-plays(a)).slice(0,tab==='Trending'?20:3);
  const followed=new Set(follows.map(f=>f.show_id)),top=shows[0];
  let body='';
  if(tab==='Categories')body="<h3>Categories</h3><div style='display:flex;flex-wrap:wrap;gap:8px'>"+CATS.map(c=>"<button class='pu-chip' data-pu='cat' data-id='"+att(c)+"'>"+esc(c)+'</button>').join('')+'</div>';
  else if(tab==='Following')body='<h3>Shows you follow</h3>'+(shows.some(s=>followed.has(s.id))?"<div class='pu-grid'>"+shows.filter(s=>followed.has(s.id)).map(showTile).join('')+'</div>':empty('Follow a show and it appears here.'))+'<h3>New episodes</h3>'+(open.filter(e=>followed.has(e.show.id)).map(e=>row(e)).join('')||empty('Nothing new yet.'));
  else if(tab==='Trending')body='<h3>Trending episodes</h3>'+(trending.map(e=>row(e)).join('')||empty('No episodes yet.'));
  else body="<div class='glass card'>"+art(top&&top.cover_path,'pu-hero','')+"<h2 style='margin-top:14px'>"+esc(top?top.title:'The conversations worth hearing.')+'</h2><p>'+esc(top&&top.description?top.description.slice(0,120):'Discover voices, stories and ideas from across the world.')+"</p><div class='pu-line'><span class='pu-chip pu-green'>Featured show</span>"+(top?"<span data-pod='show' data-id='"+top.id+"'>Explore episodes →</span>":'')+'</div></div>'+
    '<h3>Continue listening</h3>'+(going.filter(e=>e.show).map(e=>{const at=prog.find(p=>p.episode_id===e.id).position_seconds,d=e.duration_seconds||0;return row(e,d?'<small>'+mins(d-at)+" left</small><div class='pu-bar'><i style='width:"+Math.min(100,at/d*100)+"%'></i></div>":'')}).join('')||empty('Episodes you start will wait here.'))+
    '<hr><h3>Recommended for you</h3>'+(shows.length?"<div class='pu-grid'>"+[...shows].sort((a,b)=>favs().includes(b.category)-favs().includes(a.category)).slice(0,3).map(showTile).join('')+'</div>':empty('No shows published yet.'))+
    '<hr><h3>Trending episodes</h3>'+(trending.map(e=>row(e)).join('')||empty('No episodes yet.'))+
    "<hr><div class='pu-line'><h3>Your favourite categories</h3><span data-pu='favs'>Edit</span></div><div class='pu-tabs'>"+favs().map(c=>"<button class='pu-chip' style='background:#8882' data-pu='cat' data-id='"+att(c)+"'>"+esc(c)+'</button>').join('')+'</div>';
  box.innerHTML=(off?empty('Podcast data is not switched on yet, so these sections are empty.'):'')+(cat?"<button class='pu-chip on' data-pu='cat' data-id=''>"+esc(cat)+' ✕</button>':'')+body+"<div style='text-align:center;margin-top:20px'><button class='pu-chip' data-pod='studio'>Podcast Studio</button></div>";
}
S.XtPods=()=>{setTimeout(discover,30);return "<div class='pu'><div class='pu-top'><h2>Podcasts</h2><div><span data-pu='search' aria-label='Search'>"+ic('search',22)+"</span><span data-pu='settings'>Settings</span></div></div>"+
  (searching?"<div class='fld'><input id='puq' placeholder='Search shows and episodes' value='"+att(term)+"' onchange='xtPodSearch(this.value)'></div>":'')+
  "<div class='pu-tabs'>"+['For You','Following','Trending','Categories'].map(t=>"<button class='pu-chip"+(t===tab?' on':'')+"' data-pu='tab' data-id='"+t+"'>"+t+'</button>').join('')+"</div><div id='pud'>"+empty('Loading...')+'</div></div>'};
window.xtPodSearch=v=>{term=v.trim();discover()};

/* ---- B. show page ---- */
S.XtShow=id=>{setTimeout(async()=>{const box=$('pus');if(!box)return;off=false;
  const [[s],eps,f]=await Promise.all([safe('podcast_shows?select=*&id=eq.'+id),safe(live()+'&show_id=eq.'+id+'&limit=100'),safe('podcast_show_follows?select=show_id&show_id=eq.'+id)]);
  if(!s){box.innerHTML=empty('This show is not available.');return}
  const [o={}]=await safe('profiles?select=username,display_name,verified_at&id=eq.'+s.owner_id);
  const list=[...eps].sort((a,b)=>(a.episode_number||999)-(b.episode_number||999));
  box.innerHTML=art(s.cover_path,'pu-hero','')+"<div class='pu-line'><h2 style='margin-top:14px'>"+esc(s.title)+'</h2>'+(o.verified_at?"<span class='pu-chip pu-green'>Verified creator</span>":'')+'</div><small class=\'pu-mut\'>By '+esc(o.display_name||o.username||'Unknown')+' · '+eps.length+' episodes</small><p style=\'white-space:pre-wrap\'>'+esc(s.description)+"</p><span class='pu-chip'>"+esc(s.category)+"</span> <span class='pu-chip'>"+esc(s.language)+"</span><div class='pu-two'><button class='pu-btn' data-pod='follow' data-id='"+s.id+"'>"+(f.length?'Following':'Follow')+'</button>'+(eps[0]?"<button class='pu-btn w' data-pod='play' data-id='"+eps[0].id+"'>Play latest</button>":'')+'</div><hr><h3>Episodes</h3>'+
    (list.map((e,i)=>"<div class='pu-row'><div class='pu-art' style='width:44px;height:44px;color:inherit'><b>"+String(e.episode_number||i+1).padStart(2,'0')+'</b></div><div><b>'+esc(e.title)+'</b><small>'+mins(e.duration_seconds)+'</small></div>'+go(e.id)+"<span data-pu='more' data-id='"+e.id+"' style='cursor:pointer;padding:6px'>⋯</span></div>").join('')||empty('No episodes yet.'));
},30);return "<div class='pu' id='pus'>"+empty('Loading...')+'</div>'};

/* ---- C. full player: drives the mini-player's own controls ---- */
let now=null,queue=[],sleep=0,tick=0;
const ctl=a=>document.querySelector('[data-pod="'+a+'"]:not([data-id]:not([data-id=""]))');
const time=s=>{s=Math.max(0,s|0);return(s/60|0)+':'+String(s%60).padStart(2,'0')};
const close=()=>{const f=$('pufull');if(f)f.remove();clearInterval(tick)};
function full(){
  close();if(!now)return;
  const f=document.createElement('div');f.id='pufull';
  const b=(l,a,label)=>"<button data-pu='"+a+"' aria-label='"+(label||l)+"'>"+l+'</button>';
  f.innerHTML="<div class='pu-line'>"+b('⌄','down','Minimise')+'<small>NOW PLAYING</small>'+b('☰','queue','Queue')+'</div>'+art(now.cover_path||now.show.cover_path,'','')+'<h2>'+esc(now.title)+'</h2><p>'+esc(now.show.title)+"</p><div class='pu-line'><small id='puat'></small><small id='pulen'></small></div><input id='pus2' type='range' min='0' aria-label='Seek'><div class='pu-line'>"+b('⏪ 15','back')+b('⏮','prev','Previous')+"<button class='pu-play' data-pu='toggle'></button>"+b('⏭','next','Next')+b('30 ⏩','fwd')+"</div><div class='pu-line' style='margin-top:14px'>"+b('1x','speed','Speed')+b('☾','sleep','Sleep timer')+b('Share','share')+b('Save','save')+"</div><div id='puqueue'></div><p style='white-space:pre-wrap;text-align:left'>"+esc(now.description)+"</p><button data-pod='show' data-id='"+now.show.id+"'>Show details</button>";
  document.body.appendChild(f);
  f.querySelector('#pus2').oninput=e=>{const r=$('pdr');if(r){r.value=e.target.value;r.dispatchEvent(new Event('input'))}};
  const paint=()=>{const r=$('pdr'),t=ctl('toggle');if(!r||!t)return close();const s=$('pus2');s.max=r.max;s.value=r.value;$('puat').textContent=time(r.value);$('pulen').textContent=time(r.max);
    f.querySelector('.pu-play').textContent=t.textContent;f.querySelector('[data-pu=speed]').textContent=ctl('speed').textContent+' speed'};
  paint();tick=setInterval(paint,500);
}
async function remember(id){
  const [e]=await rest(EP+'&id=eq.'+id);if(!e)return;now=e;
  queue=await rest(live()+'&show_id=eq.'+e.show.id+'&limit=100').then(a=>a.sort((x,y)=>(x.episode_number||999)-(y.episode_number||999)));
  if($('pufull'))full();
}
const playId=id=>{const b=document.createElement('button');b.dataset.pod='play';b.dataset.id=id;b.hidden=true;document.body.appendChild(b);b.click();setTimeout(()=>b.remove(),5000)};
const step=n=>{const e=queue[queue.findIndex(x=>x.id===now.id)+n];if(e)playId(e.id);else toast('No more episodes')};
const press=a=>{const b=ctl(a);if(b)b.click()};
const ACT={
  tab:id=>{tab=id;openS('XtPods',1)},cat:id=>{cat=id;tab='For You';openS('XtPods',1)},
  search:()=>{searching=!searching;if(!searching)term='';openS('XtPods',1)},settings:()=>openS('XtPodLibrary'),
  favs:()=>{const v=prompt('Favourite categories, separated by commas',favs().join(', '));if(v===null)return;const list=CATS.filter(c=>v.toLowerCase().split(',').map(x=>x.trim()).includes(c.toLowerCase()));try{localStorage.setItem('xtPodFavs',JSON.stringify(list))}catch(e){}discover()},
  more:async id=>{if(!confirm('Save this episode?'))return;await rest('podcast_episode_saves?on_conflict=episode_id,user_id','POST',{episode_id:id,user_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal');toast('Episode saved')},
  down:close,toggle:()=>press('toggle'),back:()=>press('back'),fwd:()=>press('fwd'),speed:()=>press('speed'),save:()=>press('save'),share:()=>press('share'),
  prev:()=>step(-1),next:()=>step(1),
  queue:()=>{const q=$('puqueue');q.innerHTML=q.innerHTML?'':queue.map(e=>"<button style='display:block;width:100%;text-align:left' data-pod='play' data-id='"+e.id+"'>"+esc(e.title)+'</button>').join('');q.scrollIntoView()},
  sleep:()=>{const m=+prompt('Stop playing after how many minutes? Enter 0 to turn off.','15');clearTimeout(sleep);if(m>0){sleep=setTimeout(()=>{const t=ctl('toggle');if(t&&t.textContent==='Pause')t.click()},m*60000);toast('Sleep timer set')}}
};
document.addEventListener('click',async ev=>{
  const t=ev.target.closest&&ev.target.closest('[data-pu],[data-pod]');if(!t)return;
  if(t.dataset.pod==='play')return void remember(t.dataset.id).catch(e=>console.warn(e));
  if(t.dataset.pod==='expand'){ev.stopPropagation();return full()}
  if(t.dataset.pod==='close'||t.dataset.pod==='show')return close();
  if(t.dataset.pu){try{await ACT[t.dataset.pu](t.dataset.id)}catch(e){toast(e.message||'Something went wrong')}}
},true);

/* ---- D. home card ---- */
setInterval(()=>document.querySelectorAll('.xt-podfeed:not([data-ui])').forEach(async d=>{
  d.dataset.ui=1;const [e]=await safe(EP+'&id=eq.'+d.dataset.ep);if(!e)return;
  d.innerHTML="<div class='glass card pu'><div class='pu-line'><b>Recommended podcast</b><span class='pu-chip on'>For you</span></div><div class='pu-row' style='margin-top:12px' data-pod='show' data-id='"+e.show.id+"'>"+art(e.show.cover_path,'','width:48px;height:48px')+'<div><b>'+esc(e.show.title)+"</b><small>Podcast</small></div></div><h3 style='margin-top:0'>"+esc(e.title)+'</h3>'+art(e.cover_path||e.show.cover_path,'pu-hero','')+"<div class='pu-line' style='margin-top:10px'><small class='pu-mut'>"+[mins(e.duration_seconds),esc(e.show.category)].filter(Boolean).join(' · ')+'</small>'+(e.episode_number?"<span class='pu-chip'>Episode "+e.episode_number+'</span>':'')+"</div><div class='pu-line' style='margin-top:10px'><span><span data-pu='more' data-id='"+e.id+"'>Save</span> &nbsp; <span data-px='report' data-id='"+e.id+"'>Report</span></span><button class='pu-btn w' data-pod='play' data-id='"+e.id+"'>Listen</button></div></div>";
}),1000);
})();
