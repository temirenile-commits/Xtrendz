/* Xtrendz Movies home: search, swipe tabs, featured ads, poster rows, rankings, categories and a trending grid. */
(()=>{
const REGIONS=['Nollywood','Hollywood','Bollywood','Western','K-Drama','C-Drama','Anime','SA Drama','Black Drama','Turkish'];
const OLD=['Drama','Comedy','Action','Romance','Thriller','Documentary','Animation','Other'];
const MORE=['Horror','Sci-Fi','Adventure','Crime','Fantasy','Family','Christmas'];
const GENRES=[...OLD.slice(0,-1),...MORE,'Other'];
const TILE=['#1f4e79','#5b2a6e','#8a3b12','#1d6b4f','#7a1f3d','#3d4a8a'];
let all=[],soon=[],series='',views={},pics={},tab='',rank='',words='',regions=false,watching=null;

function start(){
  /* S is declared with const by the app, so it is not a property of window */
  if(typeof S==='undefined'||!S.XtMovies||!window.xtTiles){setTimeout(start,300);return}
  const css=document.createElement('style');
  css.textContent=`.xp .xp-filters{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.xp .xp-filters .sc{flex:none}
.xmh-ep{display:flex;gap:10px;align-items:center;padding:12px;margin-bottom:8px;border-radius:12px;background:#8882;cursor:pointer}
.xmh h3{margin:0;font-size:17px}
.xmh-search{display:block;width:100%;box-sizing:border-box;font:inherit;color:inherit;background:#8882;border:1px solid #8886;border-radius:14px;padding:12px 16px;margin:12px 0}
.xmh-row{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;padding-bottom:4px}.xmh-row::-webkit-scrollbar{display:none}
.xmh-tabs{gap:20px;margin-bottom:14px}.xmh-tabs span{flex:none;cursor:pointer;color:var(--mut);white-space:nowrap;padding:4px 0}
.xmh-tabs span.on{color:inherit;font-weight:800;font-size:18px;border-bottom:3px solid #1ed760}
.xmh-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:22px 0 10px}.xmh-head span{cursor:pointer;color:var(--mut);white-space:nowrap}
.xmh-pills{gap:6px;margin-bottom:10px}.xmh-pills span{flex:none;padding:8px 16px;border-radius:99px;cursor:pointer;color:var(--mut);white-space:nowrap}.xmh-pills span.on{background:#8883;color:inherit;font-weight:700}
.xmh-card{position:relative;cursor:pointer;min-width:0;background:#8881;border-radius:12px;overflow:hidden}
.xmh-row>.xmh-card{flex:0 0 31%;max-width:160px}
.xmh-card .xm-poster{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:0;display:grid;place-items:center;background:#8883}
.xmh-card b{display:block;padding:8px;font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xmh-card i{position:absolute;right:6px;bottom:24px;font-size:52px;font-weight:900;line-height:1;color:#fff9;text-shadow:0 2px 8px #000;pointer-events:none}
.xmh-card em{position:absolute;left:0;top:0;padding:3px 8px;font-size:11px;font-style:normal;background:#000a;color:#fff;border-radius:0 0 10px 0}
.xmh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.xmh-cats>span{flex:none;min-width:110px;padding:24px 16px;border-radius:12px;color:#fff;font-weight:700;cursor:pointer}
.xmh-ad{margin-top:20px;border-radius:16px;overflow:hidden;background:#8882;cursor:pointer}.xmh-ad>i{display:block;height:170px}
.xmh-ad>div{display:flex;align-items:center;gap:10px;padding:12px}.xmh-ad p{flex:1;min-width:0;margin:0}.xmh-ad small{display:block;color:var(--mut)}
.xmh-ad button{flex:none;font:inherit;font-weight:800;border:0;border-radius:10px;padding:12px 26px;background:#1ed760;color:#06210f;cursor:pointer}`;
  document.head.appendChild(css);

  const day=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'});
  const attr=v=>esc(v).replace(/"/g,'&quot;');
  const link=m=>m.status==='scheduled'?"data-soon=\""+attr(m.release_at)+"\"":m.series_title?"data-series=\""+attr(m.series_title)+"\"":"data-movie='"+esc(m.id)+"'";
  const card=(m,n)=>"<div class='xmh-card' "+link(m)+">"+(pics[m.id]?"<img class='xm-poster' alt='' src='"+esc(pics[m.id])+"'>":"<div class='xm-poster'>"+ic('play',30)+"</div>")+
    (n?'<i>'+n+'</i>':'')+(m.status==='scheduled'?'<em>'+esc(day(m.release_at))+'</em>':m.series_title?'<em>Series</em>':m.region?'<em>'+esc(m.region)+'</em>':'')+'<b>'+esc(m.series_title||m.title)+'</b></div>';
  const once=list=>list.filter((m,i,a)=>!m.series_title||a.findIndex(x=>x.series_title===m.series_title)===i);
  function episodes(){
    const list=all.filter(m=>m.series_title===series).sort((a,b)=>(a.season||1)-(b.season||1)||(a.episode||1)-(b.episode||1));
    return "<div class='xmh-head'><h3>"+esc(series)+"</h3><span data-back='1'>\u2039 Back</span></div>"+list.map(m=>"<div class='xmh-ep' data-movie='"+esc(m.id)+"'>"+ic('play',22)+"<div><b>S"+(m.season||1)+" \u00b7 E"+(m.episode||1)+"</b><br><small>"+esc(m.title)+"</small></div></div>").join('');
  }
  const head=(title,to)=>"<div class='xmh-head'><h3>"+esc(title)+'</h3>'+(to?"<span data-mtab='"+esc(to)+"'>All \u203a</span>":'')+'</div>';
  const row=(title,list,to)=>list.length?head(title,to)+"<div class='xmh-row'>"+once(list).slice(0,12).map(m=>card(m)).join('')+'</div>':'';
  const of=key=>all.filter(m=>m.region===key||m.genre===key);
  const popular=list=>[...list].sort((a,b)=>(views[b.id]||0)-(views[a.id]||0));
  const ad="<div class='xmh-ad' data-slot='1'></div>";
  const taste=()=>{try{return JSON.parse(localStorage.getItem('xt-watched'))||{}}catch(e){return {}}};

  function body(){
    if(series&&!words)return episodes();
    if(words){const q=words.toLowerCase(),found=all.filter(m=>(m.title+' '+m.genre+' '+m.region).toLowerCase().includes(q));
      return found.length?"<div class='xmh-grid'>"+once(found).map(m=>card(m)).join('')+'</div>':xtCard('No movie matches that search.')}
    if(tab==='Coming Soon')return head(tab)+(soon.length?"<div class='xmh-grid'>"+soon.map(m=>card(m)).join('')+'</div>':xtCard('Nothing is scheduled yet.'));
    if(tab){const list=once(tab==='Series'?all.filter(m=>m.series_title):of(tab));return ad+head(tab)+(list.length?"<div class='xmh-grid'>"+list.map(m=>card(m)).join('')+'</div>':xtCard('No '+esc(tab)+' movies yet. Upload the first one.'))}
    if(!all.length&&!soon.length)return ad+xtCard('No movies here yet.');
    const top=once(popular(rank?of(rank):all)).slice(0,10),last=taste();
    const pills=['',...[...REGIONS,...GENRES].filter(k=>of(k).length)];
    const tiles=(regions?REGIONS:GENRES).map((k,i)=>"<span data-mtab='"+k+"' style='background:linear-gradient(135deg,"+TILE[i%TILE.length]+",#222)'>"+k+'</span>').join('');
    return ad+head('Movie Rankings')+"<div class='xmh-row xmh-pills'>"+pills.map(k=>"<span data-rank='"+k+"' class='"+(k===rank?'on':'')+"'>"+(k||'Popular')+'</span>').join('')+'</div>'+
      "<div class='xmh-row'>"+top.map((m,i)=>card(m,i+1)).join('')+'</div>'+
      row('Gems for you',all.filter(m=>m.genre===last.genre||m.region===last.region).concat(all).filter((m,i,a)=>a.indexOf(m)===i&&m.id!==last.id))+
      row('Nollywood Movies',of('Nollywood'),'Nollywood')+row('Coming Soon',soon,'Coming Soon')+row('Series',all.filter(m=>m.series_title),'Series')+
      head('Categories')+"<div class='xmh-row xmh-cats'>"+tiles+'</div>'+
      row('\ud83d\udd14\ud83c\udf84 Christmas Movies',of('Christmas'),'Christmas')+row('K-Drama',of('K-Drama'),'K-Drama')+ad+
      (last.title?row('Because you watched '+last.title,of(last.genre).filter(m=>m.id!==last.id)):'')+
      row('C-Drama',of('C-Drama'),'C-Drama')+row('Action Movies',of('Action'),'Action')+row('New Releases',all)+
      ['Hollywood','Bollywood','Anime','SA Drama','Black Drama','Western','Turkish','Comedy','Romance','Horror','Thriller','Drama'].map(k=>row(k,of(k),k)).join('')+
      head('Most Trending')+"<div class='xmh-grid'>"+once(popular(all)).slice(0,30).map(m=>card(m)).join('')+'</div>';
  }
  function draw(){
    const box=$('xmh');if(!box)return;
    box.innerHTML=body();
    box.querySelectorAll('[data-slot]').forEach(slot=>{
      if(!window.xtAd){slot.remove();return}
      const a=xtAd.offer(),art=document.createElement('i'),line=document.createElement('div'),text=document.createElement('p'),title=document.createElement('b'),note=document.createElement('small'),go=document.createElement('button');
      art.style.background=a.art;title.textContent=a.title;note.textContent=a.note;go.textContent='GO';
      text.append(title,note);line.append(text,go);slot.append(art,line);slot.onclick=a.open;
    });
  }
  async function load(){
    if(!XDB.live()){const b=$('xmh');if(b)b.innerHTML=xtCard('Sign in to use this section.');return}
    try{
      await XDB.rest('rpc/release_due_movies','POST',{}).catch(()=>{});
      const rows=await XDB.rest('movies?select=id,title,genre,region,series_title,season,episode,release_at,status,poster_path,created_at&status=in.(approved,scheduled)&order=created_at.desc&limit=300');
      all=rows.filter(m=>m.status==='approved');soon=rows.filter(m=>m.status==='scheduled').sort((a,b)=>new Date(a.release_at)-new Date(b.release_at));regions=true;
      const counts=await XDB.rest('rpc/movie_view_counts','POST',{}).catch(()=>[]);views=Object.fromEntries((counts||[]).map(c=>[c.movie_id,Number(c.views)]));
      await Promise.all(all.concat(soon).filter(m=>m.poster_path&&!pics[m.id]).map(async m=>{try{pics[m.id]=await XDB.mediaUrl({bucket_id:'movie-media',object_path:m.poster_path,visibility:'private'})}catch(e){}}));
      draw();
    }catch(e){const b=$('xmh');if(b)b.innerHTML=xtCard(esc(xtWhy(e)))}
  }
  S.XtMovies=()=>{
    setTimeout(load,30);
    const tabs=['','Series','Coming Soon',...REGIONS,...GENRES];
    return "<div class='xp xmh'>"+xtTiles([['XtMovies','Watch','play'],['XtMovieUpload','Upload','share'],['XtMyMovies','My movies','movies']],'XtMovies')+
      "<input class='xmh-search' id='xmq' type='search' placeholder='Search movies' value=\""+esc(words).replace(/"/g,'&quot;')+"\">"+
      "<div class='xmh-row xmh-tabs'>"+tabs.map(k=>"<span data-mtab='"+k+"' class='"+(k===tab?'on':'')+"'>"+(k||'Trending')+'</span>').join('')+"</div><div id='xmh'>"+xtCard('Loading...')+'</div></div>';
  };

  document.addEventListener('input',e=>{if(e.target.id==='xmq'){words=e.target.value.trim();draw()}});
  document.addEventListener('click',e=>{
    const el=e.target.closest&&e.target.closest('[data-mtab],[data-rank],[data-series],[data-soon],[data-back]');if(!el)return;
    if(el.dataset.soon){toast('Coming '+new Date(el.dataset.soon).toLocaleString());return}
    if(el.dataset.series){series=el.dataset.series;words='';draw();return}
    if(el.dataset.back){series='';draw();return}
    if('rank' in el.dataset){rank=el.dataset.rank;draw();return}
    tab=el.dataset.mtab;words='';series='';openS('XtMovies',1);
  });

  /* upload form: more genres, collection, series episode, release date, drafts */
  const rest=XDB.rest.bind(XDB);
  let draft=false,draftNext=false;
  const value=id=>($(id)&&$(id).value||'').trim();
  XDB.rest=async(path,method,data,...more)=>{
    const upload=path==='movies'&&method==='POST'&&$('xmc');
    if(upload){
      const episode=value('xmk')==='series',at=value('xmd'),later=at&&new Date(at)>new Date();
      data={...data,region:value('xmc'),series_title:episode?value('xms2'):'',season:episode?Number(value('xmse')):null,episode:episode?Number(value('xmep')):null,
        release_at:at?new Date(at).toISOString():null,status:draft?'draft':later?'scheduled':'approved'};
    }
    const result=await rest(path,method,data,...more);
    if(upload&&data.status!=='approved')setTimeout(()=>toast(data.status==='draft'?'Saved to your drafts':'Scheduled. It is listed under Coming Soon.'),300);
    return result;
  };
  document.addEventListener('click',e=>{
    if(e.target.id==='xmdraft'){draftNext=true;$('xmu').click();draftNext=false;return}
    if(e.target.id!=='xmu'||!$('xmc'))return;
    draft=draftNext;
    let problem='';
    if(value('xmk')==='series'&&(!value('xms2')||!(value('xmse')>=1)||!(value('xmep')>=1)))problem='Add the series name, season and episode';
    else if(!draft&&value('xmd')&&new Date(value('xmd'))>new Date()&&!$('xmp').files[0])problem='Add a poster for a Coming Soon title';
    if(problem){e.stopImmediatePropagation();toast(problem)}
  },true);
  const field=(label,html)=>"<div class='fld'><label>"+label+"</label>"+html+"</div>";
  function extend(){
    const genre=$('xmn');if(!genre||genre.dataset.more)return;
    genre.dataset.more=1;
    MORE.forEach(g=>genre.add(new Option(g,g)));
    const box=document.createElement('div');
    box.innerHTML=field('Collection',"<select id='xmc'><option value=''>None</option>"+REGIONS.map(r=>'<option>'+r+'</option>').join('')+'</select>')+
      field('Type',"<select id='xmk'><option value='movie'>Movie</option><option value='series'>Series episode</option></select>")+
      "<div id='xmsf' style='display:none'>"+field('Series name (same for every episode)',"<input id='xms2' maxlength='120'>")+field('Season',"<input id='xmse' type='number' min='1' max='99' value='1'>")+field('Episode',"<input id='xmep' type='number' min='1' max='999' value='1'>")+'</div>'+
      field('Release date (leave empty to publish now)',"<input id='xmd' type='datetime-local'>");
    genre.parentElement.after(box);
    $('xmk').onchange=e=>$('xmsf').style.display=e.target.value==='series'?'':'none';
    const save=document.createElement('button');save.id='xmdraft';save.type='button';save.className='fol';save.textContent='Save as draft';save.style.cssText='width:100%;margin-top:10px';
    $('xmu').after(save);
  }
  async function mine(){
    const box=$('xmm');if(!box)return;
    try{
      const rows=await rest('movies?select=id,title,series_title,season,episode,status,release_at&uploader_id=eq.'+AUTH.uid()+'&order=created_at.desc');
      const name=m=>esc(m.series_title?m.series_title+' S'+m.season+' E'+m.episode+': '+m.title:m.title);
      const group=(title,status,extra)=>{const list=rows.filter(m=>status.includes(m.status));
        return list.length?"<div class='xmh-head'><h3>"+title+' ('+list.length+')</h3></div>'+list.map(m=>xtCard('<b>'+name(m)+'</b>'+extra(m)+"<div style='margin-top:8px'><button class='fol' data-movie='"+esc(m.id)+"'>Watch</button> <button class='fol' data-delmovie='"+esc(m.id)+"'>Delete</button></div>")).join(''):''};
      const publish=m=>"<div class='fld' style='margin-top:8px'><label>Release date (optional)</label><input type='datetime-local' data-when='"+esc(m.id)+"'></div><button class='btn' style='padding:10px 20px' data-publish='"+esc(m.id)+"'>Publish</button>";
      box.innerHTML=(group('Drafts',['draft'],publish)+group('Coming Soon',['scheduled'],m=>'<small> releases '+esc(new Date(m.release_at).toLocaleString())+"</small><br><button class='fol' data-publish='"+esc(m.id)+"'>Release now</button>")+
        group('Live',['approved'],()=>'')+group('Not live',['pending','rejected','removed'],m=>'<small> '+esc(m.status)+'</small>'))||xtCard('You have not sent any movies yet');
    }catch(e){box.innerHTML=xtCard(esc(xtWhy(e)))}
  }
  S.XtMyMovies=()=>{setTimeout(mine,30);return "<div class='xp xmh'>"+xtTiles([['XtMovies','Watch','play'],['XtMovieUpload','Upload','share'],['XtMyMovies','My movies','movies']],'XtMyMovies')+"<div id='xmm'>"+xtCard('Loading...')+'</div></div>'};
  document.addEventListener('click',async e=>{
    const id=e.target.dataset&&e.target.dataset.publish;if(!id)return;
    const when=document.querySelector("[data-when='"+id+"']"),at=when&&when.value?new Date(when.value).toISOString():null;
    e.target.disabled=true;
    try{await rest('rpc/publish_movie','POST',{p_id:id,p_release:at});toast(at&&new Date(at)>new Date()?'Scheduled':'Published');openS('XtMyMovies',1)}
    catch(x){e.target.disabled=false;toast(xtWhy(x))}
  });

  /* what was watched: for "Because you watched" and the rankings */
  const open=window.openS;
  window.openS=(k,np,i)=>{if(k==='WatchMovie')watching=String(i);return open(k,np,i)};
  document.addEventListener('playing',async e=>{
    const v=e.target;if(!v.closest||!v.closest('#xmw')||v.dataset.counted||!watching)return;
    v.dataset.counted=1;
    const id=watching;
    rest('rpc/record_movie_view','POST',{p_id:id}).catch(()=>{});
    const known=all.find(m=>m.id===id)||(await rest('movies?select=id,title,genre&id=eq.'+encodeURIComponent(id)).catch(()=>[]))[0];
    if(known)try{localStorage.setItem('xt-watched',JSON.stringify({id,title:known.title,genre:known.genre,region:known.region||''}))}catch(x){}
  },true);
  extend();
  new MutationObserver(extend).observe(document.body,{childList:true,subtree:true});
  if($('xmg'))openS('XtMovies',1);
}
start();
})();
