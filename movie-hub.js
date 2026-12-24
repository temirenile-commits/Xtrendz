/* Xtrendz Movies home: search, swipe tabs, featured ads, poster rows, rankings, categories and a trending grid. */
(()=>{
const REGIONS=['Nollywood','Hollywood','Bollywood','Western','K-Drama','C-Drama','Anime','SA Drama','Black Drama','Turkish'];
const OLD=['Drama','Comedy','Action','Romance','Thriller','Documentary','Animation','Other'];
const MORE=['Horror','Sci-Fi','Adventure','Crime','Fantasy','Family','Christmas'];
const GENRES=[...OLD.slice(0,-1),...MORE,'Other'];
const TILE=['#1f4e79','#5b2a6e','#8a3b12','#1d6b4f','#7a1f3d','#3d4a8a'];
let all=[],views={},pics={},tab='',rank='',words='',regions=false,watching=null;

function start(){
  if(!window.S||!S.XtMovies||!window.xtTiles){setTimeout(start,300);return}
  const css=document.createElement('style');
  css.textContent=`.xmh h3{margin:0;font-size:17px}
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

  const card=(m,n)=>"<div class='xmh-card' data-movie='"+esc(m.id)+"'>"+(pics[m.id]?"<img class='xm-poster' alt='' src='"+esc(pics[m.id])+"'>":"<div class='xm-poster'>"+ic('play',30)+"</div>")+
    (n?'<i>'+n+'</i>':'')+(m.region?'<em>'+esc(m.region)+'</em>':'')+'<b>'+esc(m.title)+'</b></div>';
  const head=(title,to)=>"<div class='xmh-head'><h3>"+esc(title)+'</h3>'+(to?"<span data-mtab='"+esc(to)+"'>All \u203a</span>":'')+'</div>';
  const row=(title,list,to)=>list.length?head(title,to)+"<div class='xmh-row'>"+list.slice(0,12).map(m=>card(m)).join('')+'</div>':'';
  const of=key=>all.filter(m=>m.region===key||m.genre===key);
  const popular=list=>[...list].sort((a,b)=>(views[b.id]||0)-(views[a.id]||0));
  const ad="<div class='xmh-ad' data-slot='1'></div>";
  const taste=()=>{try{return JSON.parse(localStorage.getItem('xt-watched'))||{}}catch(e){return {}}};

  function body(){
    if(words){const q=words.toLowerCase(),found=all.filter(m=>(m.title+' '+m.genre+' '+m.region).toLowerCase().includes(q));
      return found.length?"<div class='xmh-grid'>"+found.map(m=>card(m)).join('')+'</div>':xtCard('No movie matches that search.')}
    if(tab){const list=of(tab);return ad+head(tab)+(list.length?"<div class='xmh-grid'>"+list.map(m=>card(m)).join('')+'</div>':xtCard('No '+esc(tab)+' movies yet. Upload the first one.'))}
    if(!all.length)return ad+xtCard('No movies here yet.');
    const top=popular(rank?of(rank):all).slice(0,10),last=taste();
    const pills=['',...[...REGIONS,...GENRES].filter(k=>of(k).length)];
    const tiles=(regions?REGIONS:GENRES).map((k,i)=>"<span data-mtab='"+k+"' style='background:linear-gradient(135deg,"+TILE[i%TILE.length]+",#222)'>"+k+'</span>').join('');
    return ad+head('Movie Rankings')+"<div class='xmh-row xmh-pills'>"+pills.map(k=>"<span data-rank='"+k+"' class='"+(k===rank?'on':'')+"'>"+(k||'Popular')+'</span>').join('')+'</div>'+
      "<div class='xmh-row'>"+top.map((m,i)=>card(m,i+1)).join('')+'</div>'+
      row('Gems for you',all.filter(m=>m.genre===last.genre||m.region===last.region).concat(all).filter((m,i,a)=>a.indexOf(m)===i&&m.id!==last.id))+
      row('Nollywood Movies',of('Nollywood'),'Nollywood')+
      head('Categories')+"<div class='xmh-row xmh-cats'>"+tiles+'</div>'+
      row('\ud83d\udd14\ud83c\udf84 Christmas Movies',of('Christmas'),'Christmas')+row('K-Drama',of('K-Drama'),'K-Drama')+ad+
      (last.title?row('Because you watched '+last.title,of(last.genre).filter(m=>m.id!==last.id)):'')+
      row('C-Drama',of('C-Drama'),'C-Drama')+row('Action Movies',of('Action'),'Action')+row('New Releases',all)+
      ['Hollywood','Bollywood','Anime','SA Drama','Black Drama','Western','Turkish','Comedy','Romance','Horror','Thriller','Drama'].map(k=>row(k,of(k),k)).join('')+
      head('Most Trending')+"<div class='xmh-grid'>"+popular(all).slice(0,30).map(m=>card(m)).join('')+'</div>';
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
    const ask=extra=>XDB.rest('movies?select=id,title,genre,poster_path,created_at'+extra+'&status=eq.approved&order=created_at.desc&limit=200');
    try{
      let rows;
      try{rows=await ask(',region');regions=true}catch(e){rows=await ask('');regions=false}
      all=rows.map(m=>({...m,region:m.region||''}));
      if(regions){const counts=await XDB.rest('rpc/movie_view_counts','POST',{}).catch(()=>[]);views=Object.fromEntries((counts||[]).map(c=>[c.movie_id,Number(c.views)]))}
      await Promise.all(all.filter(m=>m.poster_path&&!pics[m.id]).map(async m=>{try{pics[m.id]=await XDB.mediaUrl({bucket_id:'movie-media',object_path:m.poster_path,visibility:'private'})}catch(e){}}));
      draw();
    }catch(e){const b=$('xmh');if(b)b.innerHTML=xtCard(esc(xtWhy(e)))}
  }
  S.XtMovies=()=>{
    setTimeout(load,30);
    const tabs=['',...REGIONS,...GENRES];
    return "<div class='xp xmh'>"+xtTiles([['XtMovies','Watch','play'],['XtMovieUpload','Upload','share'],['XtMyMovies','My movies','movies']],'XtMovies')+
      "<input class='xmh-search' id='xmq' type='search' placeholder='Search movies' value=\""+esc(words).replace(/"/g,'&quot;')+"\">"+
      "<div class='xmh-row xmh-tabs'>"+tabs.map(k=>"<span data-mtab='"+k+"' class='"+(k===tab?'on':'')+"'>"+(k||'Trending')+'</span>').join('')+"</div><div id='xmh'>"+xtCard('Loading...')+'</div></div>';
  };

  document.addEventListener('input',e=>{if(e.target.id==='xmq'){words=e.target.value.trim();draw()}});
  document.addEventListener('click',e=>{
    const el=e.target.closest&&e.target.closest('[data-mtab],[data-rank]');if(!el)return;
    if('rank' in el.dataset){rank=el.dataset.rank;draw();return}
    tab=el.dataset.mtab;words='';openS('XtMovies',1);
  });

  /* the upload form gets the extra genres, and a collection once the database has one */
  const rest=XDB.rest.bind(XDB);
  XDB.rest=(path,method,data,...more)=>{
    if(path==='movies'&&method==='POST'&&$('xmc'))data={...data,region:$('xmc').value};
    return rest(path,method,data,...more);
  };
  let probed=false;
  async function extend(){
    const genre=$('xmn');if(!genre||genre.dataset.more)return;
    genre.dataset.more=1;
    MORE.forEach(g=>genre.add(new Option(g,g)));
    if(!probed){try{await rest('movies?select=region&limit=1');regions=true;probed=true}catch(e){}}
    if(!regions||$('xmc'))return;
    const field=document.createElement('div');field.className='fld';
    field.innerHTML="<label>Collection</label><select id='xmc'><option value=''>None</option>"+REGIONS.map(r=>'<option>'+r+'</option>').join('')+'</select>';
    genre.parentElement.after(field);
  }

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
  new MutationObserver(extend).observe(document.body,{childList:true,subtree:true});
  if($('xmg'))openS('XtMovies',1);
}
start();
})();
