/* Xtrendz stories: publish to and read from the existing stories table and private story-media bucket. */
(()=>{
const AUD=[['public','Everyone'],['friends','Friends'],['followers','Followers'],['private','Only me']];
const LIMIT=120,seen=new Set();
let draft={text:'',aud:'friends',file:null,url:''},busy=false;
const oldCreate=S.CreateStory;
document.head.appendChild(Object.assign(document.createElement('script'),{src:'story-editor.js'}));

function composer(){
  const box=$('xst');if(!box)return;
  const video=draft.file&&draft.file.type.startsWith('video/');
  const prev=draft.url?(video?`<video id='xsv' src='${draft.url}' controls playsinline style='width:100%;max-height:45vh;border-radius:16px'></video><small style='display:block;color:var(--mut)'>Viewers see up to the first 2 minutes</small>`:`<img src='${draft.url}' alt='Preview' style='width:100%;max-height:45vh;object-fit:contain;border-radius:16px'>`):'';
  box.innerHTML=`${prev}<label class='sc'>${ic('camera',15)} ${draft.file?'Change':'Add'} photo or video<input id='xsf' type='file' accept='image/*,video/*' style='display:none'></label>${draft.file&&!video?`<span class='sc' id='xse'>Edit photo</span>`:''}${draft.file?`<span class='sc' id='xsx'>Remove</span>`:''}
  <div class='fld'><label>${draft.file?'Caption':'Your text'}</label><textarea id='xsb' rows='3' maxlength='2000' placeholder='Say something...'>${esc(draft.text)}</textarea></div>
  <div class='fld'><label>Audience</label><select id='xsa'>${AUD.map(([v,l])=>`<option value='${v}'${v===draft.aud?' selected':''}>${l}</option>`).join('')}</select></div>
  <button class='btn' id='xsp' style='padding:13px;width:100%'>Publish story</button>`;
  $('xsb').oninput=e=>draft.text=e.target.value;
  $('xsa').onchange=e=>draft.aud=e.target.value;
  $('xsf').onchange=e=>{const f=e.target.files[0];if(!f)return;if(!/^(image|video)\//.test(f.type))return toast('Choose a photo or video');pick(f);composer();if(f.type.startsWith('image/'))edit()};
  if($('xse'))$('xse').onclick=edit;
  if($('xsx'))$('xsx').onclick=()=>{pick(null);composer()};
  $('xsp').onclick=publish;
}
const edit=()=>window.xtEdit?xtEdit(draft.file,f=>{pick(f);composer()}):toast('The editor is still loading');
function pick(f){if(draft.url)URL.revokeObjectURL(draft.url);draft.file=f;draft.url=f?URL.createObjectURL(f):''}

async function publish(){
  if(busy)return;
  const body=draft.text.trim();
  if(!body&&!draft.file)return toast('Add some text, a photo or a video');
  busy=true;const b=$('xsp');b.disabled=true;b.textContent='Publishing...';
  try{
    const media=draft.file?await XDB.uploadFile('story-media',draft.file,'story',null,'private'):null;
    await XDB.rest('stories','POST',{owner_id:AUTH.uid(),media_id:media?media.id:null,body,audience:draft.aud},'return=minimal');
    pick(null);draft.text='';toast('Story published');
    await load().catch(e=>console.warn(e));openS('HomeFeed');
  }catch(e){toast(e.message||'Could not publish your story');b.disabled=false;b.textContent='Publish story'}
  finally{busy=false}
}
S.CreateStory=a=>{if(!XDB.live())return oldCreate(a);setTimeout(composer);return `<div id='xst'></div>`};

const ago=t=>{const m=Math.max(1,Math.round((Date.now()-new Date(t))/60000));return m<60?m+'m':Math.round(m/60)+'h'};
async function load(){
  if(!XDB.live()||CUR==='StoryViewer')return;
  const uid=AUTH.uid();
  const rows=await XDB.rest('stories?select=id,owner_id,body,media_id,created_at&status=eq.published&expires_at=gt.'+new Date().toISOString()+'&order=created_at.asc&limit=200');
  const owners=[...new Set(rows.map(r=>r.owner_id))],ids=rows.map(r=>r.media_id).filter(Boolean);
  const [people,media]=await Promise.all([
    owners.length?XDB.rest('profiles?select=id,username,display_name&id=in.('+owners.join(',')+')'):[],
    ids.length?XDB.rest('user_media?select=*&id=in.('+ids.join(',')+')'):[]]);
  const items=await Promise.all(rows.map(async r=>{
    const m=media.find(x=>x.id===r.media_id);let url='';
    if(m)try{url=await XDB.mediaUrl({bucket_id:m.bucket_id,object_path:m.object_path,visibility:'private'})}catch(e){}
    const video=m&&(/^video\//.test(m.mime_type||m.content_type||'')||/\.(mp4|webm|mov)$/i.test(m.object_path));
    return {id:r.id,owner:r.owner_id,type:!r.media_id?'text':video?'vid':'img',cap:r.body||'',t:ago(r.created_at),g:1,url,ok:1};
  }));
  const list=[{by:'You',own:1,items:items.filter(i=>i.owner===uid)}];
  owners.filter(o=>o!==uid).forEach(o=>{const p=people.find(x=>x.id===o)||{};list.push({by:p.display_name||p.username||'Someone',items:items.filter(i=>i.owner===o)})});
  STORIES.splice(0,STORIES.length,...list);
}
const current=()=>STORIES[SV.u]&&STORIES[SV.u].items[SV.i];

/* reactions are saved for the story owner to see; one per person per story */
const oldReact=window.svReact;
window.svReact=async emoji=>{
  const it=current();if(!it||!it.id||!XDB.live())return oldReact(emoji);
  try{await XDB.rest('story_reactions?on_conflict=story_id,user_id','POST',{story_id:it.id,user_id:AUTH.uid(),emoji},'resolution=merge-duplicates,return=minimal');toast('Reaction sent '+emoji)}
  catch(e){toast(e.message||'Could not send your reaction')}
};

/* owner: who watched and who reacted */
async function activity(it,foot){
  const [views,reacts]=await Promise.all([
    XDB.rest('story_views?select=viewer_id&story_id=eq.'+it.id),
    XDB.rest('story_reactions?select=user_id,emoji&story_id=eq.'+it.id)]);
  if(!foot.isConnected)return;
  const viewers=views.filter(v=>v.viewer_id!==AUTH.uid()).map(v=>v.viewer_id);
  const ids=[...new Set([...viewers,...reacts.map(r=>r.user_id)])];
  const head=document.createElement('button');head.className='btn';head.style.cssText='width:100%;padding:12px';
  head.textContent='👁 '+ids.length+(ids.length===1?' view':' views')+' · '+reacts.length+(reacts.length===1?' reaction':' reactions');
  head.onclick=async()=>{
    SV.paused=1;
    const people=ids.length?await XDB.rest('profiles?select=id,username,display_name&id=in.('+ids.join(',')+')'):[];
    const box=document.createElement('div');box.style.cssText='max-height:35vh;overflow-y:auto;padding:8px';
    box.textContent=ids.length?'':'No views yet';
    ids.forEach(id=>{const p=people.find(x=>x.id===id)||{},r=reacts.find(x=>x.user_id===id),line=document.createElement('p');line.textContent=(p.display_name||p.username||'Someone')+(r?'  '+r.emoji:'');box.appendChild(line)});
    foot.replaceChildren(head,box);head.onclick=()=>{box.remove();SV.paused=0;activity(it,foot)};
  };
  foot.replaceChildren(head);
}

/* real photo or video behind the caption, view counting, and activity for your own stories */
const draw=window.svDraw;
window.svDraw=()=>{
  const old=document.querySelector('#svx .fsm video'),time=old&&old.dataset.id===String((current()||{}).id)?old.currentTime:0;
  draw();
  const it=current(),frame=document.querySelector('#svx .fsm');
  if(!it||!it.id||SV.load||!frame)return;
  if(it.url){
    const m=document.createElement(it.type==='vid'?'video':'img');
    m.src=it.url;m.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none';
    frame.prepend(m);
    if(it.type==='vid'){m.dataset.id=it.id;m.playsInline=true;m.muted=!!SV.muted;m.currentTime=time;m.play().catch(()=>{m.muted=true;m.play().catch(()=>{})})}
    const cap=frame.querySelector('.scap');if(cap)cap.style.position='relative';
  }
  if(STORIES[SV.u].own){const foot=document.querySelector('#svx .fsf');if(foot){foot.textContent='';activity(it,foot).catch(e=>console.warn(e))}}
  else if(!seen.has(it.id)&&XDB.live()){
    seen.add(it.id);
    XDB.rest('story_views?on_conflict=story_id,viewer_id','POST',{story_id:it.id,viewer_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal').catch(e=>{seen.delete(it.id);console.warn(e)});
  }
};

/* videos follow their own length, stopping at 2 minutes */
const timer=window.svTick;
window.svTick=()=>{
  const it=current();if(!it||it.type!=='vid'||!it.url)return timer();
  clearInterval(STT);
  STT=setInterval(()=>{
    const v=document.querySelector('#svx .fsm video');if(!v||SV.load||SV.err)return;
    if(SV.paused){v.pause();return}
    if(v.paused&&!v.ended)v.play().catch(()=>{});
    const end=Math.min(v.duration||LIMIT,LIMIT);
    SV.p=v.currentTime/end*100;const bar=$('sg'+SV.i);if(bar)bar.style.width=Math.min(SV.p,100)+'%';
    if(v.ended||v.currentTime>=end)svNext();
  },100);
};
const tick=()=>load().catch(e=>console.warn(e));
setTimeout(tick,1500);setInterval(tick,60000);
})();
