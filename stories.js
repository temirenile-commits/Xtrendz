/* Xtrendz stories: publish to and read from the existing stories table and private story-media bucket. */
(()=>{
const AUD=[['public','Everyone'],['friends','Friends'],['followers','Followers'],['private','Only me']];
let draft={text:'',aud:'friends',file:null,url:''},busy=false;
const oldCreate=S.CreateStory;

function composer(){
  const box=$('xst');if(!box)return;
  const video=draft.file&&draft.file.type.startsWith('video/');
  const prev=draft.url?(video?`<video src='${draft.url}' controls playsinline style='width:100%;max-height:45vh;border-radius:16px'></video>`:`<img src='${draft.url}' alt='Preview' style='width:100%;max-height:45vh;object-fit:contain;border-radius:16px'>`):'';
  box.innerHTML=`${prev}<label class='sc'>${ic('camera',15)} ${draft.file?'Change':'Add'} photo or video<input id='xsf' type='file' accept='image/*,video/*' style='display:none'></label>${draft.file?`<span class='sc' id='xsx'>Remove</span>`:''}
  <div class='fld'><label>${draft.file?'Caption':'Your text'}</label><textarea id='xsb' rows='3' maxlength='2000' placeholder='Say something...'>${esc(draft.text)}</textarea></div>
  <div class='fld'><label>Audience</label><select id='xsa'>${AUD.map(([v,l])=>`<option value='${v}'${v===draft.aud?' selected':''}>${l}</option>`).join('')}</select></div>
  <button class='btn' id='xsp' style='padding:13px;width:100%'>Publish story</button>`;
  $('xsb').oninput=e=>draft.text=e.target.value;
  $('xsa').onchange=e=>draft.aud=e.target.value;
  $('xsf').onchange=e=>{const f=e.target.files[0];if(!f)return;if(!/^(image|video)\//.test(f.type))return toast('Choose a photo or video');pick(f);composer()};
  if($('xsx'))$('xsx').onclick=()=>{pick(null);composer()};
  $('xsp').onclick=publish;
}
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
    return {owner:r.owner_id,type:!r.media_id?'text':video?'vid':'img',cap:r.body||'',t:ago(r.created_at),g:1,url,ok:1};
  }));
  const list=[{by:'You',own:1,items:items.filter(i=>i.owner===uid)}];
  owners.filter(o=>o!==uid).forEach(o=>{const p=people.find(x=>x.id===o)||{};list.push({by:p.display_name||p.username||'Someone',items:items.filter(i=>i.owner===o)})});
  STORIES.splice(0,STORIES.length,...list);
}

/* put the real photo or video behind the caption */
const draw=window.svDraw;
window.svDraw=()=>{
  draw();
  const it=STORIES[SV.u]&&STORIES[SV.u].items[SV.i],frame=document.querySelector('#svx .fsm');
  if(!it||!it.url||SV.load||!frame)return;
  const m=document.createElement(it.type==='vid'?'video':'img');
  m.src=it.url;m.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none';
  if(it.type==='vid'){m.autoplay=true;m.playsInline=true;m.muted=!!SV.muted}
  frame.prepend(m);
  const cap=frame.querySelector('.scap');if(cap)cap.style.position='relative';
};
const tick=()=>load().catch(e=>console.warn(e));
setTimeout(tick,1500);setInterval(tick,60000);
})();
