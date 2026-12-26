/* Podcast library, preferences, trending, studio with B2 uploads, moderation and home-feed cards. Loaded after podcasts.js. */
(()=>{
const rest=(p,m,b,pr)=>XDB.rest(p,m||'GET',b,pr||(m?'return=minimal':undefined));
const card=h=>"<div class='glass card'>"+h+'</div>',val=id=>($(id)&&$(id).value||'').trim();
const pod=(l,a,id)=>"<button class='fol' style='margin:4px' data-pod='"+a+"' data-id='"+id+"'>"+l+'</button>';
const px=(l,a,id)=>"<button class='fol' style='margin:4px' data-px='"+a+"' data-id='"+(id||'')+"'>"+l+'</button>';
const EP='podcast_episodes?select=*,show:podcast_shows(id,title,category,cover_path,owner_id,status,visibility)';
const live=()=>EP+'&status=in.(published,scheduled)&published_at=lte.'+new Date().toISOString();
const inn=a=>'in.('+a.join(',')+')';
const pub=e=>e.show&&e.show.status==='published'&&e.show.visibility==='public';

/* private B2 files are reached through the podcast-media function */
const fn=async body=>{const r=await fetch(SB.url+'/functions/v1/podcast-media',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Podcast storage is not switched on yet');return d};
const media=XDB.mediaUrl.bind(XDB),links={};
XDB.mediaUrl=async m=>{if(!m||m.bucket_id!=='podcast-media')return media(m);const k=m.object_path,o=links[k];if(o&&Date.now()-o.at<3000000)return o.url;const {url}=await fn({action:'read',key:k});links[k]={url,at:Date.now()};return url};

const epCard=(e,extra)=>card("<b>"+esc(e.title)+"</b><small style='display:block;color:var(--mut)'>"+esc(e.show.title)+(e.duration_seconds?', '+Math.ceil(e.duration_seconds/60)+' min':'')+(e.explicit?', explicit':'')+'</small>'+pod('Play','play',e.id)+pod('Show','show',e.show.id)+(extra||''));
const block=(h,a,f)=>a.length?'<h3>'+h+'</h3>'+a.map(f).join(''):'';
const screen=(name,draw)=>{S[name]=()=>{setTimeout(async()=>{const b=$('pod'+name);if(!b)return;if(!XDB.live()){b.innerHTML=card('Sign in to use podcasts.');return}try{await draw(b)}catch(e){b.innerHTML=card(esc(/schema cache|does not exist|could not find/i.test(e.message)?'Podcasts are not switched on yet.':e.message))}},30);return "<div id='pod"+name+"'>"+card('Loading...')+'</div>'}};

screen('XtPodLibrary',async b=>{
  const [hist,saved,follows,[pref],latest]=await Promise.all([
    rest('podcast_listening_progress?select=episode_id,completed&order=updated_at.desc&limit=30'),
    rest('podcast_episode_saves?select=episode_id&order=created_at.desc&limit=30'),
    rest('podcast_show_follows?select=show:podcast_shows(id,title)&limit=50'),
    rest('podcast_preferences?select=*'),rest(live()+'&order=published_at.desc&limit=30')]);
  const ids=[...new Set(hist.concat(saved).map(x=>x.episode_id))];
  const eps=ids.length?await rest(EP+'&id='+inn(ids)):[];
  const pick=list=>list.map(x=>eps.find(e=>e.id===x.episode_id)).filter(e=>e&&e.show);
  const stats=latest.length?await rest('rpc/podcast_episode_stats','POST',{p_ids:latest.map(e=>e.id)},'return=representation').catch(()=>[]):[];
  const plays=e=>Number((stats.find(s=>s.episode_id===e.id)||{}).plays||0);
  const p=pref||{in_feed:true,frequency:'occasionally',notify_new_episodes:true};
  b.innerHTML=block('Continue listening',pick(hist.filter(h=>!h.completed)),e=>epCard(e))+block('Recently played',pick(hist),e=>epCard(e))+
    block('Saved episodes',pick(saved),e=>epCard(e,px('Remove','unsave',e.id)))+
    block('Followed shows',follows.filter(f=>f.show),f=>card(esc(f.show.title)+' '+pod('Open','show',f.show.id)))+
    block('Trending episodes',latest.filter(e=>pub(e)&&plays(e)).sort((x,y)=>plays(y)-plays(x)).slice(0,10),e=>epCard(e,px('Report','report',e.id)))+
    card("<b>Podcast settings</b><br><label><input id='ppf' type='checkbox'"+(p.in_feed?' checked':'')+'> Include podcasts in my home feed</label><br><label><input id="ppn" type="checkbox"'+(p.notify_new_episodes?' checked':'')+"> Notify me about new episodes</label><div class='fld'><label>How often</label><select id='ppq'>"+['never','occasionally','often'].map(v=>"<option value='"+v+"'"+(p.frequency===v?' selected':'')+'>'+v[0].toUpperCase()+v.slice(1)+'</option>').join('')+'</select></div>'+px('Save settings','prefs'));
});

screen('XtStudio',async b=>{
  const shows=await rest('podcast_shows?select=*&owner_id=eq.'+AUTH.uid()+'&order=created_at.desc');
  const eps=shows.length?await rest(EP+'&show_id='+inn(shows.map(s=>s.id))+'&order=created_at.desc&limit=100'):[];
  const stats=eps.length?await rest('rpc/podcast_episode_stats','POST',{p_ids:eps.map(e=>e.id)},'return=representation').catch(()=>[]):[];
  const field=(l,h)=>"<div class='fld'><label>"+l+'</label>'+h+'</div>';
  const cats=['News & Politics','Technology','Business','Education','Entertainment','Comedy','Sports','Health & Lifestyle','Society & Culture','Religion & Philosophy','Science','True Crime','Music'];
  b.innerHTML=block('My shows',shows,s=>card('<b>'+esc(s.title)+'</b> <small>'+s.status+', '+s.visibility+'</small><br>'+(s.status==='draft'?"<small style='display:block'>This show is a draft, so nobody else can see it or its episodes.</small>":'')+(s.status==='published'?px('Pause','pause',s.id):px('Publish show','publish',s.id))+px('Edit','editshow',s.id)+px('Archive','archive',s.id)))+
    block('My episodes',eps,e=>{const s=stats.find(x=>x.episode_id===e.id);return card('<b>'+esc(e.title)+'</b> <small>'+e.status+(s?', '+s.plays+' listeners':'')+'</small><br>'+(e.status==='draft'?px('Publish now','release',e.id):'')+px('Edit','editep',e.id)+px('Delete','remove',e.id))})+
    card('<b>New show</b>'+field('Name',"<input id='psn' maxlength='120'>")+field('Description',"<textarea id='psd' rows='3'></textarea>")+field('Category',"<select id='psc'>"+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select>')+field('Language',"<input id='psl' value='English'>")+field('Visibility',"<select id='psv'><option value='public'>Public</option><option value='unlisted'>Unlisted</option><option value='private'>Private</option></select>")+field('Cover image',"<input id='psf' type='file' accept='image/*'>")+px('Save draft show','newshow'))+
    (shows.length?card('<b>New episode</b>'+field('Show',"<select id='pes'>"+shows.map(s=>"<option value='"+s.id+"'>"+esc(s.title)+'</option>').join('')+'</select>')+field('Title',"<input id='pet' maxlength='160'>")+field('Description',"<textarea id='ped' rows='3'></textarea>")+field('Episode number',"<input id='pen' type='number' min='1'>")+field('Audio, up to 200 MB',"<input id='pef' type='file' accept='audio/*'>")+field('Episode artwork (optional)',"<input id='pea' type='file' accept='image/*'>")+field('Schedule for later (optional)',"<input id='pew' type='datetime-local'>")+"<label><input id='pex' type='checkbox'> Explicit content</label><br><label><input id='pdl' type='checkbox'> Allow download</label><br><label><input id='per' type='checkbox'> I have the rights to distribute this audio</label><br>"+px('Publish episode','newep','publish')+px('Save as draft','newep','draft')+"<small id='pep'></small>"):'');
});

async function upload(file,kind,max){
  if(!file.type.startsWith(kind+'/'))throw new Error('Choose an '+kind+' file');
  if(file.size>max*1048576)throw new Error('The file must be under '+max+' MB');
  const {url,key}=await fn({action:'upload',type:file.type,size:file.size});
  await new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('PUT',url);x.setRequestHeader('Content-Type',file.type);
    x.upload.onprogress=e=>{const p=$('pep');if(p&&e.lengthComputable)p.textContent=' Uploading '+Math.round(e.loaded/e.total*100)+'%'};
    x.onload=()=>x.status<300?ok():no(new Error('Upload failed. Try again'));x.onerror=()=>no(new Error('Upload failed. Try again'));x.send(file)});
  await fn({action:'confirm',key});return key;
}
const length=f=>new Promise(done=>{const a=new Audio(),u=URL.createObjectURL(f),end=n=>{URL.revokeObjectURL(u);done(n)};a.onloadedmetadata=()=>end(isFinite(a.duration)?Math.round(a.duration):null);a.onerror=()=>end(null);a.src=u});
const patch=async(t,id,body,screenName)=>{await rest(t+'?id=eq.'+id,'PATCH',body);openS(screenName||'XtStudio',1)};
const edit=async(t,id)=>{const [r]=await rest(t+'?select=title,description&id=eq.'+id);const title=prompt('Title',r.title);if(title===null)return;const description=prompt('Description',r.description);if(description===null)return;await patch(t,id,{title,description})};
/* an episode is only visible when its show is published too */
const showLive=async id=>{const [s]=await rest('podcast_shows?select=title,status&id=eq.'+id);
  if(!s||s.status==='published')return '';
  if(s.status==='draft'&&confirm('Your show "'+s.title+'" is still a draft, so nobody can see this episode. Publish the show too?')){await rest('podcast_shows?id=eq.'+id,'PATCH',{status:'published'});return 'Show and episode published'}
  return 'Saved, but hidden until your show is published'};
/* show what was picked before it is uploaded */
const previews={};
document.addEventListener('change',ev=>{const i=ev.target;if(!i||!['psf','pea','pef'].includes(i.id))return;
  const old=$(i.id+'v');if(old)old.remove();if(previews[i.id])URL.revokeObjectURL(previews[i.id]);
  const f=i.files&&i.files[0];if(!f)return;
  const audio=i.id==='pef',u=previews[i.id]=URL.createObjectURL(f),box=document.createElement('div');box.id=i.id+'v';box.style.marginTop='8px';
  const m=document.createElement(audio?'audio':'img');m.src=u;
  if(audio){m.controls=true;m.style.width='100%'}else{m.alt='Cover preview';m.style.cssText='width:160px;height:160px;object-fit:cover;border-radius:14px;display:block'}
  const t=document.createElement('small'),max=audio?200:10,mb=f.size/1048576;t.style.display='block';
  t.textContent=f.name+', '+mb.toFixed(1)+' MB'+(mb>max?'. Too large, the limit is '+max+' MB':'');
  m.onerror=()=>{t.textContent=f.name+': this file cannot be previewed here'};
  box.append(m,t);i.after(box)});
const ACT={
  unsave:async id=>{await rest('podcast_episode_saves?episode_id=eq.'+id+'&user_id=eq.'+AUTH.uid(),'DELETE');openS('XtPodLibrary',1)},
  report:async id=>{const reason=prompt('Why are you reporting this episode?');if(!reason)return;await rest('podcast_reports','POST',{episode_id:id,reason});toast('Report sent')},
  prefs:async()=>{await rest('podcast_preferences?on_conflict=user_id','POST',{user_id:AUTH.uid(),in_feed:$('ppf').checked,frequency:val('ppq'),notify_new_episodes:$('ppn').checked},'resolution=merge-duplicates,return=minimal');feed.at=0;toast('Settings saved')},
  newshow:async()=>{const title=val('psn');if(title.length<3)throw new Error('Name your show');const f=$('psf').files[0];
    await rest('podcast_shows','POST',{title,slug:(title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60)||'show')+'-'+Math.random().toString(36).slice(2,8),description:val('psd'),category:val('psc'),language:val('psl')||'English',visibility:val('psv'),cover_path:f?await upload(f,'image',10):null});toast('Show saved');openS('XtStudio',1)},
  newep:async mode=>{const f=$('pef').files[0],a=$('pea').files[0],title=val('pet'),when=val('pew');if(title.length<3||!f)throw new Error('Add a title and an audio file');if(!$('per').checked)throw new Error('Confirm you have the rights to this audio');
    const body={show_id:val('pes'),title,description:val('ped'),episode_number:+val('pen')||null,explicit:$('pex').checked,allow_download:$('pdl').checked,rights_declared:true,duration_seconds:await length(f)};
    body.audio_path=await upload(f,'audio',200);if(a)body.cover_path=await upload(a,'image',10);
    const live=mode==='publish';
    if(live&&when){body.status='scheduled';body.published_at=new Date(when).toISOString()}else if(live){body.status='published';body.published_at=new Date().toISOString()}
    await rest('podcast_episodes','POST',body);
    const note=live?await showLive(body.show_id):'';
    toast(note||(!live?'Draft saved':when?'Episode scheduled':'Episode published'));openS('XtStudio',1)},
  publish:id=>patch('podcast_shows',id,{status:'published'}),pause:id=>patch('podcast_shows',id,{status:'paused'}),archive:id=>patch('podcast_shows',id,{status:'archived'}),
  release:async id=>{await rest('podcast_episodes?id=eq.'+id,'PATCH',{status:'published',published_at:new Date().toISOString()});
    const [e]=await rest('podcast_episodes?select=show_id&id=eq.'+id);toast(await showLive(e.show_id)||'Episode published');openS('XtStudio',1)},
  editshow:id=>edit('podcast_shows',id),editep:id=>edit('podcast_episodes',id),
  remove:async id=>{if(!confirm('Delete this episode?'))return;await rest('podcast_episodes?id=eq.'+id,'DELETE');openS('XtStudio',1)}
};
document.addEventListener('click',async ev=>{const el=ev.target.closest&&ev.target.closest('[data-px]');if(!el||el.disabled)return;el.disabled=true;try{await ACT[el.dataset.px](el.dataset.id)}catch(e){toast(e.message||'Something went wrong')}finally{el.disabled=false}});

/* home feed: a few podcast cards between posts, never autoplaying */
let feed={at:0,tab:null,list:[],every:0};
async function load(tab){
  feed={at:Date.now(),tab,list:[],every:0};
  const [p]=await rest('podcast_preferences?select=in_feed,frequency');
  if(p&&(!p.in_feed||p.frequency==='never'))return;
  const often=p&&p.frequency==='often';
  let eps=(await rest(live()+'&order=published_at.desc&limit=40')).filter(pub);
  const follows=(await rest('podcast_show_follows?select=show_id')).map(f=>f.show_id);
  if(tab==='Following')eps=eps.filter(e=>follows.includes(e.show.id));
  else if(tab==='Friends'){const u=AUTH.uid(),f=(await rest('friend_requests?select=sender_id,recipient_id&status=eq.accepted&or=(sender_id.eq.'+u+',recipient_id.eq.'+u+')')).map(r=>r.sender_id===u?r.recipient_id:r.sender_id);eps=eps.filter(e=>f.includes(e.show.owner_id))}
  eps.sort((a,b)=>follows.includes(b.show.id)-follows.includes(a.show.id));
  feed.list=eps.slice(0,often?3:1);feed.every=often?6:10;
}
let busy=false;
setInterval(async()=>{
  if(CUR!=='HomeFeed'||!XDB.live()||busy)return;
  const tab=typeof FT==='undefined'?'For you':FT;busy=true;
  try{
    if(feed.tab!==tab||Date.now()-feed.at>120000){document.querySelectorAll('.xt-podfeed').forEach(e=>e.remove());await load(tab)}
    const posts=[...new Set([...document.querySelectorAll('[onclick^="likeP("]')].filter(x=>!x.closest('.fsv,.rl')).map(x=>x.closest('.card')).filter(Boolean))];
    feed.list.forEach((e,i)=>{if(document.querySelector('.xt-podfeed[data-ep="'+e.id+'"]'))return;const after=posts[Math.min(posts.length-1,feed.every*i+3)];if(!after)return;
      const d=document.createElement('div');d.className='xt-podfeed';d.dataset.ep=e.id;d.innerHTML=epCard(e,px('Report','report',e.id)).replace("'>","'><small>Recommended podcast</small><br>");after.after(d)});
  }catch(e){feed.at=Date.now();feed.tab=tab}finally{busy=false}
},2000);

const sec=SEC.find(x=>x.id==='live');
if(sec){sec.t.push(['XtPodLibrary','My podcasts']);buildNav();setAct(secOf(CUR));badges()}
})();
