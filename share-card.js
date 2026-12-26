/* Share a post or reel as a picture card (on a plain background) to a story, a chat or another app. */
(()=>{
'use strict';
const W=1080,PAD=48,FONT='system-ui,-apple-system,Roboto,sans-serif';
const COLS='id,author_id,body,audience,created_at,author_username,author_display_name,author_avatar_url,anonymous_mode,is_reel,media';
const POSTER=1000,enc=encodeURIComponent;
const get=p=>XDB.rest(p);
const kind=m=>/^video\//.test(m.mime_type||'')?'vid':/^audio\//.test(m.mime_type||'')?'aud':'img';

/* ---- collect everything the card shows ---- */
const picture=url=>new Promise(done=>{
  if(!url)return done(null);
  const i=new Image();i.crossOrigin='anonymous';i.onload=()=>done(i);i.onerror=()=>done(null);i.src=url;
});
const frame=url=>new Promise(done=>{
  const v=document.createElement('video');let over=false;
  const end=x=>{if(!over){over=true;done(x)}};
  v.crossOrigin='anonymous';v.muted=true;v.playsInline=true;v.preload='auto';
  v.onloadeddata=()=>{v.currentTime=Math.min(1,(v.duration||2)/2)||0.1};
  v.onseeked=()=>{const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);end(v.videoWidth?c:null)};
  v.onerror=()=>end(null);setTimeout(()=>end(null),8000);v.src=url;
});
const sign=async m=>{try{return await XDB.mediaUrl(m)}catch(e){return ''}};
async function collect(id,deep){
  const [row]=await get('feed_posts?select='+COLS+'&status=eq.published&id=eq.'+enc(id));
  if(!row)return null;
  const all=Array.isArray(row.media)?row.media:[];
  const links=all.length?await get('post_media?select=media_id,sort_order&post_id=eq.'+enc(id)):[];
  const sort=m=>(links.find(l=>l.media_id===m.media_id)||{}).sort_order||0;
  const items=await Promise.all(all.filter(m=>sort(m)<POSTER).sort((a,b)=>sort(a)-sort(b)).map(async m=>{
    const type=kind(m);let img=null,video='';
    if(type==='img')img=await picture(await sign(m));
    if(type==='vid'){
      const p=all.find(x=>sort(x)===POSTER+sort(m));
      video=await sign(m);
      if(p)img=await picture(await sign(p));
      if((!img||isDark(img))&&window.xtFrame){const bright=await picture(await window.xtFrame(video));if(bright&&!isDark(bright))img=bright}
      if(!img)img=await frame(video);
    }
    return {type,img,video};
  }));
  const anon=!!row.anonymous_mode&&row.anonymous_mode!=='none';
  let quoted=null;
  if(deep){
    const [q]=await get('posts?select=quoted_post_id&id=eq.'+enc(id));
    if(q&&q.quoted_post_id)quoted=await collect(q.quoted_post_id,false);
  }
  return {id:row.id,own:row.author_id===AUTH.uid(),audience:row.audience||'public',reel:!!row.is_reel,text:row.body||'',items,quoted,
    name:anon?'Anonymous':row.author_display_name||row.author_username||'Someone',
    handle:anon?'':row.author_username?'@'+row.author_username:'',
    avatar:anon?null:await picture(row.author_avatar_url),
    date:new Date(row.created_at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})};
}

function isDark(img){
  try{const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.drawImage(img,0,0,16,16);
    const d=x.getImageData(0,0,16,16).data;let sum=0;for(let i=0;i<d.length;i+=4)sum+=d[i]+d[i+1]+d[i+2];return sum/768<12}catch(e){return false}
}

