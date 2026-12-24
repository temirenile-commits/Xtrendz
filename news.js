/* Xtrendz News: verified channels (text, video and live news), live-stream ads and the admin review screen.
   The database enforces who may publish; this file only shows it. */
(()=>{
const CATS=[['world','World','worldnews'],['local','Local','localnews'],['politics','Politics','politicsnews'],['business','Business','businessnews'],['sport','Sport','sportnews'],['tech','Tech','technews'],['entertainment','Entertainment','entertainmentnews'],['health','Health','healthnews']];
const cat=s=>CATS.find(c=>c[0]===s)||CATS[0];
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const why=window.xtWhy=e=>/could not find|does not exist|schema cache|bucket not found/i.test(e.message||'')?'This section is not switched on yet.':(e.message||'Something went wrong');
const card=window.xtCard=h=>"<div class='glass card'>"+h+"</div>";
const later=window.xtLater=(id,f)=>setTimeout(()=>{const b=$(id);if(!b)return;if(!XDB.live()){b.innerHTML=card('Sign in to use this section.');return}Promise.resolve(f(b)).catch(e=>{b.innerHTML=card(esc(why(e)))})},30);
const inl=ids=>'in.('+[...new Set(ids)].join(',')+')';
const tick="<span class='vb' title='Verified channel'>"+ic('check',10)+"</span>";
UI.news='<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 5h13v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/>';
SEC.splice(SEC.findIndex(x=>x.id==='reels')+1,0,{id:'news',l:'News',i:'news',t:[['XtNews','News'],['XtNewsLive','Live news'],['XtNewsStudio','My channel']]});
const admin=SEC.find(x=>x.id==='admin');if(admin)admin.t.push(['XtReview','News and movies']);
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xn-item{display:flex;gap:12px;cursor:pointer;align-items:center}.xn-item>div{min-width:0;flex:1}.xn-item b,.xn-item small{display:block;overflow-wrap:anywhere}.xn-item small{color:var(--mut)}
.xn-th{flex:none;width:76px;height:76px;border-radius:14px;object-fit:cover;background:#8883;display:grid;place-items:center}
.xn-strip{display:flex;gap:10px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px}.xn-strip>div{flex:0 0 190px;cursor:pointer;margin:0}
.xn-head{display:flex;justify-content:space-between;align-items:center;margin:4px 0 6px}.xn-head span{cursor:pointer;font-size:12px}
.xn-badge{display:inline-flex;gap:5px;align-items:center;margin-bottom:8px;padding:5px 10px;border-radius:12px;background:rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.22);font-size:12px;font-weight:600;cursor:pointer}
.lvr.xt-newslive .lvrx,.lvr.xt-newslive .lvin,.lvr.xt-newslive .lvcl,.lvr.xt-newslive .gft,.lvr.xt-newslive #lvfl,.lvr.xt-newslive .lvinf .fol,.lvr.xt-newslive .lvbot>small{display:none!important}
.xt-live-ad{position:absolute;left:10px;right:10px;z-index:9;overflow:hidden}`}));

/* ---- page structure shared by News and Movies: tagline, big section buttons, filters ---- */
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.mstrip:has(span[onclick*='"XtNews']),.mstrip:has(span[onclick*='"XtMovie']){display:none}
.xp{--xg:#1ed760}.xp-tag{margin:0 0 12px;color:var(--mut)}.xp h3{margin:18px 0 10px;font-size:17px}
.xp-tiles{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:10px}
.xp-tile{font:inherit;font-weight:600;color:inherit;background:#8882;border:0;border-radius:16px;min-width:0;padding:16px 4px;display:flex;flex-direction:column;align-items:center;gap:12px;cursor:pointer}
.xp-tile.on{background:var(--xg);color:#06210f}
.xp-filters{display:flex;flex-wrap:wrap;gap:8px}.xp-filters .sc{margin:0}.xp-filters .sc.on{background:rgba(30,215,96,.18);color:#0f9d45;border-color:transparent}
.xp hr{border:0;border-top:1px solid #8886;margin:18px 0}
.xp-feat{cursor:pointer;border:1.5px solid var(--xg);background:rgba(30,215,96,.09)}.xp-feat img{width:100%;max-height:220px;object-fit:cover;border-radius:14px;margin-top:10px}
.xp-feat h2{margin:12px 0 6px;font-size:19px;overflow-wrap:anywhere}.xp-feat p{margin:0 0 12px;overflow-wrap:anywhere}
.xp-pill{display:inline-block;padding:5px 12px;border-radius:99px;background:rgba(30,215,96,.18);color:#0f9d45;font-size:12px;font-weight:700}
.xp-foot{display:flex;justify-content:space-between;align-items:center;gap:10px}.xp-foot small{color:var(--mut);text-align:right}
.xp-head{display:flex;justify-content:space-between;align-items:center}.xp-head span{color:#0f9d45;cursor:pointer;font-size:13px}
.xp-empty{text-align:center;padding:14px 10px}.xp-empty i{display:grid;place-items:center;width:104px;height:104px;margin:0 auto 14px;border-radius:22px;background:#8882;color:var(--xg)}
.xp-empty p{color:var(--mut)}.xp-cta{font:inherit;font-weight:700;background:var(--xg);color:#06210f;border:0;border-radius:99px;padding:14px 30px;cursor:pointer}`}));
const tiles=window.xtTiles=(list,on)=>"<div class='xp-tiles'>"+list.map(([k,l,i])=>"<button class='xp-tile"+(k===on?' on':'')+"' data-go='"+k+"'>"+ic(i,22)+"<span>"+l+"</span></button>").join('')+"</div>";
const page=(on,body)=>"<div class='xp'><p class='xp-tag'>Stay informed. Stay ahead.</p>"+tiles([['XtNews','News','news'],['XtNewsLive','Live News','live'],['XtNewsStudio','My Channel','user']],on)+body+"</div>";

