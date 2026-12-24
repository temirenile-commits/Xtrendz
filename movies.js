/* Xtrendz Movies: member uploads, published automatically until the admin panel exists. Private files, signed links.
   New movie files go to Backblaze B2 through the movie-storage function; posters and older movies stay in Supabase. */
(()=>{
const GENRES=['Drama','Comedy','Action','Romance','Thriller','Documentary','Animation','Other'],MAX=2147483648,POSTER_MAX=52428800;
const card=xtCard,later=xtLater,why=xtWhy;
UI.movies='<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 9h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 9l-.6-3.2 15.4-3 .7 3.2zM8 5l2 3M13 4l2 3"/>';
SEC.splice(SEC.findIndex(x=>x.id==='music')+1,0,{id:'movies',l:'Movies',i:'movies',t:[['XtMovies','Watch'],['XtMovieUpload','Upload'],['XtMyMovies','My movies']]});
OWN.movies='WatchMovie';
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px}.xm-grid>div{cursor:pointer;min-width:0}
.xm-poster{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:14px;background:#8883;display:grid;place-items:center}
.xm-grid b,.xm-grid small{display:block;overflow-wrap:anywhere}.xm-grid small{color:var(--mut)}`}));
const sign=async p=>{try{return await XDB.mediaUrl({bucket_id:'movie-media',object_path:p,visibility:'private'})}catch(e){return ''}};
const isB2=p=>String(p).includes('/b2-');
async function b2(body){
  const r=await fetch(SB.url+'/functions/v1/movie-storage',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify(body)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||d.message||'Movie storage failed');
  return d;
}
let genre='';
async function grid(box){
  const rows=await XDB.rest('movies?select=id,title,genre,poster_path&status=eq.approved&order=created_at.desc&limit=60'+(genre?'&genre=eq.'+genre:''));
  const pics=await Promise.all(rows.map(m=>m.poster_path?sign(m.poster_path):''));
  box.innerHTML=rows.length?"<div class='xm-grid'>"+rows.map((m,i)=>"<div data-movie='"+esc(m.id)+"'>"+(pics[i]?"<img class='xm-poster' alt='' src='"+esc(pics[i])+"'>":"<div class='xm-poster'>"+ic('play',34)+"</div>")+"<b>"+esc(m.title)+"</b><small>"+esc(m.genre)+"</small></div>").join('')+"</div>":"<div class='xp-empty'><i>"+ic('movies',44)+"</i><h3>No movies here yet</h3><p>Be the first to upload or check back later for new content.</p><button class='xp-cta' data-go='XtMovieUpload'>Upload a Movie</button></div>";
}
const page=(on,body)=>"<div class='xp'><p class='xp-tag'>Explore. Discover. Enjoy.</p>"+xtTiles([['XtMovies','Watch','play'],['XtMovieUpload','Upload','share'],['XtMyMovies','My movies','movies']],on)+body+"</div>";
S.XtMovies=()=>{later('xmg',grid);return page('XtMovies',"<h3>Genres</h3><div class='xp-filters'>"+['',...GENRES].map(g=>"<span class='sc"+(g===genre?' on':'')+"' data-genre='"+g+"'>"+(g||'All')+"</span>").join('')+"</div><hr><div id='xmg'>"+card('Loading...')+"</div>")};
S.WatchMovie=id=>{later('xmw',async box=>{
  const [m]=await XDB.rest('movies?select=*&id=eq.'+encodeURIComponent(id));
  if(!m){box.innerHTML=card('This movie is not available.');return}
  const link=isB2(m.video_path)?b2({action:'play',id:m.id}).then(d=>d.url,()=>''):sign(m.video_path);
  const [url,[who]]=await Promise.all([link,XDB.rest('profiles?select=username&id=eq.'+m.uploader_id)]);
  box.innerHTML=(url?"<video controls playsinline preload='metadata' controlslist='nodownload' src='"+esc(url)+"' style='width:100%;max-height:60vh;border-radius:16px;background:#000'></video>":card('The video could not be loaded.'))+
    card('<b>'+esc(m.title)+'</b><small> '+esc(m.genre)+(who?' · uploaded by @'+esc(who.username):'')+'</small><p>'+esc(m.synopsis)+'</p>');
  const v=box.querySelector('video');
  if(v)v.addEventListener('timeupdate',()=>{if(v.currentTime>=Math.min(10,(v.duration||10)/2)&&window.xtLearn)xtLearn('movie',m.genre,2,'movie'+m.id)});
});return "<div id='xmw'>"+card('Loading...')+"</div>"};
async function mine(box){
  const rows=await XDB.rest('movies?select=id,title,genre,status,created_at&uploader_id=eq.'+AUTH.uid()+'&order=created_at.desc');
  box.innerHTML=rows.length?'<b>Movies you have sent ('+rows.length+')</b>'+rows.map(m=>card('<b>'+esc(m.title)+'</b> <small>'+esc(m.genre)+' · sent '+esc(new Date(m.created_at).toLocaleDateString())+' · '+esc({pending:'waiting for review',approved:'live',rejected:'not approved',removed:'taken down'}[m.status])+"</small><div>"+(m.status==='removed'?'':"<button class='fol' data-movie='"+esc(m.id)+"'>Watch</button> ")+"<button class='fol' data-delmovie='"+esc(m.id)+"'>Delete</button></div>")).join(''):"<div class='xp-empty'><i>"+ic('movies',44)+"</i><h3>You have not sent any movies yet</h3><button class='xp-cta' data-go='XtMovieUpload'>Upload a Movie</button></div>";
}
S.XtMyMovies=()=>{if(!XDB.live())return page('XtMyMovies','<hr>'+card('Sign in to see your movies'));later('xmm',mine);return page('XtMyMovies',"<hr><div id='xmm'>"+card('Loading...')+"</div>")};
S.XtMovieUpload=()=>page('XtMovieUpload',"<hr>"+(XDB.live()?card("<div class='fld'><label>Title</label><input id='xmt' maxlength='120'></div><div class='fld'><label>Genre</label><select id='xmn'>"+GENRES.map(g=>'<option>'+g+'</option>').join('')+"</select></div><div class='fld'><label>Description</label><textarea id='xms' rows='3' maxlength='1000'></textarea></div><div class='fld'><label>Movie file (MP4, WebM or MOV, up to 2 GB)</label><input id='xmv' type='file' accept='video/mp4,video/webm,video/quicktime'></div><div class='fld'><label>Poster (optional)</label><input id='xmp' type='file' accept='image/jpeg,image/png,image/webp'></div><label style='display:flex;gap:8px;margin-bottom:12px'><input id='xmr' type='checkbox'> I own this movie or have permission to share it</label><button class='btn' style='width:100%;padding:12px' id='xmu'>Upload movie</button>"):card('Sign in to upload a movie')));
const store=(method,path,file)=>fetch(SB.url+'/storage/v1/object/movie-media'+(path?'/'+path:''),{method,headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':file?file.type:'application/json'},body:file||undefined});
const drop=paths=>Promise.all(paths.filter(isB2).map(key=>b2({action:'remove',key})).concat(paths.some(p=>!isB2(p))?fetch(SB.url+'/storage/v1/object/movie-media',{method:'DELETE',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths.filter(p=>!isB2(p))})}):[])).catch(e=>console.warn(e));

/* sends the file in 10 MB pieces; a failed piece is retried without starting again */
async function sendMovie(file,progress){
  const up=await b2({action:'start',type:file.type,size:file.size}),ref={key:up.key,uploadId:up.uploadId};
  try{
    for(let n=1;n<=up.parts;n++){
      const piece=file.slice((n-1)*up.partSize,n*up.partSize);
      for(let tries=1;;tries++){
        try{
          await XDB.rest('profiles?select=id&id=eq.'+AUTH.uid()); /* keeps the sign-in fresh on long uploads */
          const {url}=await b2({action:'part',number:n,...ref});
          const r=await fetch(url,{method:'PUT',body:piece});
          if(!r.ok)throw new Error('Upload failed ('+r.status+')');
          break;
        }catch(e){if(tries>=6)throw e;await new Promise(ok=>setTimeout(ok,tries*3000))}
      }
      progress(Math.round(n/up.parts*100));
    }
    await b2({action:'finish',...ref});
  }catch(e){await b2({action:'abort',...ref}).catch(()=>{});throw e}
  return up.key;
}

async function upload(btn){
  const title=$('xmt').value.trim(),video=$('xmv').files[0],poster=$('xmp').files[0];
  if(!title)throw new Error('Give the movie a title');
  if(!video||!/^video\/(mp4|webm|quicktime)$/.test(video.type))throw new Error('Choose an MP4, WebM or MOV file');
  if(video.size>MAX)throw new Error('Movies must be 2 GB or smaller');
  if(poster&&poster.size>POSTER_MAX)throw new Error('The poster must be 50 MB or smaller');
  if(!$('xmr').checked)throw new Error('Confirm you have the right to share this movie');
  await XDB.rest('profiles?select=id&id=eq.'+AUTH.uid()); /* refreshes the sign-in before a long upload */
  const done=[];
  btn.textContent='Uploading 0%';
  try{
    const video_path=await sendMovie(video,p=>{btn.textContent='Uploading '+p+'%'});done.push(video_path);
    let poster_path=null;
    if(poster){
      const path=AUTH.uid()+'/'+crypto.randomUUID()+'-poster',r=await store('POST',path,poster);
      if(!r.ok){const d=await r.json().catch(()=>({}));throw new Error(d.message||'Poster upload failed')}
      done.push(path);poster_path=path;
    }
    await XDB.rest('movies','POST',{uploader_id:AUTH.uid(),title,genre:$('xmn').value,synopsis:$('xms').value.trim(),video_path,poster_path,rights_confirmed:true},'return=minimal');
  }catch(e){if(done.length)await drop(done);btn.textContent='Upload movie';throw e}
  toast('Uploaded. Your movie is live.');openS('XtMyMovies');
}
document.addEventListener('click',async ev=>{
  const el=ev.target.closest&&ev.target.closest('[data-movie],[data-genre],[data-delmovie],#xmu');
  if(!el)return;
  try{
    if(el.dataset.movie)openS('WatchMovie',0,el.dataset.movie);
    else if('genre' in el.dataset){genre=el.dataset.genre;openS('XtMovies',1)}
    else if(el.id==='xmu'){el.disabled=true;try{await upload(el)}finally{el.disabled=false}}
    else if(confirm('Delete this movie?')){
      const [m]=await XDB.rest('movies?select=video_path,poster_path&id=eq.'+el.dataset.delmovie);
      if(m)await drop([m.video_path,m.poster_path].filter(Boolean));
      await XDB.rest('movies?id=eq.'+el.dataset.delmovie,'DELETE');openS('XtMyMovies',1);
    }
  }catch(e){toast(why(e))}
});
buildNav();setAct(secOf(CUR));badges();
})();