/* ---- drawing ---- */
function lines(c,text,width){
  const out=[];
  String(text).split('\n').forEach(par=>{
    let line='';
    par.split(' ').forEach(word=>{
      const next=line?line+' '+word:word;
      if(c.measureText(next).width<=width){line=next;return}
      if(line)out.push(line);
      line='';
      for(const ch of word){if(c.measureText(line+ch).width>width){out.push(line);line=''}line+=ch}
    });
    out.push(line);
  });
  return out;
}
function round(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function cover(c,img,x,y,w,h){
  const s=Math.max(w/img.width,h/img.height),sw=w/s,sh=h/s;
  c.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h);
}
function play(c,x,y){
  c.fillStyle='rgba(0,0,0,.55)';c.beginPath();c.arc(x,y,62,0,Math.PI*2);c.fill();
  c.fillStyle='#fff';c.beginPath();c.moveTo(x-18,y-30);c.lineTo(x+32,y);c.lineTo(x-18,y+30);c.closePath();c.fill();
}
function header(c,p,x,y,w,ink,soft){
  c.save();c.beginPath();c.arc(x+44,y+44,44,0,Math.PI*2);c.clip();
  if(p.avatar)cover(c,p.avatar,x,y,88,88);
  else{c.fillStyle='#8b6fe8';c.fillRect(x,y,88,88);c.fillStyle='#fff';c.font='700 40px '+FONT;c.textAlign='center';c.fillText(p.name.charAt(0).toUpperCase(),x+44,y+58);c.textAlign='left'}
  c.restore();
  c.fillStyle=ink;c.font='700 36px '+FONT;c.fillText(lines(c,p.name,w-112)[0],x+112,y+36);
  c.fillStyle=soft;c.font='28px '+FONT;c.fillText([p.handle,p.date].filter(Boolean).join(' · '),x+112,y+76);
  return y+88;
}
function writing(c,text,x,y,w,size,ink){
  if(!text)return y;
  c.font=size+'px '+FONT;c.fillStyle=ink;
  const lh=Math.round(size*1.4);
  lines(c,text,w).forEach(l=>{y+=lh;c.fillText(l,x,y-size*.3)});
  return y;
}
/* a post card: every word and every picture, nothing cropped */
function postCard(c,p,x,y,w,t){
  const inner=w-PAD*2,left=x+PAD;
  let at=header(c,p,left,y+PAD,inner,t.ink,t.soft)+24;
  at=writing(c,p.text,left,at,inner,38,t.ink);
  p.items.forEach(m=>{
    at+=24;
    const h=m.img?Math.round(inner*m.img.height/m.img.width):120;
    c.save();round(c,left,at,inner,h,24);c.clip();
    if(m.img)c.drawImage(m.img,left,at,inner,h);
    else{c.fillStyle='#ececf1';c.fillRect(left,at,inner,h);c.fillStyle='#6b6b76';c.font='32px '+FONT;
      c.fillText(m.type==='aud'?'♫  Audio on Xtrendz':m.type==='vid'?'▶  Video on Xtrendz':'Picture on Xtrendz',left+32,at+72)}
    c.restore();
    if(m.img&&m.type==='vid')play(c,left+inner/2,at+h/2);
    if(m.type==='vid'&&p.slot===undefined)p.slot={x:left,y:at,w:inner,h,r:24,url:m.video};
    at+=h;
  });
  if(p.quoted){
    at+=24;const top=at;
    at=postCard(c,p.quoted,left,at,inner,t);
    c.strokeStyle='#d9d9e0';c.lineWidth=3;round(c,left,top,inner,at-top,28);c.stroke();
  }
  return at+PAD;
}
/* a reel card: tall cover picture with a play button, then who and the caption */
function reelCard(c,p,x,y,w){
  const inner=w-PAD*2,left=x+PAD,h=Math.round(inner*16/9),top=y+PAD;
  const m=p.items.find(i=>i.img);
  c.save();round(c,left,top,inner,h,28);c.clip();
  c.fillStyle='#2a2838';c.fillRect(left,top,inner,h);
  if(m)cover(c,m.img,left,top,inner,h);
  c.restore();
  const v=p.items.find(i=>i.type==='vid');
  if(v){play(c,left+inner/2,top+h/2);p.slot={x:left,y:top,w:inner,h,r:28,url:v.video}}
  let at=header(c,p,left,top+h+32,inner,'#fff','#b9b7c9')+16;
  at=writing(c,p.text,left,at,inner,34,'#fff');
  return at+PAD;
}
/* ---- the sharer's own look: their background, and the card exactly as their app shows it ---- */
const dataUrl=async url=>{
  if(!url||url.startsWith('data:'))return url||'';
  try{const r=await fetch(url);if(!r.ok)return '';const blob=await r.blob();
    return await new Promise(done=>{const f=new FileReader();f.onload=()=>done(f.result);f.onerror=()=>done('');f.readAsDataURL(blob)})}catch(e){return ''}
};
const styles=(from,to,pseudo)=>{const cs=getComputedStyle(from,pseudo);for(const k of cs)to.style.setProperty(k,cs.getPropertyValue(k));return cs};
/* copy an element with every style written on it; this runs at once, pictures are filled in later */
function snapshot(el){
  const copy=el.cloneNode(true),from=[el,...el.querySelectorAll('*')],to=[copy,...copy.querySelectorAll('*')];
  const videos=[];
  from.forEach((f,i)=>{
    const t=to[i];if(!(f instanceof HTMLElement||f instanceof SVGElement))return;
    styles(f,t);
    [...t.attributes].forEach(a=>{if(/^on/i.test(a.name))t.removeAttribute(a.name)});
    t.style.animation='none';t.style.transition='none';
    if(t.style.getPropertyValue('-webkit-line-clamp')!=='none'){t.style.setProperty('-webkit-line-clamp','unset');t.style.height='auto';t.style.maxHeight='none'}
    if(f.tagName==='VIDEO')videos.push([t,{poster:f.poster,src:f.currentSrc||f.src,w:f.offsetWidth,h:f.offsetHeight}]);
  });
  copy.style.margin='0';
  const box=el.getBoundingClientRect();
  return {el:copy,videos,w:box.width,h:box.height,text:el.textContent.replace(/\s+/g,'')};
}
/* the backgrounds behind the card, outermost first */
function backdrop(start){
  const layers=[];
  for(let n=start;n;n=n.parentElement){
    for(const pseudo of ['::after','::before',null]){
      const cs=getComputedStyle(n,pseudo);
      if(pseudo&&(cs.content==='none'||cs.content==='normal'))continue;
      if(cs.backgroundImage==='none'&&/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor))continue;
      layers.unshift({color:cs.backgroundColor,image:cs.backgroundImage,size:cs.backgroundSize,position:cs.backgroundPosition,repeat:cs.backgroundRepeat,filter:pseudo?cs.filter:'none',opacity:pseudo?cs.opacity:'1'});
    }
  }
  return layers;
}
async function inlineUrls(value){
  const found=[...String(value).matchAll(/url\("([^"]+)"\)/g)].map(m=>m[1]);
  for(const u of found){const d=await dataUrl(u);value=value.split('url("'+u+'")').join(d?'url("'+d+'")':'none')}
  return value;
}
async function fill(shot){
  for(const [node,v] of shot.videos){
    let pic=v.poster?await dataUrl(v.poster):'';
    if(!pic){const f=await frame(v.src);if(f)pic=f.toDataURL('image/jpeg',.85)}
    const holder=document.createElement('div');holder.style.cssText=node.style.cssText;
    holder.style.position='relative';holder.style.display='block';holder.style.width=v.w+'px';holder.style.height=v.h+'px';
    holder.style.background=pic?'url("'+pic+'") center/cover no-repeat':'#222';
    const mark=document.createElement('div');mark.textContent='\u25b6';
    mark.style.cssText='position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font:22px/52px sans-serif;text-align:center';
    holder.appendChild(mark);holder.setAttribute('data-xtv',v.src);node.replaceWith(holder);
  }
  for(const node of [shot.el,...shot.el.querySelectorAll('*')]){
    if(node.tagName==='IMG'){const d=await dataUrl(node.getAttribute('src'));node.removeAttribute('srcset');node.removeAttribute('loading');
      if(!d)throw new Error('A picture on the card could not be copied');node.setAttribute('src',d)}
    else if(node.style&&node.style.backgroundImage.includes('url('))node.style.backgroundImage=await inlineUrls(node.style.backgroundImage);
  }
  return shot;
}
/* the wallpaper is a layer of its own behind the app, with a dark wash over it */
function wallpaper(){
  const el=document.getElementById('wp');
  if(!el||!document.body.classList.contains('wp'))return null;
  const found=/url\("([^"]+)"\)/.exec(getComputedStyle(el).backgroundImage);
  return found?{url:found[1],wash:getComputedStyle(el,'::after').backgroundColor}:null;
}
/* lets the browser lay out the copied HTML and draws the result */
async function paint(canvas,nodes,w,h){
  const root=document.createElement('div');root.style.cssText='position:relative;overflow:hidden;width:'+w+'px;height:'+h+'px';
  nodes.forEach(n=>root.appendChild(n));
  const svg="<svg xmlns='http://www.w3.org/2000/svg' width='"+canvas.width+"' height='"+canvas.height+"' viewBox='0 0 "+w+' '+h+"'><foreignObject width='"+w+"' height='"+h+"'>"+new XMLSerializer().serializeToString(root)+'</foreignObject></svg>';
  const img=new Image();
  await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(new Error('Could not draw the card'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
  canvas.getContext('2d').drawImage(img,0,0);
}
async function layerNodes(layers){
  return Promise.all(layers.map(async l=>{
    const d=document.createElement('div');d.style.cssText='position:absolute;inset:0';
    Object.assign(d.style,{backgroundColor:l.color,backgroundImage:await inlineUrls(l.image),backgroundSize:l.size,backgroundPosition:l.position,backgroundRepeat:l.repeat,filter:l.filter,opacity:l.opacity});
    return d;
  }));
}
function theme(){
  const probe=document.createElement('div');probe.className='glass card';probe.style.color='var(--mut)';
  (document.getElementById('main')||document.body).appendChild(probe);
  const soft=getComputedStyle(probe).color;probe.style.color='';
  const cs=getComputedStyle(probe),t={card:cs.backgroundColor,ink:cs.color,soft};
  probe.remove();return t;
}
/* what the sharer is looking at when they tap Share */
function look(card){
  const out={theme:theme(),wall:wallpaper(),layers:backdrop(card?card.parentElement:document.getElementById('main')||document.body),shot:null};
  if(card)try{out.shot=snapshot(card)}catch(e){console.warn(e)}
  return out;
}

async function background(c,seen,w,h){
  c.fillStyle='#fff';c.fillRect(0,0,w,h);
  if(seen.wall){
    const img=await picture(seen.wall.url);
    if(img){cover(c,img,0,0,w,h);c.fillStyle=seen.wall.wash;c.fillRect(0,0,w,h);return}
  }
  if(!seen.layers.length)return;
  /* drawn at phone size, then enlarged, so patterns keep their scale */
  const back=document.createElement('canvas');back.width=w;back.height=h;
  try{await paint(back,await layerNodes(seen.layers),w/3,h/3);c.drawImage(back,0,0)}
  catch(e){console.warn(e);seen.layers.forEach(l=>{c.fillStyle=l.color;c.fillRect(0,0,w,h)})}
}
async function render(p,seen){
  p.slot=undefined;
  if(p.quoted)p.quoted.slot=undefined;
  /* the real card from the screen, when it shows the whole post */
  const shot=!p.reel&&seen.shot;
  if(shot&&shot.w&&shot.text.includes(p.text.replace(/\s+/g,''))){
    try{
      await fill(shot);
      const scale=Math.min(3.2,(W-80)/shot.w),cardW=shot.w*scale;
      /* measure after unfolding any shortened text */
      const probe=document.createElement('div');probe.style.cssText='position:fixed;left:-10000px;top:0;width:'+shot.w+'px';probe.appendChild(shot.el);document.body.appendChild(probe);
      const outer=shot.el.getBoundingClientRect(),cardH=outer.height,held=shot.el.querySelector('[data-xtv]');
      const at=held&&{x:held.getBoundingClientRect().left-outer.left,y:held.getBoundingClientRect().top-outer.top,w:held.offsetWidth,h:held.offsetHeight,url:held.getAttribute('data-xtv')};
      probe.remove();
      const canvas=document.createElement('canvas');canvas.width=W;canvas.height=Math.max(1920,Math.ceil(cardH*scale)+200);
      const c=canvas.getContext('2d');await background(c,seen,W,canvas.height);
      const layer=document.createElement('canvas');layer.width=Math.round(cardW);layer.height=Math.ceil(cardH*scale);
      await paint(layer,[shot.el],shot.w,cardH);
      const left=Math.round((W-layer.width)/2),top=Math.round((canvas.height-layer.height)/2);
      c.drawImage(layer,left,top);
      return {canvas,slot:at&&{x:left+at.x*scale,y:top+at.y*scale,w:at.w*scale,h:at.h*scale,r:14*scale,url:at.url}};
    }catch(e){console.warn('copying the card failed, drawing it instead',e)}
  }
  const draw=p.reel?reelCard:postCard,w=p.reel?760:960,x=(W-w)/2,t=seen.theme;
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=10;
  const tall=Math.ceil(draw(canvas.getContext('2d'),p,0,0,w,t))+70;
  canvas.height=Math.max(1920,tall+160);
  const c=canvas.getContext('2d'),y=Math.round((canvas.height-tall)/2);
  await background(c,seen,W,canvas.height);
  c.save();c.shadowColor='rgba(0,0,0,.18)';c.shadowBlur=40;c.shadowOffsetY=12;
  c.fillStyle=p.reel?'#15132a':t.card;round(c,x,y,w,tall,40);c.fill();c.restore();
  draw(c,p,x,y,w,t);
  c.fillStyle=p.reel?'#9d8cff':'#7b5fd9';c.font='700 30px '+FONT;c.fillText(p.reel?'Xtrendz Reel':'Xtrendz',x+PAD,y+tall-34);
  return {canvas,slot:p.slot};
}

/* ---- a card holding a video is recorded as a real video ---- */
const LIMIT=60;
const videoType=()=>window.MediaRecorder&&['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
let sound=null;
/* must be woken by a tap, so this runs as the share sheet opens */
function wake(){try{sound=sound||new (window.AudioContext||window.webkitAudioContext)();sound.resume()}catch(e){}}
async function record_video(still,slot,type,progress){
  const v=document.createElement('video');v.crossOrigin='anonymous';v.playsInline=true;v.preload='auto';v.src=slot.url.split('#')[0];
  await new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('The video took too long to load')),30000);
    v.onloadeddata=()=>{clearTimeout(t);ok()};v.onerror=()=>{clearTimeout(t);no(new Error('The video could not be loaded'))}});
  const k=Math.min(720/still.width,1280/still.height),out=document.createElement('canvas');
  out.width=Math.round(still.width*k/2)*2;out.height=Math.round(still.height*k/2)*2;
  const c=out.getContext('2d'),f=out.width/still.width,x=slot.x*f,y=slot.y*f,w=slot.w*f,h=slot.h*f;
  const paintFrame=()=>{
    c.drawImage(still,0,0,out.width,out.height);
    c.save();round(c,x,y,w,h,slot.r*f);c.clip();c.fillStyle='#000';c.fillRect(x,y,w,h);
    const s=Math.min(w/v.videoWidth,h/v.videoHeight),dw=v.videoWidth*s,dh=v.videoHeight*s;
    if(dw)c.drawImage(v,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    c.restore();
  };
  paintFrame();
  const stream=out.captureStream(30);
  let source=null;
  if(sound&&sound.state==='running'){
    const to=sound.createMediaStreamDestination();source=sound.createMediaElementSource(v);source.connect(to);
    to.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
  }else v.muted=true;
  const chunks=[],recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2500000});
  recorder.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  const stopped=new Promise(ok=>recorder.onstop=ok);
  try{await v.play()}catch(e){v.muted=true;await v.play()}
  recorder.start(1000);
  const length=Math.min(isFinite(v.duration)?v.duration:LIMIT,LIMIT);
  await new Promise(done=>{
    const began=Date.now(),timer=setInterval(()=>{
      paintFrame();progress(Math.min(99,Math.round(v.currentTime/length*100)));
      if(v.ended||v.currentTime>=LIMIT||Date.now()-began>(length+20)*1000){clearInterval(timer);done()}
    },33);
  });
  v.pause();recorder.stop();await stopped;stream.getTracks().forEach(t=>t.stop());if(source)source.disconnect();
  return new Blob(chunks,{type:type.split(';')[0]});
}
async function build(p,seen,progress){
  const made=await render(p,seen),name='xtrendz-'+(p.reel?'reel':'post')+'-'+p.id;
  const type=made.slot&&made.slot.url&&videoType();
  if(type){
    try{const blob=await record_video(made.canvas,made.slot,type,progress);
      return new File([blob],name+(blob.type==='video/mp4'?'.mp4':'.webm'),{type:blob.type})}
    catch(e){console.warn(e);toast('Could not make the video, so a picture is shared instead')}
  }
  return new Promise((ok,no)=>made.canvas.toBlob(b=>b?ok(new File([b],name+'.jpg',{type:'image/jpeg'})):no(new Error('Could not create the card')),'image/jpeg',.92));
}

