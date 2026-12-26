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
    const type=kind(m);let img=null;
    if(type==='img')img=await picture(await sign(m));
    if(type==='vid'){
      const p=all.find(x=>sort(x)===POSTER+sort(m));
      if(p)img=await picture(await sign(p));
      if(!img)img=await frame(await sign(m));
    }
    return {type,img};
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
function postCard(c,p,x,y,w){
  const inner=w-PAD*2,left=x+PAD;
  let at=header(c,p,left,y+PAD,inner,'#14141a','#6b6b76')+24;
  at=writing(c,p.text,left,at,inner,38,'#14141a');
  p.items.forEach(m=>{
    at+=24;
    const h=m.img?Math.round(inner*m.img.height/m.img.width):120;
    c.save();round(c,left,at,inner,h,24);c.clip();
    if(m.img)c.drawImage(m.img,left,at,inner,h);
    else{c.fillStyle='#ececf1';c.fillRect(left,at,inner,h);c.fillStyle='#6b6b76';c.font='32px '+FONT;
      c.fillText(m.type==='aud'?'♫  Audio on Xtrendz':m.type==='vid'?'▶  Video on Xtrendz':'Picture on Xtrendz',left+32,at+72)}
    c.restore();
    if(m.img&&m.type==='vid')play(c,left+inner/2,at+h/2);
    at+=h;
  });
  if(p.quoted){
    at+=24;const top=at;
    at=postCard(c,p.quoted,left,at,inner);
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
  if(p.items.some(i=>i.type==='vid'))play(c,left+inner/2,top+h/2);
  let at=header(c,p,left,top+h+32,inner,'#fff','#b9b7c9')+16;
  at=writing(c,p.text,left,at,inner,34,'#fff');
  return at+PAD;
}
function render(p){
  const draw=p.reel?reelCard:postCard,w=p.reel?760:960,x=(W-w)/2;
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=10;
  const tall=Math.ceil(draw(canvas.getContext('2d'),p,0,0,w))+70;
  canvas.height=Math.max(1920,tall+160);
  const c=canvas.getContext('2d'),y=Math.round((canvas.height-tall)/2);
  c.fillStyle='#fff';c.fillRect(0,0,W,canvas.height);
  c.save();c.shadowColor='rgba(0,0,0,.18)';c.shadowBlur=40;c.shadowOffsetY=12;
  c.fillStyle=p.reel?'#15132a':'#fff';round(c,x,y,w,tall,40);c.fill();c.restore();
  if(!p.reel){c.strokeStyle='#e3e3ea';c.lineWidth=2;round(c,x,y,w,tall,40);c.stroke()}
  draw(c,p,x,y,w);
  c.fillStyle=p.reel?'#9d8cff':'#7b5fd9';c.font='700 30px '+FONT;c.fillText(p.reel?'Xtrendz Reel':'Xtrendz',x+PAD,y+tall-34);
  return new Promise((ok,no)=>canvas.toBlob(b=>b?ok(new File([b],'xtrendz-'+(p.reel?'reel':'post')+'-'+Date.now()+'.jpg',{type:'image/jpeg'})):no(new Error('Could not create the card')),'image/jpeg',.9));
}

/* ---- where it goes ---- */
const link=p=>location.origin+'/?post='+p.id;
const record=p=>XDB.rest('post_shares?on_conflict=post_id,user_id','POST',{post_id:p.id,user_id:AUTH.uid()},'resolution=ignore-duplicates,return=minimal').catch(e=>console.warn(e));
async function toStory(file,audience){
  const media=await XDB.uploadFile('story-media',file,'story',null,'private');
  await XDB.rest('stories','POST',{owner_id:AUTH.uid(),media_id:media.id,body:'',audience},'return=minimal');
}
async function toChat(file,conversation){
  const media=await XDB.uploadFile('message-attachments',file,'message',null,'private');
  const [msg]=await XDB.rest('messages','POST',{conversation_id:conversation,sender_id:AUTH.uid(),kind:'image',body:file.name,client_message_id:'share-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)});
  try{await XDB.rest('message_attachments','POST',{message_id:msg.id,storage_path:media.object_path,file_name:file.name,mime_type:file.type,byte_size:file.size},'return=minimal')}
  catch(e){await XDB.rest('messages?id=eq.'+msg.id,'DELETE',undefined,'return=minimal').catch(()=>{});throw e}
}
function save(file){
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}

/* ---- the share sheet ---- */
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
let open=null;
function close(){if(!open)return;if(open.url)URL.revokeObjectURL(open.url);open.box.remove();open=null}
window.sharePost=async id=>{
  if(!XDB.live())return toast('Sign in to share');
  close();
  const box=el('div'),sheet=el('div',null,'xt-share');
  box.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center';
  sheet.style.cssText='background:#161a24;color:#fff;width:100%;max-width:480px;max-height:90vh;overflow:auto;border-radius:22px 22px 0 0;padding:16px;box-sizing:border-box;text-align:center';
  const status=el('p','Preparing your card...'),body=el('div'),shut=el('button','Close','fol');
  shut.onclick=close;box.onclick=e=>{if(e.target===box)close()};
  sheet.append(status,body,shut);box.appendChild(sheet);document.body.appendChild(box);
  const mine=open={box,url:''};
  try{
    const p=await collect(id,true);
    if(open!==mine)return;
    if(!p){status.textContent='This post is not available.';return}
    /* a picture can be passed on to anyone, so limited posts stay with their author */
    if(!p.own&&(p.audience!=='public'||(p.quoted&&!p.quoted.own&&p.quoted.audience!=='public'))){status.textContent='This post has a limited audience, so only its author can share it.';return}
    const file=await render(p);
    if(open!==mine)return;
    status.textContent='';
    const img=el('img');img.src=mine.url=URL.createObjectURL(file);img.alt='Share card preview';
    img.style.cssText='max-width:100%;max-height:42vh;border-radius:12px;display:block;margin:0 auto 12px';
    const button=(label,fn)=>{const b=el('button',label,'fol');b.style.margin='4px';b.onclick=async()=>{b.disabled=true;try{await fn(b)}catch(e){if(e.name!=='AbortError')toast(e.message||'Could not share')}b.disabled=false};return b};
    const audience=el('select');audience.setAttribute('aria-label','Story audience');
    [['friends','Friends'],['followers','Followers'],['public','Everyone'],['private','Only me']].forEach(([v,l])=>{const o=el('option',l);o.value=v;audience.appendChild(o)});
    const chats=el('div');chats.style.cssText='max-height:30vh;overflow:auto';
    body.append(img,
      button('Add to story',async()=>{await toStory(file,audience.value);record(p);toast('Added to your story');close()}),audience,el('br'),
      button('Send in chat',async()=>{
        await XDB.loadConversations();chats.textContent='';
        const list=IB.filter(c=>c.dbid);
        if(!list.length){chats.textContent='No chats yet. Start one first.';return}
        list.forEach(c=>{const b=button(c.n,async()=>{await toChat(file,c.dbid);record(p);toast('Sent to '+c.n);close()});b.style.cssText='display:block;width:100%;margin:6px 0';chats.appendChild(b)});
      }),
      button('Other apps',async()=>{
        const data={files:[file],text:link(p)};
        if(navigator.canShare&&navigator.canShare(data))await navigator.share(data);
        else{save(file);try{await navigator.clipboard.writeText(link(p))}catch(e){}toast('Card saved. Attach it in the other app.')}
        record(p);
      }),
      button('Save card',async()=>save(file)),chats);
  }catch(e){console.warn(e);if(open===mine)status.textContent='Could not prepare the card. '+(e.message||'')}
};

/* a shared link opens its post or reel once the person is signed in */
const wanted=new URLSearchParams(location.search).get('post');
if(wanted&&/^[0-9a-f-]{36}$/i.test(wanted)){
  let tries=0;
  const wait=setInterval(async()=>{
    if(++tries>120)return clearInterval(wait);
    if(!XDB.live()||!AUTH.uid())return;
    clearInterval(wait);
    history.replaceState(null,'',location.pathname+location.hash);
    try{const [r]=await get('feed_posts?select=is_reel&id=eq.'+wanted);
      if(!r)return toast('This post is not available');
      if(r.is_reel)openPostReel(wanted);else openS('Comments',0,wanted);
    }catch(e){console.warn(e)}
  },1000);
}
})();