/* ---- data ---- */
async function items(q){
  const rows=await XDB.rest('news_items?select=id,channel_id,category,kind,headline,post_id,rtc_session_id,created_at&order=created_at.desc&'+q);
  if(!rows.length)return [];
  const posts=rows.map(r=>r.post_id).filter(Boolean),lives=rows.map(r=>r.rtc_session_id).filter(Boolean);
  const [ch,ps,ss]=await Promise.all([
    XDB.rest('news_channels?select=id,name,handle,status&id='+inl(rows.map(r=>r.channel_id))),
    posts.length?XDB.rest('feed_posts?select=id,body,media&id='+inl(posts)):[],
    lives.length?XDB.rest('rtc_sessions?select=id,status&id='+inl(lives)):[]]);
  return rows.map(r=>({...r,channel:ch.find(c=>c.id===r.channel_id)||{},post:ps.find(p=>p.id===r.post_id),on:(ss.find(s=>s.id===r.rtc_session_id)||{}).status==='active'}))
    .filter(r=>r.channel.status==='verified'&&(r.kind!=='live'||r.on));
}
async function thumb(r){
  const m=r.post&&(r.post.media||[])[0];
  if(!m||/^video\//.test(m.mime_type||''))return '';
  try{return await XDB.mediaUrl({bucket_id:m.bucket_id,object_path:m.object_path,visibility:'private'})}catch(e){return ''}
}
const ago=t=>{const m=Math.max(1,Math.round((Date.now()-new Date(t))/60000));return m<60?m+'m':m<1440?Math.round(m/60)+'h':Math.round(m/1440)+'d'};
const label=r=>esc(r.channel.name)+' '+tick+' · '+esc(cat(r.category)[1])+' · '+ago(r.created_at);
const attrs=r=>"data-news='"+esc(r.kind)+"' data-id='"+esc(r.kind==='live'?r.rtc_session_id:r.post_id)+"'";
async function open(kind,id){
  items((kind==='live'?'rtc_session_id':'post_id')+'=eq.'+encodeURIComponent(id)).then(([r])=>{if(r&&window.xtLearn)xtLearn('news',r.category,kind==='article'?1:2,r.id)}).catch(()=>{});
  if(kind==='live')return openS('LiveViewer',0,id);
  if(kind==='video')return openPostReel(id);
  if(!P(id))await XDB.loadFeed();
  openS('Comments',0,id);
}
const row=(r,src,extra)=>"<div class='glass card xn-item' "+attrs(r)+">"+(src?"<img class='xn-th' alt='' src='"+esc(src)+"'>":"<div class='xn-th'>"+ic(r.kind==='article'?'news':'play',26)+"</div>")+
  "<div><b>"+(r.kind==='live'?'🔴 LIVE · ':'')+esc(r.headline)+"</b><small>"+label(r)+(extra?' · '+extra:'')+"</small></div></div>";
async function list(box,q,none){
  const rows=await items(q),pics=await Promise.all(rows.map(thumb));
  box.innerHTML=rows.map((r,i)=>row(r,pics[i])).join('')||card(none);
}
let pick='',all=false;
const snippet=r=>{const t=String(r.post&&r.post.body||'').replace(r.headline,'').replace(/#\w+/g,'').trim();return t.length>110?t.slice(0,107)+'...':t};
async function front(box){
  const rows=await items('limit=40'+(pick?'&category=eq.'+pick:''));
  if(!rows.length){box.innerHTML=card('No news here yet. News comes from channels verified by Xtrend admins.');return}
  const ids=rows.map(r=>r.post_id).filter(Boolean);
  const seen=ids.length?await rpc('post_view_counts',{p_ids:ids}).catch(()=>[]):[];
  const views=Object.fromEntries((seen||[]).map(v=>[v.post_id,Number(v.views)]));
  const top=rows.find(r=>r.kind==='live')||rows[0];
  const rest=rows.filter(r=>r!==top).sort((x,y)=>(views[y.post_id]||0)-(views[x.post_id]||0));
  const shown=all?rest:rest.slice(0,4);
  const [cover,...pics]=await Promise.all([top,...shown].map(thumb));
  const fresh=top.kind==='live'||Date.now()-new Date(top.created_at)<7200000;
  box.innerHTML="<div class='glass card xp-feat' "+attrs(top)+"><span class='xp-pill'>"+(top.kind==='live'?'LIVE NOW':fresh?'BREAKING':'FEATURED')+"</span>"+
    (cover?"<img alt='' src='"+esc(cover)+"'>":'')+"<h2>"+esc(top.headline)+"</h2><p>"+esc(snippet(top))+"</p><div class='xp-foot'><span class='xp-pill'>"+(top.kind==='article'?'Read story':'Watch')+"</span><small>"+esc(top.channel.name)+' '+tick+' · '+ago(top.created_at)+"</small></div></div>"+
    (shown.length?"<div class='xp-head'><h3>Trending news</h3>"+(rest.length>4?"<span data-all='1'>"+(all?'Show less':'See all →')+"</span>":'')+"</div>"+
      shown.map((r,i)=>row(r,pics[i],r.post_id?fnum(views[r.post_id]||0)+' views':'')).join(''):'');
}
const filters=()=>"<div class='xp-filters'>"+[['','All'],...CATS].map(([k,l])=>"<span class='sc"+(k===pick?' on':'')+"' data-cat='"+k+"'>"+l+"</span>").join('')+"</div>";
S.XtNews=()=>{later('xnl',front);const t=pick?cat(pick)[2]:'news';
  return page('XtNews',"<h3>News categories</h3>"+filters()+"<hr><small class='tag' data-tag='#"+t+"'>#"+t+"</small><div id='xnl'>"+card('Loading...')+"</div>")};
S.XtNewsLive=()=>{later('xnv',b=>list(b,'kind=eq.live&limit=50','No channel is live right now.'));return page('XtNewsLive',"<hr><div id='xnv'>"+card('Loading...')+"</div>")};

/* ---- my channel ---- */
async function studio(box){
  const [c]=await XDB.rest('news_channels?select=id,name,handle,about,status&owner_id=eq.'+AUTH.uid());
  if(!c){
    box.innerHTML=card("<b>Apply for a news channel</b><div class='fld'><label>Channel name</label><input id='xnn' maxlength='60'></div><div class='fld'><label>Handle (letters, numbers, _)</label><input id='xnh' maxlength='30'></div><div class='fld'><label>What do you cover, and how can we check who you are?</label><textarea id='xna' rows='3' maxlength='500'></textarea></div><button class='btn' style='width:100%;padding:12px' data-do='apply'>Send for verification</button>");
    return;
  }
  if(c.status!=='verified'){
    box.innerHTML=card('<b>'+esc(c.name)+'</b><p>'+({pending:'Waiting for an Xtrend admin to verify this channel.',rejected:'This channel was not verified.',suspended:'This channel is suspended.'}[c.status])+'</p>');
    return;
  }
  box.innerHTML=card('<b>'+esc(c.name)+' '+tick+'</b><small> @'+esc(c.handle)+'</small>')+
    card("<div class='fld'><label>Headline</label><input id='xnt' maxlength='160'></div><div class='fld'><label>Category</label><select id='xnc'>"+CATS.map(x=>"<option value='"+x[0]+"'>"+x[1]+" (#"+x[2]+")</option>").join('')+"</select></div><div class='fld'><label>Story</label><textarea id='xnb' rows='5' maxlength='4000'></textarea></div><div class='fld'><label>Photo or video (a video also plays in Reels)</label><input id='xnf' type='file' accept='image/*,video/*'></div><button class='btn' style='width:100%;padding:12px' data-do='publish' data-channel='"+esc(c.id)+"'>Publish news</button><button class='fol' style='width:100%;margin-top:10px' data-do='golive' data-channel='"+esc(c.id)+"'>Go live with this headline</button><small style='display:block;margin-top:8px;color:var(--mut)'>Live news is watch only: no comments or reactions.</small>");
}
S.XtNewsStudio=()=>{later('xns',studio);return page('XtNewsStudio',"<hr><div id='xns'>"+card('Loading...')+"</div>")};
const val=id=>($(id)&&$(id).value||'').trim();
async function publish(channel){
  const headline=val('xnt'),body=val('xnb'),category=val('xnc'),file=$('xnf').files[0];
  if(headline.length<3)throw new Error('Write a headline');
  if(file&&!/^(image|video)\//.test(file.type))throw new Error('Choose a photo or video');
  const video=!!file&&file.type.startsWith('video/');
  const text=[headline,body,'#news #'+cat(category)[2]].filter(Boolean).join('\n\n');
  const [post]=await XDB.createPost(text,'public',{status:'processing',is_reel:video});
  try{
    if(file){const m=await XDB.uploadFile('post-media',file,'post',post.id,'private');await XDB.attachPostMedia(post.id,m.id,0)}
    await XDB.updatePost(post.id,{status:'published'});
    await XDB.rest('news_items','POST',{channel_id:channel,category,kind:video?'video':'article',headline,post_id:post.id},'return=minimal');
  }catch(e){await XDB.rest('posts?id=eq.'+post.id,'DELETE').catch(()=>{});throw e}
  await XDB.loadFeed().catch(()=>{});
  toast('News published');pick='';openS('XtNews');
}
let pending=null;
const open0=window.openS;
window.openS=(k,np,i)=>{if(k!=='StartLive')pending=null;return open0(k,np,i)};
const prepare=window.agoraPrepare;
if(prepare)window.agoraPrepare=async type=>{
  const s=await prepare(type);
  if(pending&&type==='live'){
    try{await XDB.rest('news_items','POST',{...pending,kind:'live',rtc_session_id:s.id},'return=minimal')}
    catch(e){await agoraStop();throw e}
    liveNews.set(s.id,{headline:pending.headline});pending=null;
  }
  return s;
};

/* ---- live news in the Live screens and player ---- */
const liveNews=new Map();
async function loadLive(){
  if(!XDB.live())return;
  try{(await items('kind=eq.live&limit=50')).forEach(r=>liveNews.set(r.rtc_session_id,{headline:r.headline,name:r.channel.name}))}catch(e){}
}
const ld=window.ldLoad;
window.ldLoad=async()=>{await ld();await loadLive();LIVES.forEach(l=>{const n=liveNews.get(l.id);if(n&&n.name){l.by=n.name;l.t=n.headline;l.c='News';l.vf=1}});ldR()};
const viewer=S.LiveViewer;
S.LiveViewer=i=>{loadLive().then(()=>{if(CUR==='LiveViewer')viewer(i)});return ''};
const sessionId=()=>LV.host?AGORA_SESSION&&AGORA_SESSION.id:LV.l&&LV.l.id;
const isNews=()=>liveNews.has(sessionId());
['lvSend','lvRx'].forEach(f=>{const old=window[f];window[f]=(...a)=>{if(!isNews())return old(...a)}});

/* ---- ads in busy live streams: same card as Reels, at the top, viewers only ---- */
let adFor=null,eligible=false,checkedAt=0,ad=null;
function decorate(){
  const e=$('lvr');if(!e)return;
  e.classList.toggle('xt-newslive',isNews());
  const old=e.querySelector('.xt-live-ad');
  if(!eligible||LV.host||adFor!==sessionId()||!window.xtAd){if(old)old.remove();return}
  if(old)return;
  if(!ad){
    ad=document.createElement('div');ad.className='xt-live-ad';
    const box=document.createElement('div');box.className='xt-ad';ad.appendChild(box);
    const fill=()=>{xtAd.fill(box,xtAd.offer());const go=box.onclick;box.onclick=ev=>{lvStop();fsHide();go(ev)}};
    fill();box.addEventListener('animationiteration',fill);
  }
  const top=e.querySelector('.lvtop');ad.style.top=((top&&top.offsetHeight)||96)+8+'px';
  e.appendChild(ad);
}
const stopLive=window.lvStop;
window.lvStop=keep=>{adFor=null;eligible=false;ad=null;stopLive(keep)};
const render=window.lvR;
window.lvR=()=>{render();decorate()};
async function checkAds(){
  if(!LV.on)return;
  if(!XDB.live()||LV.host||CUR!=='LiveViewer')return;
  const id=sessionId();if(!id||(id===adFor&&Date.now()-checkedAt<30000))return;
  if(id!==adFor){adFor=id;eligible=false;ad=null}
  checkedAt=Date.now();
  try{eligible=await rpc('live_ad_eligible',{p_session_id:id})===true}catch(e){eligible=false}
  decorate();
}
setInterval(checkAds,3000);

/* ---- Reels News tab and badge ---- */
let reelNews=new Map(),reelAt=0;
async function loadReelNews(force){
  if(!XDB.live()||(!force&&Date.now()-reelAt<60000))return;
  reelAt=Date.now();
  try{const rows=await items('kind=eq.video&limit=100');reelNews=new Map(rows.map(r=>[r.post_id,r]));if(RT2==='News')rl();else badge()}catch(e){}
}
const reels=V.reels;
V.reels=()=>{setTimeout(()=>loadReelNews(true));return reels().replace(/(>Trending<\/span>)/,"$1<span class='sc"+(RT2==='News'?' on':'')+"' onclick='RT2=\"News\";openS(\"ReelsFeed\",1)'>News</span>")};
const reelList=window.rlist;
window.rlist=()=>{const a=reelList();return RT2==='News'?a.filter(r=>reelNews.has(r.pid)):a};
function badge(){
  document.querySelectorAll('#rfx .rl[data-i]').forEach(c=>{
    const r=RLS[c.dataset.i],n=r&&reelNews.get(r.pid),info=c.querySelector('.rinfo');
    if(!n||!info||info.querySelector('.xn-badge'))return;
    const d=document.createElement('div');d.className='xn-badge';d.dataset.go='XtNews';d.innerHTML='News · '+esc(n.channel.name)+' '+tick;info.prepend(d);
  });
}
/* a news Reel left on screen for a few seconds counts as watched */
let watching='',since=0;
setInterval(()=>{
  const c=CUR==='ReelsFeed'&&document.querySelector('#rfx .rl.cur[data-i]'),r=c&&RLS[c.dataset.i],n=r&&reelNews.get(r.pid);
  if(!n){watching='';return}
  if(watching!==n.id){watching=n.id;since=Date.now()}else if(Date.now()-since>4000&&window.xtLearn)xtLearn('news',n.category,2,n.id);
},1000);
new MutationObserver(badge).observe(document.body,{childList:true,subtree:true});

/* ---- admin review ---- */
async function review(box){
  if(ROLE!=='admin'){box.innerHTML=card('Admins only.');return}
  const [ch,mv]=await Promise.all([XDB.rest('news_channels?select=id,name,handle,about,status,owner_id&status=in.(pending,verified,suspended)&order=status.asc,created_at.asc&limit=100'),
    XDB.rest('movies?select=id,title,synopsis,status&status=in.(pending,approved)&order=status.desc,created_at.asc&limit=100')]);
  const owners=ch.length?await XDB.rest('profiles?select=id,username&id='+inl(ch.map(c=>c.owner_id))):[];
  const b=(l,kind,id,s)=>"<button class='fol' style='margin:6px 6px 0 0' data-do='review' data-kind='"+kind+"' data-id='"+esc(id)+"' data-status='"+s+"'>"+l+"</button>";
  box.innerHTML='<b>News channels</b>'+(ch.map(c=>card('<b>'+esc(c.name)+'</b> <small>@'+esc(c.handle)+' · owner @'+esc((owners.find(o=>o.id===c.owner_id)||{}).username||'?')+' · '+esc(c.status)+'</small><p>'+esc(c.about)+'</p>'+
      (c.status==='verified'?b('Suspend','news_channel',c.id,'suspended'):b('Verify','news_channel',c.id,'verified')+(c.status==='pending'?b('Reject','news_channel',c.id,'rejected'):'')))).join('')||card('No channel applications.'))+
    '<b>Movies</b>'+(mv.map(m=>card('<b>'+esc(m.title)+'</b> <small>'+esc(m.status)+'</small><p>'+esc(m.synopsis)+"</p><button class='fol' style='margin:6px 6px 0 0' data-do='watch' data-id='"+esc(m.id)+"'>Watch</button>"+
      (m.status==='pending'?b('Approve','movie',m.id,'approved')+b('Reject','movie',m.id,'rejected'):b('Take down','movie',m.id,'removed')))).join('')||card('No movies to review.'));
}
S.XtReview=()=>{later('xnr',review);return "<div id='xnr'>"+card('Loading...')+"</div>"};

const ACT={
  apply:async()=>{const name=val('xnn'),handle=val('xnh').toLowerCase().replace(/^@/,'');
    if(name.length<3||!/^[a-z0-9_]{3,30}$/.test(handle))throw new Error('Add a name and a handle of 3 to 30 letters, numbers or _');
    await XDB.rest('news_channels','POST',{owner_id:AUTH.uid(),name,handle,about:val('xna')},'return=minimal');toast('Application sent');openS('XtNewsStudio',1)},
  publish:el=>publish(el.dataset.channel),
  golive:el=>{const headline=val('xnt'),category=val('xnc');if(headline.length<3)throw new Error('Write a headline first');openS('StartLive');pending={channel_id:el.dataset.channel,category,headline}},
  review:async el=>{await rpc('review_'+el.dataset.kind,{p_id:el.dataset.id,p_status:el.dataset.status});toast('Saved');openS('XtReview',1)},
  watch:el=>openS('WatchMovie',0,el.dataset.id)
};
document.addEventListener('click',async ev=>{
  const el=ev.target.closest&&ev.target.closest('[data-all],[data-news],[data-cat],[data-tag],[data-go],[data-do]');
  if(!el||!ACT[el.dataset.do]&&el.dataset.do)return;
  try{
    if(el.dataset.all){all=!all;openS('XtNews',1)}
    else if(el.dataset.news)await open(el.dataset.news,el.dataset.id);
    else if('cat' in el.dataset){pick=el.dataset.cat;openS('XtNews',1)}
    else if(el.dataset.tag)tagSearch(el.dataset.tag);
    else if(el.dataset.go)openS(el.dataset.go);
    else{el.disabled=true;try{await ACT[el.dataset.do](el)}finally{el.disabled=false}}
  }catch(e){toast(why(e))}
});
window.xtNews={CATS,items,thumb,row};
buildNav();setAct(secOf(CUR));badges();
})();