/* ---- where it goes ---- */
const link=p=>location.origin+'/?post='+p.id;
const record=p=>XDB.rest('post_shares?on_conflict=post_id,user_id','POST',{post_id:p.id,user_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal').catch(e=>console.warn(e));
async function toStory(file,audience,postId){
  /* related_id remembers which post the card came from */
  const media=await XDB.uploadFile('story-media',file,'story',postId,'private');
  await XDB.rest('stories','POST',{owner_id:AUTH.uid(),media_id:media.id,body:'',audience},'return=minimal');
}
async function toChat(file,conversation){
  const media=await XDB.uploadFile('message-attachments',file,'message',null,'private');
  const [msg]=await XDB.rest('messages','POST',{conversation_id:conversation,sender_id:AUTH.uid(),kind:file.type.startsWith('video/')?'video':'image',body:file.name,client_message_id:'share-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)});
  try{await XDB.rest('message_attachments','POST',{message_id:msg.id,storage_path:media.object_path,file_name:file.name,mime_type:file.type,byte_size:file.size},'return=minimal')}
  catch(e){await XDB.rest('messages?id=eq.'+msg.id,'DELETE',undefined,'return=minimal').catch(()=>{});throw e}
}
function save(file){
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}

/* every friend and chat, whether or not a conversation has been started */
async function targets(){
  const uid=AUTH.uid();
  const [requests,convs,members]=await Promise.all([
    get('friend_requests?select=sender_id,recipient_id&status=eq.accepted&or=(sender_id.eq.'+uid+',recipient_id.eq.'+uid+')&limit=1000'),
    get('conversations?select=id,conversation_type,title&order=last_message_at.desc.nullslast&limit=500'),
    get('conversation_members?select=conversation_id,user_id,left_at&limit=5000')]);
  const mine=new Set(members.filter(m=>m.user_id===uid&&!m.left_at).map(m=>m.conversation_id));
  const list=[],seen=new Set();
  convs.filter(c=>mine.has(c.id)).forEach(c=>{
    if(c.conversation_type!=='direct'){if(c.title)list.push({conversation:c.id,name:c.title,group:true});return}
    const other=members.find(m=>m.conversation_id===c.id&&m.user_id!==uid);
    if(other&&!seen.has(other.user_id)){seen.add(other.user_id);list.push({conversation:c.id,user:other.user_id})}
  });
  requests.forEach(r=>{const id=r.sender_id===uid?r.recipient_id:r.sender_id;if(!seen.has(id)){seen.add(id);list.push({user:id})}});
  const ids=[...seen];
  const people=ids.length?await get('profiles?select=id,username,display_name&id=in.('+ids.join(',')+')'):[];
  list.forEach(t=>{if(t.group)return;const p=people.find(x=>x.id===t.user);t.name=p&&(p.display_name||p.username)});
  return list.filter(t=>t.name);
}

/* ---- the share sheet ---- */
const css=document.createElement('style');
css.textContent=`
.xsh-back{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.65);display:flex;align-items:flex-end;justify-content:center}
.xsh{background:#12141d;color:#fff;width:100%;max-width:480px;max-height:92vh;overflow-y:auto;border-radius:24px 24px 0 0;padding:8px 12px calc(14px + env(safe-area-inset-bottom,0px));box-sizing:border-box;text-align:left;font-family:inherit}
.xsh [hidden]{display:none!important}.xsh button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;box-shadow:none;cursor:pointer}
.xsh-grip{width:38px;height:4px;border-radius:4px;background:#3a3d4d;margin:0 auto 14px}
.xsh-head{display:flex;justify-content:space-between;align-items:center}.xsh-head b{font-size:17px}.xsh .xsh-x{font-size:24px;line-height:1;color:#9a9caa;padding:4px}
.xsh-sub{color:#9a9caa;font-size:13px;margin:12px 0}
.xsh-prev{background:#1f2231;border-radius:18px;padding:8px}
.xsh-who{display:flex;align-items:center;gap:8px;padding:0 0 8px}.xsh-av{width:26px;height:26px;flex:none;border-radius:50%;background:#565b73 center/cover;margin:0}
.xsh-who b,.xsh-who small{display:block;font-size:12px;line-height:1.35}.xsh-who small{color:#9a9caa;font-size:11px}
.xsh-line{height:6px;border-radius:6px;background:#9da1b0;margin:4px 0;width:75px}.xsh-line.s{width:48px;background:#565b73}
.xsh-inner{background:#f1f1f2;color:#1c1d24;border-radius:12px;padding:8px}
.xsh-media{height:100px;border-radius:8px;background:#d6d8dd center/cover;display:grid;place-items:center;color:#6f7383}.xsh-media.reel{height:170px}
.xsh-play{width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:grid;place-items:center}
.xsh-text{font-size:12px;line-height:1.45;margin:8px 0 0;white-space:pre-line;overflow:hidden;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow-wrap:anywhere}
.xsh-bar{height:5px;border-radius:5px;background:#aaadb6;margin:8px 0 0}
.xsh-note{font-size:10px;color:#6f7383;margin-top:10px}
.xsh h4{font-size:15px;margin:18px 0 12px}
.xsh-tiles{display:grid;grid-template-columns:repeat(4,1fr);text-align:center}
.xsh .xsh-tile{display:flex;flex-direction:column;align-items:center;gap:8px;font-size:11px;font-weight:600}
.xsh-ico{display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:#2a2d3e;flex:none}
.xsh hr{border:0;border-top:1px solid #33364a;margin:18px 0 0}
.xsh .xsh-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin-bottom:12px}.xsh-row .xsh-ico{width:40px;height:40px;border-radius:12px}
.xsh-row span.t{flex:1;min-width:0}.xsh-row b{display:block;font-size:14px}.xsh-row small{display:block;color:#9a9caa;font-size:11px;margin-top:3px}.xsh-row i{font-style:normal;color:#9a9caa;font-size:22px}
.xsh .xsh-wide{display:block;width:100%;height:50px;border-radius:12px;background:#2a2d3e;font-weight:700;margin-top:12px;text-align:center}
.xsh-qr{display:block;margin:8px auto;width:min(240px,80%);border-radius:12px;background:#fff}
@media(max-width:359px){.xsh-ico{width:42px;height:42px}}`;
document.head.appendChild(css);
const svg=d=>"<svg width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>"+d+'</svg>';
const ICON={
  story:svg("<circle cx='12' cy='12' r='9'/><path d='M12 8v8M8 12h8'/>"),
  chat:svg("<path d='M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5z'/>"),
  repost:svg("<path d='M20 8a8 8 0 0 0-14.5-1M4 3v5h5M4 16a8 8 0 0 0 14.5 1M20 21v-5h-5'/>"),
  save:svg("<path d='M12 3v12M7 11l5 5 5-5M4 21h16'/>"),
  apps:svg("<circle cx='18' cy='5' r='3'/><circle cx='6' cy='12' r='3'/><circle cx='18' cy='19' r='3'/><path d='M8.6 13.5l6.8 4M15.4 6.5l-6.8 4'/>"),
  link:svg("<path d='M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1'/>"),
  qr:svg("<path d='M4 4h5v5H4zM15 4h5v5h-5zM4 15h5v5H4zM14 14h2v2h-2zM19 14v3M14 19h3M20 20h.01'/>"),
  image:svg("<rect x='3' y='3' width='18' height='18' rx='2'/><circle cx='8.5' cy='8.5' r='1.5'/><path d='M21 15l-5-5L5 21'/>")
};
const h=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html)e.innerHTML=html;return e};
const txt=(tag,cls,text)=>{const e=h(tag,cls);e.textContent=text;return e};
let qrLib=null;
const loadQR=()=>window.qrcode?Promise.resolve():qrLib||(qrLib=new Promise((ok,no)=>{
  const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/2.0.4/qrcode.min.js';
  s.onload=ok;s.onerror=()=>{qrLib=null;s.remove();no(new Error('Could not load the QR code. Check your connection.'))};document.head.appendChild(s);
}));
async function repost(id){
  await XDB.rest('post_reposts?on_conflict=post_id,user_id','POST',{post_id:id,user_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal');
}
const LIMITED='This post has a limited audience, so only its author can share it outside.';
let open=null;
function close(){if(open){open.remove();open=null}}
function preview(box,p){
  box.textContent='';
  const who=h('div','xsh-who'),av=h('div','xsh-av'),names=h('div');
  if(p.avatar)av.style.backgroundImage='url("'+p.avatar.src+'")';
  names.append(txt('b','',p.name),txt('small','',[p.handle,p.date].filter(Boolean).join(' · ')));who.append(av,names);
  const inner=h('div','xsh-inner'),m=p.items.find(i=>i.img);
  if(m||p.reel){
    const media=h('div','xsh-media'+(p.reel?' reel':''),m?'':ICON.image);
    if(m)media.style.backgroundImage='url("'+(m.img.src||m.img.toDataURL('image/jpeg'))+'")';
    if(p.items.some(i=>i.type==='vid'))media.appendChild(h('div','xsh-play','▶'));
    inner.appendChild(media);
  }
  if(p.text)inner.appendChild(txt('p','xsh-text',p.text));
  inner.appendChild(txt('div','xsh-note',p.reel?'Original reel preview':'Original post preview'));
  box.append(who,inner);
}
/* remember which card's Share button was tapped */
let tapped=null;
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[onclick*="sharePost("]');
  if(b)tapped={button:b,card:b.closest('.card')};
},true);
window.sharePost=id=>{
  if(!XDB.live())return toast('Sign in to share');
  close();
  const tappedCard=tapped&&tapped.button.isConnected&&String(tapped.button.getAttribute('onclick')).includes(String(id))?tapped.card:null;
  tapped=null;
  const seen=look(tappedCard);
  wake();
  const back=open=h('div','xsh-back'),sheet=h('div','xsh');sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');
  sheet.innerHTML="<div class='xsh-grip'></div><div class='xsh-head'><b>Share post</b><button class='xsh-x' aria-label='Close'>×</button></div><div class='xsh-sub'>Share this post with your friends or across other platforms.</div>";
  const main=h('div'),panel=h('div');panel.hidden=true;
  const box=h('div','xsh-prev',"<div class='xsh-who'><div class='xsh-av'></div><div><div class='xsh-line'></div><div class='xsh-line s'></div></div></div><div class='xsh-inner'><div class='xsh-media'>"+ICON.image+"</div><div class='xsh-bar' style='width:90%'></div><div class='xsh-bar' style='width:75%'></div><div class='xsh-bar' style='width:85%'></div><div class='xsh-note'>Original post preview</div></div>");
  const status=h('div','xsh-sub');status.hidden=true;
  main.appendChild(box);sheet.append(status,main,panel);back.appendChild(sheet);document.body.appendChild(back);
  back.onclick=e=>{if(e.target===back)close()};sheet.querySelector('.xsh-x').onclick=close;

  const post=collect(id,true).then(p=>{if(!p)throw new Error('This post is not available.');return p});
  let card=null;
  const makeCard=()=>card||(card=post.then(p=>build(p,seen,n=>{status.textContent='Making your video… '+n+'%. Keep this screen open.';status.hidden=false})).then(f=>{status.hidden=true;return f}).catch(e=>{card=null;throw e}));
  const allowed=p=>p.own||(p.audience==='public'&&(!p.quoted||p.quoted.own||p.quoted.audience==='public'));
  post.then(p=>{
    if(open!==back)return;
    preview(box,p);
    if(p.reel){sheet.querySelector('.xsh-head b').textContent='Share reel';sheet.querySelector('.xsh-sub').textContent='Share this reel with your friends or across other platforms.'}
    /* pictures are quick to prepare ahead; a video is recorded once a destination is tapped */
    if(allowed(p)&&!p.items.some(i=>i.type==='vid'))makeCard().catch(e=>console.warn(e));
  }).catch(e=>{console.warn(e);if(open===back){box.textContent=e.message||'Could not load this post.'}});

  const run=fn=>async function(){
    if(this.disabled)return;this.disabled=true;
    try{await fn()}catch(e){
      if(e.name==='NotAllowedError')toast('Your card is ready. Tap Other apps again.');
      else if(e.name!=='AbortError')toast(e.message||'Could not share')}
    this.disabled=false;
  };
  const withCard=async fn=>{const p=await post;if(!allowed(p))return toast(LIMITED);await fn(await makeCard(),p)};
  const home=()=>{panel.hidden=true;main.hidden=false};
  const show=(title,...nodes)=>{
    panel.textContent='';const b=txt('button','xsh-wide','Back');b.onclick=home;
    panel.append(txt('h4','',title),...nodes,b);main.hidden=true;panel.hidden=false;
  };
  const row=(icon,title,sub,fn)=>{const b=h('button','xsh-row',"<span class='xsh-ico'>"+icon+"</span><span class='t'><b></b><small></small></span><i>›</i>");b.querySelector('b').textContent=title;b.querySelector('small').textContent=sub;if(!sub)b.querySelector('small').remove();b.onclick=run(fn);return b};

  const tiles=h('div','xsh-tiles');
  const tile=(icon,label,fn)=>{const b=h('button','xsh-tile',"<span class='xsh-ico'>"+icon+'</span>');b.appendChild(txt('span','',label));b.onclick=run(fn);tiles.appendChild(b)};
  tile(ICON.story,'My story',()=>withCard((file,p)=>{
    show('Who can see this story?',...[['friends','Friends'],['followers','Followers'],['public','Everyone'],['private','Only me']].map(([v,l])=>row(ICON.story,l,'',async()=>{await toStory(file,v,p.id);record(p);toast('Added to your story');close()})));
  }));
  tile(ICON.chat,'Chats',()=>withCard(async(file,p)=>{
    const list=await targets();
    const rows=list.map(t=>row(ICON.chat,t.name,t.group?'Group':'',async()=>{
      const conversation=t.conversation||await XDB.rest('rpc/create_direct_conversation','POST',{p_target_user_id:t.user});
      await toChat(file,conversation);record(p);toast('Sent to '+t.name);close();
      XDB.loadConversations().catch(e=>console.warn(e));
    }));
    const find=h('input');find.type='search';find.placeholder='Search friends and groups';find.style.cssText='width:100%;box-sizing:border-box;padding:12px;margin-bottom:12px;border:0;border-radius:12px;background:#2a2d3e;color:#fff;font:inherit';
    find.oninput=()=>{const q=find.value.trim().toLowerCase();rows.forEach((r,i)=>r.hidden=!list[i].name.toLowerCase().includes(q))};
    show('Send in chat',...(rows.length?[find,...rows]:[txt('div','xsh-sub','No friends or chats yet.')]));
  }));
  tile(ICON.repost,'Repost',async()=>{const p=await post;await repost(p.id);toast('Reposted');close()});
  tile(ICON.save,'Save card',()=>withCard(file=>{save(file);toast('Card saved')}));

  const more=[
    row(ICON.apps,'Other apps','WhatsApp, Instagram and more',()=>withCard(async(file,p)=>{
      const data={files:[file],text:link(p)};
      if(navigator.canShare&&navigator.canShare(data))await navigator.share(data);
      else{save(file);toast('Card saved. Attach it in the other app.')}
      record(p);
    })),
    row(ICON.link,'Copy link','Copy the post URL',async()=>{
      const url=link({id});
      try{await navigator.clipboard.writeText(url);toast('Link copied')}catch(e){prompt('Copy this link',url)}
    }),
    row(ICON.qr,'Share QR code','Let people scan to open the post',async()=>{
      await loadQR();
      const q=window.qrcode(0,'M');q.addData(link({id}));q.make();
      const img=h('img','xsh-qr');img.src=q.createDataURL(8,16);img.alt='QR code that opens this post';
      show('Scan to open',img);
    })
  ];
  const shut=txt('button','xsh-wide','Close');shut.onclick=close;
  main.append(txt('h4','','Share to'),tiles,h('hr'),txt('h4','','More options'),...more,h('hr'),shut);
};

/* ---- tapping a shared card goes to the original ---- */
function gone(){
  const back=h('div','xsh-back'),box=h('div','xsh',"<h4>Post unavailable</h4><div class='xsh-sub'>This post has been deleted or is no longer available to you.</div>");
  const ok=txt('button','xsh-wide','Close');ok.onclick=()=>back.remove();box.appendChild(ok);
  back.onclick=e=>{if(e.target===back)back.remove()};back.appendChild(box);document.body.appendChild(back);
}
async function openOriginal(id){
  try{
    const [r]=await get('feed_posts?select=is_reel&status=eq.published&id=eq.'+enc(id));
    if(!r)return gone();
    if(typeof STT!=='undefined')clearInterval(STT);
    if(r.is_reel)openPostReel(id);else openS('Comments',0,id);
  }catch(e){toast(e.message||'Could not open the post')}
}
const CARD=/^xtrendz-(?:post|reel)-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(?:jpg|mp4|webm)$/i;
const bubble=window.bub;
if(bubble)window.bub=(x,i)=>{
  const out=bubble(x,i),m=x&&!x.del&&x.a&&CARD.exec(String(x.a[1]));
  if(!m)return out;
  if(out.includes('</video>'))return out.replace('</video>',"</video><a href='#' data-xtpost='"+m[1]+"' style='display:block;margin-top:4px;color:inherit'><small>View original</small></a>");
  return out.replace(/<a href='[^']*' target='_blank' onclick='event\.stopPropagation\(\)'>([\s\S]*?)<\/a>/,(all,img)=>"<a href='#' data-xtpost='"+m[1]+"' style='display:block;color:inherit'>"+img+"<small style='display:block;margin-top:4px'>Tap to view the original</small></a>");
};
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('[data-xtpost]');if(!t)return;
  e.preventDefault();e.stopPropagation();openOriginal(t.dataset.xtpost);
},true);

