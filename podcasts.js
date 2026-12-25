/* Podcasts inside Live: discovery, show page, studio, persistent player. Needs the podcasts_foundation migration. */
(()=>{
const CATS=['News & Politics','Technology','Business','Education','Entertainment','Comedy','Sports','Health & Lifestyle','Society & Culture','Religion & Philosophy','Science','True Crime','Music'];
const rest=(p,m,b,pr)=>XDB.rest(p,m||'GET',b,pr||(m?'return=minimal':undefined));
const card=h=>"<div class='glass card'>"+h+"</div>",btn=(l,a,id)=>"<button class='fol' style='margin:4px' data-pod='"+a+"' data-id='"+(id||'')+"'>"+l+"</button>";
const why=e=>/schema cache|does not exist|could not find|bucket not found/i.test(e.message||'')?'Podcasts are not switched on yet.':(e.message||'Something went wrong');
const url=p=>p?XDB.mediaUrl({bucket_id:'podcast-media',object_path:p,visibility:'private'}).catch(()=>''):Promise.resolve('');
const val=id=>($(id)&&$(id).value||'').trim();
const EP='podcast_episodes?select=*,show:podcast_shows(id,title,cover_path,owner_id,status,visibility)';
const screen=(name,fn)=>{S[name]=arg=>{setTimeout(async()=>{const b=$('pod'+name);if(!b)return;if(!XDB.live()){b.innerHTML=card('Sign in to use podcasts.');return}try{await fn(b,arg)}catch(e){b.innerHTML=card(esc(why(e)))}},30);return "<div id='pod"+name+"'>"+card('Loading...')+"</div>"}};

const art=async p=>{const u=await url(p);return u?"<img alt='' src='"+esc(u)+"' style='width:64px;height:64px;border-radius:14px;object-fit:cover;flex:none'>":"<div style='width:64px;height:64px;display:grid;place-items:center;flex:none'>"+ic('mic',28)+"</div>"};
async function row(pic,title,sub,actions){return card("<div style='display:flex;gap:12px;align-items:center'>"+await art(pic)+"<div style='min-width:0;flex:1;overflow-wrap:anywhere'><b>"+esc(title)+"</b><small style='display:block;color:var(--mut)'>"+esc(sub)+"</small></div></div>"+actions)}
const epRow=e=>row(e.cover_path||e.show.cover_path,e.title,e.show.title+(e.duration_seconds?', '+Math.ceil(e.duration_seconds/60)+' min':'')+(e.explicit?', explicit':''),btn('Play','play',e.id));
const showRow=s=>row(s.cover_path,s.title,s.category,btn('Open show','show',s.id));
const block=async(h,list,f)=>list.length?'<h3>'+h+'</h3>'+(await Promise.all(list.map(f))).join(''):'';

let query='',cat='';
screen('XtPods',async b=>{
  const q=query?'&title=ilike.*'+encodeURIComponent(query.replace(/[*(),]/g,' '))+'*':'';
  const [shows,eps,prog,follows]=await Promise.all([
    rest('podcast_shows?select=*&status=eq.published&visibility=eq.public&order=created_at.desc&limit=20'+q+(cat?'&category=eq.'+encodeURIComponent(cat):'')),
    rest(EP+'&status=in.(published,scheduled)&order=published_at.desc&limit=20'+q),
    rest('podcast_listening_progress?select=episode_id&completed=is.false&order=updated_at.desc&limit=5'),
    rest('podcast_show_follows?select=show:podcast_shows(*)&limit=20')]);
  const open=eps.filter(e=>e.show&&e.show.visibility==='public'&&e.show.status==='published');
  const ids=prog.map(p=>p.episode_id),going=ids.length?await rest(EP+'&id=in.('+ids.join(',')+')'):[];
  b.innerHTML=card("<div class='fld'><input id='podq' placeholder='Search shows and episodes' value='"+esc(query).replace(/'/g,'&#39;')+"'></div><div class='fld'><select id='podc'><option value=''>All categories</option>"+CATS.map(c=>'<option'+(c===cat?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div>'+btn('Search','search')+btn('Podcast Studio','studio'))+
    ((query||cat)?'':await block('Continue listening',going.filter(e=>e.show),epRow)+await block('Shows you follow',follows.map(f=>f.show).filter(Boolean),showRow))+
    (await block('Shows',shows,showRow)+await block('Recently published',cat?[]:open,epRow)||card('No podcasts found.'));
});
screen('XtShow',async(b,id)=>{
  const [[s],eps,f]=await Promise.all([rest('podcast_shows?select=*&id=eq.'+id),rest(EP+'&show_id=eq.'+id+'&status=in.(published,scheduled)&order=published_at.desc&limit=50'),rest('podcast_show_follows?select=show_id&show_id=eq.'+id)]);
  if(!s){b.innerHTML=card('This show is not available.');return}
  b.innerHTML=(await row(s.cover_path,s.title,s.category+', '+s.language,btn(f.length?'Following':'Follow','follow',s.id)))+card("<p style='white-space:pre-wrap'>"+esc(s.description)+'</p>')+(await block('Episodes',eps,epRow)||card('No episodes yet.'));
});

screen('XtStudio',async b=>{
  const shows=await rest('podcast_shows?select=*&owner_id=eq.'+AUTH.uid()+'&order=created_at.desc');
  const eps=shows.length?await rest(EP+'&show_id=in.('+shows.map(s=>s.id).join(',')+')&order=created_at.desc&limit=100'):[];
  const field=(l,h)=>"<div class='fld'><label>"+l+'</label>'+h+'</div>';
  b.innerHTML=(await block('My shows',shows,s=>row(s.cover_path,s.title,s.status+', '+s.visibility,s.status==='published'?btn('Pause','pause',s.id):btn('Publish show','publish',s.id))))+
    (await block('My episodes',eps,e=>row(e.cover_path||e.show.cover_path,e.title,e.status,(e.status==='draft'?btn('Publish','release',e.id):'')+btn('Delete','remove',e.id))))+
    card('<b>New show</b>'+field('Name',"<input id='psn' maxlength='120'>")+field('Description',"<textarea id='psd' rows='3'></textarea>")+field('Category',"<select id='psc'>"+CATS.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select>')+field('Language',"<input id='psl' value='English'>")+field('Visibility',"<select id='psv'><option value='public'>Public</option><option value='unlisted'>Unlisted</option><option value='private'>Private</option></select>")+field('Cover image',"<input id='psf' type='file' accept='image/*'>")+btn('Save draft show','newshow'))+
    (shows.length?card('<b>New episode</b>'+field('Show',"<select id='pes'>"+shows.map(s=>"<option value='"+s.id+"'>"+esc(s.title)+'</option>').join('')+'</select>')+field('Title',"<input id='pet' maxlength='160'>")+field('Description',"<textarea id='ped' rows='3'></textarea>")+field('Episode number',"<input id='pen' type='number' min='1'>")+field('Audio (MP3, M4A, AAC, WAV, OGG)',"<input id='pef' type='file' accept='audio/*'>")+"<label><input id='pex' type='checkbox'> Explicit content</label><br><label><input id='per' type='checkbox'> I have the rights to distribute this audio</label><br>"+btn('Upload as draft','newep')+"<small id='pep'></small>"):'');
});
async function upload(file,kind,max){
  if(!file.type.startsWith(kind+'/'))throw new Error('Choose an '+kind+' file');
  if(file.size>max*1048576)throw new Error('The file must be under '+max+' MB');
  const path=AUTH.uid()+'/'+newIdem()+'.'+(file.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'');
  await new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('POST',SB.url+'/storage/v1/object/podcast-media/'+path);
    x.setRequestHeader('apikey',SB.anonKey);x.setRequestHeader('Authorization','Bearer '+apiTok());x.setRequestHeader('Content-Type',file.type);
    x.upload.onprogress=e=>{const p=$('pep');if(p&&e.lengthComputable)p.textContent=' Uploading '+Math.round(e.loaded/e.total*100)+'%'};
    x.onload=()=>x.status<300?ok():no(new Error('Upload failed ('+x.status+'). Try again'));x.onerror=()=>no(new Error('Upload failed. Try again'));x.send(file)});
  return path;
}
const length=file=>new Promise(done=>{const a=new Audio(),u=URL.createObjectURL(file),end=n=>{URL.revokeObjectURL(u);done(n)};a.onloadedmetadata=()=>end(isFinite(a.duration)?Math.round(a.duration):null);a.onerror=()=>end(null);a.src=u});

/* ---- player: one audio element, so moving between screens does not stop it ---- */
const au=new Audio(),SPEEDS=[.75,1,1.25,1.5,1.75,2];let cur=null,bar=null,big=false,saved=0;
const time=s=>{s=Math.max(0,s|0);return(s/60|0)+':'+String(s%60).padStart(2,'0')};
function keep(){
  if(!cur||!au.duration||!XDB.live())return;saved=Date.now();
  rest('podcast_listening_progress?on_conflict=episode_id,user_id','POST',{episode_id:cur.id,user_id:AUTH.uid(),position_seconds:Math.floor(au.currentTime),completed:au.currentTime/au.duration>=.95,updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=minimal').catch(e=>console.warn(e));
}
function draw(){
  if(!cur){if(bar)bar.remove();bar=null;return}
  if(!bar){bar=document.createElement('div');bar.className='glass card';bar.style.cssText='position:fixed;left:8px;right:8px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:60;margin:0;max-height:70vh;overflow:auto;backdrop-filter:blur(18px)';
    bar.innerHTML="<b id='pdt' style='display:block'></b><small id='pds'></small><input id='pdr' type='range' min='0' value='0' aria-label='Seek' style='width:100%'><small id='pdc'></small><div>"+btn('Play','toggle')+btn('More','expand')+btn('Close','close')+"</div><div id='pdx' hidden>"+btn('-15s','back')+btn('+30s','fwd')+btn('1x','speed')+btn('Save','save')+btn('Share','share')+"<p id='pdd' style='white-space:pre-wrap'></p></div>";
    document.body.appendChild(bar);bar.querySelector('#pdr').oninput=e=>{au.currentTime=+e.target.value}}
  $('pdt').textContent=cur.title;$('pds').textContent=cur.show.title;$('pdd').textContent=cur.description;$('pdx').hidden=!big;
  $('pdr').max=au.duration||0;$('pdr').value=au.currentTime;$('pdc').textContent=time(au.currentTime)+' / '+time(au.duration||cur.duration_seconds||0);
  bar.querySelector('[data-pod=toggle]').textContent=au.paused?'Play':'Pause';bar.querySelector('[data-pod=speed]').textContent=au.playbackRate+'x';
}
au.ontimeupdate=()=>{draw();if(Date.now()-saved>10000)keep()};
au.onpause=()=>{keep();draw()};au.onplay=au.onloadedmetadata=draw;au.onended=keep;
au.onerror=()=>{if(cur)toast('Playback failed. Tap Play on the episode to retry')};
async function play(id){
  const [e]=await rest(EP+'&id=eq.'+id);if(!e)throw new Error('This episode is not available');
  const [src,[p]]=await Promise.all([url(e.audio_path),rest('podcast_listening_progress?select=position_seconds,completed&episode_id=eq.'+id)]);
  if(!src)throw new Error('The audio could not be loaded');
  keep();const speed=au.playbackRate;cur=e;au.src=src+(p&&!p.completed?'#t='+p.position_seconds:'');au.playbackRate=speed;draw();await au.play().catch(()=>toast('Tap Play to start'));
  if(navigator.mediaSession){navigator.mediaSession.metadata=new MediaMetadata({title:e.title,artist:e.show.title});
    Object.entries({play:()=>au.play(),pause:()=>au.pause(),seekbackward:()=>au.currentTime-=15,seekforward:()=>au.currentTime+=30}).forEach(([k,f])=>{try{navigator.mediaSession.setActionHandler(k,f)}catch(x){}})}
}
const redo=n=>openS(n,1);
const ACT={
  search:()=>{query=val('podq');cat=val('podc');redo('XtPods')},
  studio:()=>openS('XtStudio'),show:id=>openS('XtShow',0,id),play,
  follow:async(id,el)=>{if(el.textContent==='Following'){await rest('podcast_show_follows?show_id=eq.'+id+'&user_id=eq.'+AUTH.uid(),'DELETE');el.textContent='Follow'}else{await rest('podcast_show_follows','POST',{show_id:id});el.textContent='Following'}},
  newshow:async()=>{const title=val('psn');if(title.length<3)throw new Error('Name your show');const f=$('psf').files[0];
    await rest('podcast_shows','POST',{title,slug:(title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60)||'show')+'-'+newIdem().slice(-6).toLowerCase().replace(/[^a-z0-9]/g,'x'),description:val('psd'),category:val('psc'),language:val('psl')||'English',visibility:val('psv'),cover_path:f?await upload(f,'image',10):null});toast('Show saved');redo('XtStudio')},
  newep:async()=>{const f=$('pef').files[0],title=val('pet');if(title.length<3||!f)throw new Error('Add a title and an audio file');if(!$('per').checked)throw new Error('Confirm you have the rights to this audio');
    const duration_seconds=await length(f),audio_path=await upload(f,'audio',200);
    await rest('podcast_episodes','POST',{show_id:val('pes'),title,description:val('ped'),episode_number:+val('pen')||null,explicit:$('pex').checked,rights_declared:true,audio_path,duration_seconds});toast('Draft saved');redo('XtStudio')},
  publish:async id=>{await rest('podcast_shows?id=eq.'+id,'PATCH',{status:'published'});redo('XtStudio')},
  pause:async id=>{await rest('podcast_shows?id=eq.'+id,'PATCH',{status:'paused'});redo('XtStudio')},
  release:async id=>{await rest('podcast_episodes?id=eq.'+id,'PATCH',{status:'published'});toast('Episode published');redo('XtStudio')},
  remove:async id=>{if(!confirm('Delete this episode?'))return;await rest('podcast_episodes?id=eq.'+id,'DELETE');redo('XtStudio')},
  toggle:()=>au.paused?au.play():au.pause(),expand:()=>{big=!big;draw()},close:()=>{au.pause();cur=null;draw()},
  back:()=>{au.currentTime-=15},fwd:()=>{au.currentTime+=30},
  speed:()=>{au.playbackRate=SPEEDS[(SPEEDS.indexOf(au.playbackRate)+1)%SPEEDS.length];draw()},
  save:async()=>{await rest('podcast_episode_saves?on_conflict=episode_id,user_id','POST',{episode_id:cur.id,user_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal');toast('Episode saved')},
  share:async()=>{const t=cur.title+' on '+cur.show.title+', in Xtrendz Podcasts';if(navigator.share)await navigator.share({text:t,url:location.origin}).catch(()=>{});else{await navigator.clipboard.writeText(t+' '+location.origin);toast('Copied')}}
};
document.addEventListener('click',async ev=>{
  const el=ev.target.closest&&ev.target.closest('[data-pod]');if(!el||el.disabled)return;
  el.disabled=true;try{await ACT[el.dataset.pod](el.dataset.id,el)}catch(e){toast(why(e))}finally{el.disabled=false}
});
const live=SEC.find(x=>x.id==='live');
if(live){live.t.push(['XtPods','Podcasts']);buildNav();setAct(secOf(CUR));badges()}else console.warn('Live section not found');
})();
