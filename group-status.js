/* 9. Group status: 24-hour stories for one group. Everyone can post unless admins limit it to themselves. */
(()=>{
if(typeof XDB==='undefined'||!window.xtGroupOpts)return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const head=extra=>Object.assign({apikey:SB.anonKey,Authorization:'Bearer '+apiTok()},extra);
const enc=p=>p.split('/').map(encodeURIComponent).join('/');
const list=id=>XDB.rest('group_statuses?select=id,author_id,body,media_path,mime_type,created_at,profiles(username,display_name)&community_id=eq.'+id+'&expires_at=gt.'+new Date().toISOString()+'&order=created_at.asc&limit=100');
const who=s=>s.author_id===AUTH.uid()?'You':(s.profiles&&(s.profiles.display_name||s.profiles.username))||'Member';
const ago=t=>{const m=Math.max(1,Math.round((Date.now()-new Date(t))/60000));return m<60?m+'m ago':Math.floor(m/60)+'h ago'};
const seen=id=>{try{return +localStorage.getItem('xtgst:'+id)||0}catch(e){return 0}};
const markSeen=(id,t)=>{try{localStorage.setItem('xtgst:'+id,Math.max(seen(id),new Date(t).getTime()))}catch(e){}};

document.head.appendChild(el('style',null,`
.xgs-ring{width:64px;height:64px;border-radius:50%;padding:3px;background:#6b7280;cursor:pointer;flex:none;border:0}
.xgs-ring.new{background:linear-gradient(45deg,#f59e0b,#ec4899,#8b5cf6)}
.xgs-ring span{display:flex;width:100%;height:100%;border-radius:50%;background:#1f2430 center/cover;color:#fff;align-items:center;justify-content:center;font-weight:700;font-size:22px;border:2px solid #000}
.xgs{position:fixed;inset:0;z-index:9999;background:#000;color:#fff;display:flex;flex-direction:column}
.xgs-bars{display:flex;gap:4px;padding:10px 10px 0}.xgs-bars i{flex:1;height:3px;background:#fff4;border-radius:2px;overflow:hidden}.xgs-bars b{display:block;height:100%;width:0;background:#fff}
.xgs-top{display:flex;align-items:center;gap:10px;padding:10px 14px}.xgs-top div{flex:1;min-width:0}.xgs-top small{display:block;opacity:.7}
.xgs-top button{background:none;border:0;color:#fff;font-size:20px;padding:6px 10px;cursor:pointer}
.xgs-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;position:relative;cursor:pointer;user-select:none}
.xgs-stage img,.xgs-stage video{max-width:100%;max-height:100%;object-fit:contain}
.xgs-text{padding:24px;font-size:24px;text-align:center;overflow-wrap:anywhere;white-space:pre-wrap}
.xgs-cap{padding:12px 20px 22px;text-align:center;overflow-wrap:anywhere;white-space:pre-wrap}`));

let closeViewer=null;
async function mediaUrl(path){
  const r=await fetch(SB.url+'/storage/v1/object/sign/group-status/'+enc(path),{method:'POST',headers:head({'Content-Type':'application/json'}),body:JSON.stringify({expiresIn:3600})});
  if(!r.ok)throw new Error('Could not open this status');
  return SB.url+'/storage/v1'+(await r.json()).signedURL;
}
function view(o,rows,done){
  if(closeViewer)closeViewer();
  const root=el('div','xgs'),bars=el('div','xgs-bars'),top=el('div','xgs-top'),stage=el('div','xgs-stage'),cap=el('div','xgs-cap');
  const info=el('div'),name=el('b'),when=el('small'),del=el('button',null,'🗑'),x=el('button',null,'✕');
  del.setAttribute('aria-label','Delete status');x.setAttribute('aria-label','Close');
  info.append(name,when);top.append(info,del,x);root.append(bars,top,stage,cap);
  rows.forEach(()=>bars.appendChild(el('i')).appendChild(el('b')));
  let at=rows.findIndex(r=>new Date(r.created_at).getTime()>seen(o.id));if(at<0)at=0;
  let timer=0,turn=0;
  const close=closeViewer=()=>{clearInterval(timer);turn++;root.remove();removeEventListener('hashchange',close);closeViewer=null;done&&done()};
  const show=async i=>{
    if(i>=rows.length)return close();
    at=Math.max(0,i);const s=rows[at],mine=++turn;clearInterval(timer);stage.innerHTML='';
    [...bars.children].forEach((b,n)=>b.firstChild.style.width=n<at?'100%':'0');
    name.textContent=who(s)+' · '+o.name;when.textContent=ago(s.created_at);
    del.style.display=s.author_id===AUTH.uid()||o.admin?'':'none';
    cap.textContent=s.media_path?s.body:'';
    let video=null;
    if(!s.media_path)stage.appendChild(el('div','xgs-text',s.body));
    else try{
      const u=await mediaUrl(s.media_path);if(mine!==turn)return;
      const m=el(/^video/.test(s.mime_type)?'video':'img');
      if(m.tagName==='VIDEO'){video=m;m.playsInline=true;m.autoplay=true;m.onended=()=>show(at+1);m.play&&m.play().catch(()=>{m.muted=true;m.play().catch(()=>{})})}else m.alt=s.body||'Status picture';
      m.src=u;stage.appendChild(m);
    }catch(e){if(mine!==turn)return;stage.appendChild(el('div','xgs-text',e.message))}
    markSeen(o.id,s.created_at);
    let ran=0;timer=setInterval(()=>{
      const part=video?(video.duration?video.currentTime/video.duration:0):(ran+=100)/6000;
      bars.children[at].firstChild.style.width=Math.min(100,part*100)+'%';
      if(!video&&part>=1)show(at+1);
    },100);
  };
  stage.onclick=e=>show(e.clientX<innerWidth/3?at-1:at+1);
  x.onclick=close;
  del.onclick=async()=>{
    clearInterval(timer);
    if(!confirm('Delete this status?'))return show(at);
    try{await XDB.rest('group_statuses?id=eq.'+rows[at].id,'DELETE');toast('Deleted');close()}catch(e){toast(e.message);show(at)}
  };
  addEventListener('hashchange',close);document.body.appendChild(root);show(at);
}

function composer(o,done){
  if(closeViewer)closeViewer();
  const root=el('div','xgs'),top=el('div','xgs-top'),x=el('button',null,'✕'),box=el('div');
  x.setAttribute('aria-label','Close');top.append(el('div',null,'New status for '+o.name),x);
  box.style.cssText='padding:14px;display:flex;flex-direction:column;gap:12px;overflow-y:auto';
  const text=el('textarea');text.maxLength=500;text.rows=4;text.placeholder='Type a status or a caption';text.style.cssText='width:100%;box-sizing:border-box;padding:12px;border-radius:12px;font-size:16px';
  const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime';
  const post=el('button','btn','Post status');post.style.padding='13px';
  box.append(text,file,post,el('small',null,'Members of this group see it for 24 hours. Videos up to 25 MB.'));root.append(top,box);
  const close=closeViewer=()=>{root.remove();removeEventListener('hashchange',close);closeViewer=null};
  x.onclick=close;
  post.onclick=async()=>{
    const body=text.value.trim();let f=file.files[0];
    if(!body&&!f)return toast('Write something or choose a picture');
    post.disabled=true;post.textContent='Posting...';
    try{
      const row={community_id:o.id,body};
      if(f){
        if(/^image/.test(f.type)&&window.xtCompress)f=await xtCompress(f).catch(()=>f);
        if(f.size>25*1024*1024)throw new Error('Choose a file under 25 MB');
        const path=o.id+'/'+AUTH.uid()+'/'+Date.now()+'.'+((f.type.split('/')[1]||'bin').replace('quicktime','mov'));
        const r=await fetch(SB.url+'/storage/v1/object/group-status/'+path,{method:'POST',headers:head({'Content-Type':f.type}),body:f});
        if(!r.ok)throw new Error('The file could not be uploaded');
        row.media_path=path;row.mime_type=f.type;
      }
      await XDB.rest('group_statuses','POST',row,'return=minimal');
      toast('Status posted');close();done&&done();
    }catch(e){toast(/row-level security/i.test(e.message)?'Only admins can post status in this group':e.message||'Could not post');post.disabled=false;post.textContent='Post status'}
  };
  addEventListener('hashchange',close);document.body.appendChild(root);
}

const ring=(o,rows)=>{
  const b=el('button','xgs-ring'),face=el('span',null,o.avatar_path?'':(o.name||'G').trim().charAt(0).toUpperCase());
  if(o.avatar_path)face.style.backgroundImage='url("'+SB.url+'/storage/v1/object/public/community-media/'+enc(o.avatar_path)+'")';
  if(rows.some(r=>new Date(r.created_at).getTime()>seen(o.id)))b.classList.add('new');
  b.appendChild(face);b.setAttribute('aria-label','Group status');return b;
};

/* the block on Group info */
xtGroupSections.push(async(g,conv,s)=>{
  xtDropOpts(conv);const o=await xtGroupOpts(conv);
  const row=el('div');row.style.cssText='display:flex;align-items:center;gap:12px;margin:10px 0';
  const can=o.status_by==='members'||o.admin;
  const draw=async()=>{
    const rows=await list(o.id);row.innerHTML='';
    const b=ring(o,rows);b.onclick=()=>rows.length?view(o,rows,draw):can?composer(o,draw):toast('No status yet');
    const label=el('div',null,rows.length?rows.length+(rows.length===1?' update':' updates')+' · tap to watch':'No status yet');label.style.flex='1';
    row.append(b,label);
    if(can){const add=el('button','sc','+ Add');add.onclick=()=>composer(o,draw);row.appendChild(add)}
  };
  s.append(el('b',null,'Group status'),row);
  if(!can)s.appendChild(el('small',null,'Only admins can post status here.'));
  if(o.admin){
    const b=el('button','btn',o.status_by==='members'?'Allow only admins to post status':'Let everyone post status');b.style.cssText='width:100%;padding:12px;margin-top:8px';
    b.onclick=async()=>{b.disabled=true;try{await rpc('group_set_option',{c:o.id,p_key:'status_by',p_value:o.status_by==='members'?'admins':'members'});xtDropOpts(conv);toast('Saved');openS('GroupInfo',1,conv)}catch(e){toast(e.message);b.disabled=false}};
    s.appendChild(b);
  }
  await draw();
});

/* the ring in the group chat header */
let busy=false,last=0;
setInterval(async()=>{
  const conv=window.xtChatConv&&xtChatConv(),headEl=conv&&document.querySelector('.chd');
  if(!headEl||busy)return;
  const old=headEl.querySelector('#xtgsh');
  if(old&&old.dataset.conv===conv&&Date.now()-last<20000)return;
  busy=true;
  try{
    const o=await xtGroupOpts(conv),rows=await list(o.id);last=Date.now();
    const b=ring(o,rows);b.id='xtgsh';b.dataset.conv=conv;b.style.cssText='width:40px;height:40px';b.firstChild.style.fontSize='15px';
    b.onclick=e=>{e.stopPropagation();const again=()=>{last=0};rows.length?view(o,rows,again):(o.status_by==='members'||o.admin)?composer(o,again):toast('No status yet')};
    const prev=headEl.querySelector('#xtgsh');if(prev)prev.remove();
    const info=headEl.querySelector('#xtginfo');if(info){b.style.marginLeft='auto';info.style.marginLeft='8px';headEl.insertBefore(b,info)}else{b.style.marginLeft='auto';headEl.appendChild(b)}
  }catch(e){console.warn(e);last=Date.now()}
  busy=false;
},1500);

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