/* a story made from a card gets a button to the original */
const origins={};
async function origin(storyId){
  const [s]=await get('stories?select=media_id&id=eq.'+enc(storyId));
  if(!s||!s.media_id)return '';
  const [m]=await get('user_media?select=related_id&id=eq.'+enc(s.media_id));
  return m&&m.related_id||'';
}
setInterval(()=>{
  const stage=document.querySelector('#svx .fsm');
  if(!stage||typeof SV==='undefined'||!XDB.live())return;
  const item=STORIES[SV.u]&&STORIES[SV.u].items[SV.i],old=stage.querySelector('.xt-view');
  if(old&&(!item||old.dataset.story!==String(item.id)))old.remove();
  if(!item||!item.id||stage.querySelector('.xt-view'))return;
  if(!(item.id in origins)){origins[item.id]='';origin(item.id).then(p=>origins[item.id]=p).catch(()=>delete origins[item.id]);return}
  const post=origins[item.id];if(!post)return;
  const b=txt('button','xt-view','View original post');b.dataset.story=item.id;b.dataset.xtpost=post;
  b.style.cssText='position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:6;white-space:nowrap;border:0;border-radius:99px;padding:11px 18px;background:rgba(0,0,0,.8);color:#fff;font:inherit;font-weight:700;cursor:pointer';
  stage.appendChild(b);
},500);

/* a shared link opens its post or reel once the person is signed in */
const wanted=new URLSearchParams(location.search).get('post');
if(wanted&&/^[0-9a-f-]{36}$/i.test(wanted)){
  let tries=0;
  const wait=setInterval(()=>{
    if(++tries>120)return clearInterval(wait);
    if(!XDB.live()||!AUTH.uid())return;
    clearInterval(wait);
    history.replaceState(null,'',location.pathname+location.hash);
    openOriginal(wanted);
  },1000);
}
})();
