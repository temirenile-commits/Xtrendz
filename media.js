/* Xtrendz media: one source of truth for post and Reel media, plus saved comments. Load after the other scripts.
   Records used: posts.is_reel, post_media -> user_media -> storage (private, signed links).
   A video's poster is an image in post_media with sort_order = POSTER + the video's sort_order. */
(()=>{
const POSTER=1000,MAX=50*1024*1024,enc=encodeURIComponent;
const rest=(p,m,b)=>XDB.rest(p,m||'GET',b,m&&m!=='GET'?'return=minimal':undefined);
const att=s=>esc(String(s==null?'':s)).replace(/'/g,'&#39;').replace(/"/g,'&quot;');
const kindOf=mime=>String(mime).startsWith('video/')?'vid':String(mime).startsWith('audio/')?'aud':'img';
const fail=e=>toast((e&&e.message)||'Something went wrong');

/* ---- reading: every screen gets its media from here ---- */
const COLS='id,author_id,body,audience,created_at,author_username,author_display_name,author_avatar_url,anonymous_mode,anonymous_group_name,is_reel,media';
const sign=async m=>{try{return await XDB.mediaUrl(m)}catch(e){return ''}};
async function hydrate(rows){
  if(!rows.length)return [];
  const inn='in.('+rows.map(r=>r.id).join(',')+')',mine=AUTH.uid();
  const [likes,comments,links]=await Promise.all([
    rest('post_likes?select=post_id,user_id&post_id='+inn+'&limit=1000'),
    rest('comments?select=post_id&post_id='+inn+'&status=eq.published&limit=1000'),
    rest('post_media?select=post_id,media_id,sort_order&post_id='+inn+'&limit=1000')]);
  const order={};links.forEach(l=>order[l.post_id+l.media_id]=l.sort_order);
  return Promise.all(rows.map(async r=>{
    const all=(Array.isArray(r.media)?r.media:[]).map(x=>Object.assign({},x,{sort:order[r.id+x.media_id]||0}));
    await Promise.all(all.map(async x=>{x.url=await sign(x)}));
    const items=all.filter(x=>x.sort<POSTER).sort((a,b)=>a.sort-b.sort).map(x=>{
      const p=all.find(y=>y.sort===POSTER+x.sort);
      return {kind:kindOf(x.mime_type),url:x.url,raw:x,poster:p?p.url:'',posterRaw:p||null}});
    const f=items[0],anon=!!r.anonymous_mode&&r.anonymous_mode!=='none';
    return {id:r.id,dbid:r.id,by:r.author_display_name||'Anonymous',username:r.author_username||'anonymous',avatar:r.author_avatar_url||'',
      own:r.author_id===mine,vf:0,tm:timeAgo(r.created_at),aud:String(r.audience||'public').replace(/^./,c=>c.toUpperCase()),tx:r.body||'',
      anonymous:anon,isReel:!!r.is_reel,items,m:f?{t:f.kind==='vid'?'vid':'img',r:f.kind==='vid'?'16/9':'4/5',g:0,url:f.url,d:''}:null,
      lk:likes.filter(x=>x.post_id===r.id).length,liked:likes.some(x=>x.post_id===r.id&&x.user_id===mine),
      cm:comments.filter(x=>x.post_id===r.id).length,rp:0};
  }));
}
const feed=q=>rest('feed_posts?select='+COLS+'&status=eq.published&'+q);
XDB.loadFeed=async()=>{
  const [posts,reels]=await Promise.all([feed('is_reel=eq.false&order=created_at.desc&limit=50'),feed('is_reel=eq.true&order=created_at.desc&limit=50')]);
  const list=await hydrate(posts.concat(reels));
  POSTS.splice(0,POSTS.length,...list);
};
async function loadOne(id){
  const p=(await hydrate(await feed('id=eq.'+enc(id))))[0];
  if(p){const i=POSTS.findIndex(x=>x.id===p.id);if(i<0)POSTS.push(p);else POSTS[i]=p}
  return p;
}
/* Reels stay out of the home collection */
const homePosts=window.posts;
window.posts=()=>homePosts().filter(p=>!p.isReel);

/* ---- drawing ---- */
const box='max-width:100%;border-radius:14px;display:block;margin:0 auto';
function tag(p,i,it,style,extra){
  const d="data-p='"+att(p.id)+"' data-i='"+i+"' onerror='xtMediaError(this)'";
  if(!it.url)return lost(p.id);
  if(it.kind==='img')return "<img class='xm' "+d+" src='"+att(it.url)+"' alt='Post photo' style='"+style+"' "+(extra||'')+">";
  if(it.kind==='aud')return "<audio class='xm' "+d+" src='"+att(it.url)+"' controls preload='metadata' style='width:100%'></audio>";
  return "<video class='xm' "+d+" src='"+att(it.url)+(it.poster?"' poster='"+att(it.poster):'#t=0.1')+"' playsinline preload='metadata' style='"+style+"' "+(extra||'')+"></video>";
}
const lost=id=>"<div class='pm err' style='aspect-ratio:16/9'>"+ic('x',22)+"<b>Could not load media</b><button class='fol' onclick='event.stopPropagation();xtReload("+qid(id)+")'>Retry</button></div>";
/* an expired or refused link: sign it once more before showing an error */
window.xtMediaError=async el=>{
  const p=P(el.dataset.p),it=p&&p.items[el.dataset.i];
  if(!it||el.dataset.again){el.outerHTML=lost(el.dataset.p);return}
  el.dataset.again=1;
  try{
    const key=it.raw.bucket_id+'/'+it.raw.object_path.split('/').map(enc).join('/');
    const r=await fetch(SB.url+'/storage/v1/object/sign/'+key,{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:'{"expiresIn":3600}'});
    const d=await r.json();if(!r.ok||!d.signedURL)throw 0;
    it.url=SB.url+'/storage/v1'+d.signedURL;el.src=it.url;
  }catch(e){el.outerHTML=lost(el.dataset.p)}
};
window.xtReload=async id=>{try{await loadOne(id);if(CUR==='HomeFeed')feedR();else if(CUR==='Comments')cpTop(id);else if(CUR==='ReelsFeed')rl()}catch(e){fail(e)}};

const inline=(p,open)=>(p.items||[]).map((it,i)=>{
  const style=box+';width:auto;max-height:480px';
  if(it.kind==='vid'&&p.isReel)return "<div class='pm' style='cursor:pointer' onclick='openPostReel("+qid(p.id)+")'>"+tag(p,i,it,style+';pointer-events:none')+"<div class='pbt'>"+ic('play',26)+"</div></div>";
  if(it.kind==='vid')return "<div style='margin:6px 0'>"+tag(p,i,it,style,'controls')+"</div>";
  return "<div style='margin:6px 0;cursor:pointer' onclick='"+open+"'>"+tag(p,i,it,style)+"</div>";
}).join('');
const viewer=p=>p.isReel?'openPostReel('+qid(p.id)+')':'openS("MediaViewer",0,'+qid(p.id)+')';
window.mediaH=p=>inline(p,viewer(p));
window.cpMedia=p=>inline(p,viewer(p));

S.MediaViewer=id=>{
  const p=P(id);if(!p||!p.items.length)return emptyH('This media is not available');
  setTimeout(()=>fsShow("<div class='fsv'><div class='fsh'><span class='cb s' onclick='back()'>"+ic('back',20)+"</span><b>"+esc(p.by)+"</b></div><div class='fsm' style='overflow:auto;display:block'>"+
    p.items.map((it,i)=>tag(p,i,it,box+';width:100%;height:'+(p.items.length>1?'auto':'100%')+';object-fit:contain',it.kind==='vid'?'controls':'')).join('')+
    "</div><div class='fsf'><p>"+lkf(p.tx)+"</p><div class='acts' style='color:#fff'><span onclick='likeP("+qid(p.id)+")'>"+ic('heart',22)+"</span><span onclick='openS(\"Comments\",0,"+qid(p.id)+")'>"+ic('comment',22)+"</span><span onclick='sharePost("+qid(p.id)+")'>"+ic('share',22)+"</span></div></div></div>"));
  return '';
};

/* menus on the post page wrote ids without quotes, which broke them */
const quote=(root,id)=>root.querySelectorAll('[onclick]').forEach(e=>{const a=e.getAttribute('onclick');if(a.includes(id)&&!a.includes(qid(id)))e.setAttribute('onclick',a.split(id).join(qid(id)))});
const menu=window.pm;
window.pm=id=>{menu(id);const e=$('pmn'+id);if(e)quote(e,String(id))};
const head=window.cpostH;
window.cpostH=p=>{const t=document.createElement('div');t.innerHTML=head(p);quote(t,String(p.id));return t.innerHTML};

/* ---- comments: saved to and read from the database ---- */
async function loadComments(id){
  const uid=AUTH.uid();
  const rows=await rest('comments?select=id,author_id,parent_comment_id,body,created_at,author:profiles!comments_author_id_fkey(username,display_name)&post_id=eq.'+enc(id)+'&status=eq.published&order=created_at.asc&limit=500');
  const likes=rows.length?await rest('comment_likes?select=comment_id,user_id&comment_id=in.('+rows.map(r=>r.id).join(',')+')&limit=2000'):[];
  const all={},top=[];
  rows.forEach(r=>{const l=likes.filter(x=>x.comment_id===r.id),on=l.some(x=>x.user_id===uid),a=r.author||{};
    all[r.id]={cid:r.id,parent:r.parent_comment_id,by:r.author_id===uid?'You':a.display_name||a.username||'Someone',t:r.body,tm:timeAgo(r.created_at),on,lk:l.length-(on?1:0),r:[]}});
  rows.forEach(r=>{const c=all[r.id];let up=all[c.parent];while(up&&all[up.parent])up=all[up.parent];(up?up.r:top).push(c)});
  CMT[id]=top;const p=P(id);if(p){p.cm=rows.length;cpCnt(id)}
  if($('cmx'))cmR(id);
}
const comments=S.Comments;
S.Comments=id=>{
  id=String(id);
  if(!XDB.live())return comments(id);
  if(!P(id)){
    /* never fall back to a different post */
    loadOne(id).then(p=>{if(CUR!=='Comments')return;if(p)openS('Comments',1,id);else{const e=$('xtwait');if(e)e.textContent='This post is not available'}}).catch(fail);
    return "<div class='glass card' id='xtwait' style='text-align:center'>Loading post...</div>";
  }
  const h=comments(id);setTimeout(()=>loadComments(id).catch(fail),30);return h;
};
const addLocal=window.cmAdd;
let sending=false;
window.cmAdd=async id=>{
  id=String(id);if(!XDB.live())return addLocal(id);
  const x=$('cmi'),v=x.value.trim();if(!v)return toast('Write a comment first');
  if(sending)return;sending=true;
  const to=CRP!=null&&CMT[id][CRP]?CMT[id][CRP].cid:null;
  try{
    await rest('comments','POST',{post_id:id,author_id:AUTH.uid(),body:v,parent_comment_id:to,status:'published'});
    x.value='';CRP=null;const c=$('crp');if(c)c.innerHTML='';x.placeholder='Write a comment...';
    await loadComments(id);
  }catch(e){fail(e)}finally{sending=false}
};
const likeLocal=window.cmLike;
window.cmLike=async(id,i,k)=>{
  const c=k<0?CMT[id][i]:CMT[id][i].r[k];likeLocal(id,i,k);if(!XDB.live()||!c.cid)return;
  try{if(c.on)await rest('comment_likes','POST',{comment_id:c.cid,user_id:AUTH.uid()});
    else await rest('comment_likes?comment_id=eq.'+enc(c.cid)+'&user_id=eq.'+enc(AUTH.uid()),'DELETE')}
  catch(e){c.on=!c.on;cmR(id);fail(e)}
};
const delLocal=window.cmDel;
window.cmDel=async(id,i,k)=>{
  const c=k<0?CMT[id][i]:CMT[id][i].r[k];if(!XDB.live()||!c.cid)return delLocal(id,i,k);
  if(!confirm('Delete this comment?'))return;
  try{await rest('comments?id=eq.'+enc(c.cid),'DELETE');await loadComments(id)}catch(e){fail(e)}
};

/* a Reel is a post, so its comments are the post's saved comments */
const reelLocal=S.ReelComments;
S.ReelComments=i=>{const r=RLS[Number(i)||0];return r&&r.pid?S.Comments(r.pid):reelLocal(i)};
/* ---- Reels ---- */
let target=null,watch=null;
window.openPostReel=id=>{target=String(id);RT2='For you';openS('ReelsFeed')};
window.rLoad=async()=>{
  RLD='loading';rl();
  try{
    if(XDB.live()){await XDB.loadFeed();if(target&&!P(target))await loadOne(target)}
    RLS.length=0;
    POSTS.filter(p=>p.isReel&&!p.hid).forEach(p=>{p.rl=RLS.length;RLS.push({pid:p.id,by:p.by,u:String(p.username),avatar:p.avatar,anon:p.anonymous,cap:p.tx,
      tags:(p.tx.match(/#\w+/g)||[]).slice(0,3),au:'Original sound \u00b7 '+p.by,lk:p.lk-(p.liked?1:0),liked:p.liked,cm:p.cm,rp:0,sv:p.sv})});
    RLD='ok';
  }catch(e){RLD='error'}
  rl();
};
const face=r=>/^https:\/\/[^"'()\s\\]+$/.test(r.avatar||'')?"center/cover no-repeat url(\""+r.avatar+"\")":g(1);
const side=r=>[['heart',r.liked,fnum(r.lk+(r.liked?1:0)),'liked'],['comment',0,fnum(r.cm),''],['repost',r.rpd,fnum(r.rp+(r.rpd?1:0)),'rpd'],['share',0,'Share',''],['mark',r.sv,'Save','sv'],['more',0,'','']]
  .map(([k,on,l,a])=>"<div class='ra'><div class='"+(on?'on':'')+"' onclick='"+(a?'rAct('+r.i+',"'+a+'")':k==='comment'?'openS("ReelComments",0,'+r.i+')':k==='share'?'sharePost('+qid(r.pid)+')':'rMore('+r.i+')')+"'>"+ic(k,22)+"</div><small>"+l+"</small></div>").join('');
function body(r){
  const p=P(r.pid),items=p.items;
  if(!items.length)return "<div style='position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:70px 64px 130px 24px;text-align:center;font-size:22px;font-weight:600;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere'>"+esc(p.tx)+"</div>";
  const fill='width:100%;height:100%;object-fit:contain';
  if(items[0].kind==='vid')return tag(p,0,items[0],fill,'loop'+(RM?' muted':''))+"<div class='rpi' id='rpi"+r.i+"'>"+ic('play',34)+"</div>";
  if(items.length===1)return tag(p,0,items[0],fill);
  return "<div style='display:flex;overflow-x:auto;scroll-snap-type:x mandatory;height:100%'>"+items.map((it,i)=>"<div style='flex:0 0 100%;scroll-snap-align:center;height:100%;display:flex;align-items:center'>"+tag(p,i,it,fill)+"</div>").join('')+"</div><span class='rph'>"+items.length+" photos</span>";
}
const card=r=>{const textOnly=!P(r.pid).items.length;return "<section class='rl' data-i='"+r.i+"'><div class='rv' style='background:"+g(r.i)+"' onclick='rTap("+r.i+")'>"+body(r)+"</div>"+
  "<div class='rmute' onclick='xtMute()' aria-label='Mute'>"+ic('vol',18)+(RM?"<s class='sl'></s>":'')+"</div><div class='rside'>"+side(r)+"</div>"+
  "<div class='rinfo'><div class='ru'><div class='av' style='width:28px;height:28px;background:"+att(face(r))+"'></div><b class='ell'"+(r.anon?'':" onclick='person("+att(qid(r.by))+")'")+">"+esc(r.anon?r.by:'@'+r.u)+"</b></div>"+
  (textOnly?'':"<p class='rcap"+(r.ex?'':' cl')+"'>"+esc(r.cap)+"</p>"+(r.cap.length>70?"<small class='tag' onclick='RLS["+r.i+"].ex=!RLS["+r.i+"].ex;rl()'>"+(r.ex?'less':'more')+"</small>":''))+
  "<div class='rtg'>"+r.tags.map(t=>"<span class='tag' onclick='tagSearch("+att(qid(t))+")'>"+esc(t)+"</span>").join(' ')+"</div></div><div id='rmn"+r.i+"'></div></section>"};
window.rl=()=>{
  const e=$('rfx');if(!e)return;const top=e.scrollTop;
  if(RLD==='loading'){e.innerHTML="<section class='rl'><div class='skl' style='position:absolute;inset:0'></div><i class='spn big'></i></section>";return}
  if(RLD==='error'){e.innerHTML="<section class='rl'><div class='rerr'><b>Could not load reels</b><button class='fol' onclick='rLoad()'>Retry</button></div></section>";return}
  const a=rlist().filter(r=>P(r.pid));
  if(target){const k=a.findIndex(r=>r.pid===target);if(k>0)a.unshift(a.splice(k,1)[0])}
  e.innerHTML=a.length?a.map(card).join(''):"<section class='rl'><div class='rerr'><b>No reels here yet</b><small>"+(RT2==='Following'?'Follow creators to see their reels.':RT2==='Friends'?'No reels from friends yet.':'Publish the first one from Create.')+"</small></div></section>";
  e.scrollTop=top;
  if(watch)watch.disconnect();
  watch=new IntersectionObserver(es=>es.forEach(x=>{const on=x.intersectionRatio>.6,v=x.target.querySelector('video');x.target.classList.toggle('cur',on);
    if(!v)return;if(on&&!x.target.classList.contains('pz'))v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})});else v.pause()}),{root:e,threshold:[0,.6]});
  e.querySelectorAll('.rl').forEach(x=>watch.observe(x));
};
window.xtMute=()=>{RM=!RM;document.querySelectorAll('#rfx video').forEach(v=>v.muted=!!RM);document.querySelectorAll('#rfx .rmute').forEach(m=>m.innerHTML=ic('vol',18)+(RM?"<s class='sl'></s>":''))};
window.rTap=i=>{const c=document.querySelector('.rl[data-i="'+i+'"]'),v=c&&c.querySelector('video');if(!v)return;
  if(v.paused){c.classList.remove('pz');v.play().catch(()=>{})}else{c.classList.add('pz');v.pause()}
  const b=$('rpi'+i);if(b)b.innerHTML=ic(v.paused?'play':'pause',34)};
/* update the buttons only, so a playing video is not restarted */
window.rAct=async(i,k)=>{
  const r=RLS[i];
  if(k==='liked')await likeP(r.pid);else if(k==='sv')await saveP(r.pid);else r.rpd=!r.rpd;
  const p=P(r.pid);if(p){r.liked=p.liked;r.sv=p.sv}
  const s=document.querySelector('.rl[data-i="'+i+'"] .rside');if(s){r.i=i;s.innerHTML=side(r)}
};

/* ---- composer ---- */
let files=[],reel=false,publishing=false,swap=-1;
async function sniff(f){
  const b=new Uint8Array(await f.slice(0,16).arrayBuffer()),s=String.fromCharCode(...b),hex=[...b.slice(0,4)].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(hex.startsWith('ffd8ff'))return 'image/jpeg';
  if(hex==='89504e47')return 'image/png';
  if(s.startsWith('GIF8'))return 'image/gif';
  if(s.startsWith('RIFF'))return s.slice(8,12)==='WEBP'?'image/webp':s.slice(8,12)==='WAVE'?'audio/wav':'';
  if(hex==='1a45dfa3')return f.type.startsWith('audio/')?'audio/webm':'video/webm';
  if(s.slice(4,8)==='ftyp'){const br=s.slice(8,12);if(/^(heic|heix|mif1|avif)/.test(br))return br==='avif'?'image/avif':'image/heic';
    return /^M4A/.test(br)||f.type.startsWith('audio/')?'audio/mp4':br==='qt  '?'video/quicktime':'video/mp4'}
  if(s.startsWith('OggS'))return 'audio/ogg';
  if(s.startsWith('ID3')||(b[0]===255&&(b[1]&224)===224))return 'audio/mpeg';
  return '';
}
const hasVideo=()=>files.some(x=>x.kind==='vid');
const form=mode=>{
  reel=mode;files.forEach(x=>URL.revokeObjectURL(x.local));files=[];publishing=false;
  return "<div class='fld'><label>"+(mode?'Reel text or caption':'Post')+"</label><textarea id='cpt' rows='4' maxlength='10000' placeholder='What is happening?'></textarea></div>"+
  "<div class='fld'><label>Audience</label><select id='cpa'><option value='public'>Public</option><option value='followers'>Followers</option><option value='friends'>Friends</option></select></div>"+
  "<div class='fld'><label>Identity</label><select id='cpm' onchange='$(\"cpg\").style.display=this.value==\"group_anonymous\"?\"block\":\"none\"'><option value='none'>Post as me</option><option value='anonymous'>Anonymous</option><option value='group_anonymous'>Anonymous group</option></select><input id='cpg' style='display:none;margin-top:8px' placeholder='Group label (for example, Campus group)'></div>"+
  "<div class='fld'><label class='sc' for='cpf'>"+ic('camera',15)+(mode?' Add a video or photos':' Add photos, video, or audio')+"</label><input id='cpf' type='file' accept='"+(mode?'image/*,video/*':'image/*,video/*,audio/*')+"' multiple onchange='cpFilesR()' style='display:none'><div id='cpfl'></div></div>"+
  (mode?'':window.xtPollField?xtPollField():'')+
  "<small id='cpn' style='display:block;color:var(--mut)'></small><button class='btn' id='cpb' style='padding:13px;width:100%;margin-top:12px' onclick='cpPub()'>"+(mode?'Publish Reel':'Publish')+"</button>";
};
S.CreatePost=id=>{
  const html=form(false);
  if(!id)return html;
  const quoteId=String(id);
  let out=html.replace("<div class='fld'><label>Post</label>","<div class='fld xtquote-commentary'><label>Your thoughts</label>");
  out=out.replace("</div><div class='fld'><label>Audience</label>","</div>"+(window.xtQuoteCardHTML?window.xtQuoteCardHTML(quoteId):'')+`<input type='hidden' id='xtQuoteId' value='${String(quoteId).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]))}'><div class='fld'><label>Audience</label>`);
  out=out.replace("onclick='cpPub()'>Publish</button>","onclick='cpPub()'>Publish Quote</button>");
  return out;
};
S.CreateReel=()=>form(true);
function previews(){
  const e=$('cpfl');if(!e)return;
  e.innerHTML=files.map((x,i)=>"<div class='glass card' style='margin:8px 0;padding:8px'>"+
    (x.kind==='img'?"<img src='"+x.local+"' alt='Selected photo' style='"+box+";max-height:200px'>":
     x.kind==='vid'?"<div style='position:relative'><video src='"+x.local+"#t=0.1' muted playsinline preload='metadata' style='"+box+";max-height:200px'></video><div class='pbt' style='pointer-events:none'>"+ic('play',24)+"</div></div>":
     "<audio src='"+x.local+"' controls style='width:100%'></audio>")+
    "<div style='text-align:center;margin-top:6px'><span class='sc' onclick='xtReplace("+i+")'>Replace</span><span class='sc' onclick='xtRemove("+i+")'>Remove</span></div></div>").join('');
  const n=$('cpn'),b=$('cpb'),asReel=reel||hasVideo();
  if(n)n.textContent=!reel&&hasVideo()?'A video is published as a Reel. Your caption is kept.':'';
  if(b&&!publishing)b.textContent=asReel?'Publish Reel':'Publish';
}
async function accept(f){
  const mime=await sniff(f);
  if(!mime||kindOf(mime)==='img'&&/heic/.test(mime))return toast('That file type is not supported. Use JPG, PNG, WebP, GIF, MP4 or WebM'),null;
  if(f.size>MAX)return toast('Each file must be under 50 MB'),null;
  if(reel&&kindOf(mime)==='aud')return toast('A Reel takes a video or photos'),null;
  return {file:new File([f],f.name,{type:mime}),kind:kindOf(mime),local:URL.createObjectURL(f)};
}
window.cpFilesR=async()=>{
  const input=$('cpf'),picked=[...input.files],at=swap;swap=-1;input.value='';
  for(const f of picked){
    const x=await accept(f);if(!x)continue;
    const others=files.filter((_,i)=>i!==at);
    if(others.length&&(x.kind==='vid'||others.some(o=>o.kind==='vid'))){toast('A video is posted on its own. Remove the other files first');continue}
    if(at>=0&&files[at]){URL.revokeObjectURL(files[at].local);files[at]=x;break}
    files.push(x);
  }
  previews();
};
window.xtReplace=i=>{swap=i;$('cpf').click()};
window.xtRemove=i=>{URL.revokeObjectURL(files[i].local);files.splice(i,1);previews()};

/* a still from the video, or null if this browser cannot decode it */
function still(url){return new Promise(done=>{
  const v=document.createElement('video');let over=false;const end=x=>{if(!over){over=true;done(x)}};
  v.muted=true;v.playsInline=true;v.preload='auto';
  v.onloadeddata=()=>{v.currentTime=Math.min(1,(v.duration||2)/2)||0.1};
  v.onseeked=()=>{if(!v.videoWidth)return end(null);const s=Math.min(1,720/v.videoWidth),c=document.createElement('canvas');c.width=v.videoWidth*s;c.height=v.videoHeight*s;
    c.getContext('2d').drawImage(v,0,0,c.width,c.height);c.toBlob(b=>end(b&&new File([b],'poster.jpg',{type:'image/jpeg'})),'image/jpeg',.8)};
  v.onerror=()=>end(null);setTimeout(()=>end(null),8000);v.src=url;
})}
function send(path,file,progress){return new Promise((ok,no)=>{
  const x=new XMLHttpRequest();x.open('POST',SB.url+'/storage/v1/object/post-media/'+path);
  x.setRequestHeader('apikey',SB.anonKey);x.setRequestHeader('Authorization','Bearer '+apiTok());x.setRequestHeader('Content-Type',file.type);
  x.upload.onprogress=e=>e.lengthComputable&&progress(Math.round(e.loaded/e.total*100));
  x.onload=()=>x.status<300?ok():no(new Error('Upload failed ('+x.status+')'));x.onerror=()=>no(new Error('Upload failed. Check your connection'));x.send(file);
})}
async function put(postId,file,sort,made,progress){
  const uid=AUTH.uid(),ext=file.type.split('/')[1].replace('quicktime','mov').replace('jpeg','jpg'),path=uid+'/post/'+newIdem()+'.'+ext;
  await send(path,file,progress);made.paths.push(path);
  const [m]=await XDB.rest('user_media','POST',{owner_id:uid,bucket_id:'post-media',object_path:path,feature:'post',related_id:postId,visibility:'private',mime_type:file.type,byte_size:file.size});
  made.media.push(m.id);
  await rest('post_media','POST',{post_id:postId,media_id:m.id,sort_order:sort});
}
async function undo(postId,made){
  const quiet=p=>p.catch(()=>{});
  await quiet(rest('posts?id=eq.'+enc(postId),'DELETE'));
  for(const id of made.media)await quiet(rest('user_media?id=eq.'+enc(id),'DELETE'));
  if(made.paths.length)await quiet(fetch(SB.url+'/storage/v1/object/post-media',{method:'DELETE',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({prefixes:made.paths})}));
}
window.cpPub=async()=>{
  if(publishing)return;
  const t=$('cpt').value.trim(),aud=$('cpa').value,mode=$('cpm').value,group=$('cpg').value.trim()||null,asReel=reel||hasVideo(),b=$('cpb');
  if(!t&&!files.length)return toast('Write something or choose media first');
  let poll=null;try{poll=window.xtPollValue?xtPollValue():null}catch(e){return toast(e.message)}
  if(poll&&!t)return toast('Write your poll question in the post');
  if(mode==='group_anonymous'&&!group)return toast('Add a group label for an anonymous group post');
  if(!XDB.live())return toast('Sign in to publish and upload media');
  publishing=true;b.disabled=true;b.textContent='Publishing...';
  let row=null;const made={media:[],paths:[]};
  try{
    const quoteId=$('xtQuoteId')&&$('xtQuoteId').value||null;
    row=(await XDB.createPost(t,aud,{status:'processing',anonymous_mode:mode,anonymous_group_name:group,is_reel:asReel,quoted_post_id:quoteId}))[0];
    if(!row)throw new Error('The post could not be created');
    for(let i=0;i<files.length;i++){
      const x=files[i],label='Uploading '+(files.length>1?(i+1)+' of '+files.length+' ':'');
      await put(row.id,x.file,i,made,n=>b.textContent=label+n+'%');
      if(x.kind==='vid'){
        b.textContent='Creating preview...';
        const s=await still(x.local);
        if(s)await put(row.id,s,POSTER+i,made,()=>{});else toast('No preview picture could be made for this video');
      }
    }
    if(poll)await XDB.rest('rpc/post_poll_create','POST',{p_post:row.id,p_options:poll.options,p_multi:poll.multi});
    await rest('posts?id=eq.'+enc(row.id),'PATCH',{status:'published'});
  }catch(e){
    if(row)await undo(row.id,made);
    publishing=false;b.disabled=false;b.textContent=asReel?'Publish Reel':'Publish';
    const n=$('cpn');if(n)n.textContent=(e.message||'Could not publish')+'. Your text and files are still here.';
    return fail(e);
  }
  publishing=false;files.forEach(x=>URL.revokeObjectURL(x.local));files=[];
  toast(asReel?'Reel published':'Post published');
  try{await XDB.loadFeed();FEEDST='ok';FT='For you'}catch(e){}
  if(asReel)openPostReel(row.id);else openS('HomeFeed');
};
/* The first feed load can start before this file arrives. The old loader hands over to this one if it
   finishes late (see test-mode.sh), and this reload covers the case where it already finished. */
window.xtLoadFeed=XDB.loadFeed;
if(XDB.live())XDB.loadFeed().then(()=>{FEEDST='ok';if(CUR==='HomeFeed')feedR()}).catch(()=>{});
})();
