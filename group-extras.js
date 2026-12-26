/* Group chat: sticker switch and more. */
(()=>{
if(typeof XDB==='undefined'||!window.xtGroupOpts)return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};

/* 7. Admins turn stickers on or off. The server refuses them when off. */
xtGroupSections.push(async(g,conv,s)=>{
  xtDropOpts(conv);const o=await xtGroupOpts(conv);
  s.append(el('b','','Stickers'),el('p','',o.stickers_on?'Stickers are allowed in this group.':'Admins have turned stickers off.'));
  if(!o.admin)return;
  const b=el('button','btn',o.stickers_on?'Turn stickers off':'Allow stickers');b.style.cssText='width:100%;padding:12px';
  b.onclick=async()=>{b.disabled=true;try{await rpc('group_set_option',{c:o.id,p_key:'stickers_on',p_value:String(!o.stickers_on)});xtDropOpts(conv);toast('Saved');openS('GroupInfo',1,conv)}catch(e){toast(e.message);b.disabled=false}};
  s.append(b);
});
const attach=window.attachMsgFile;
window.attachMsgFile=async function(file,...more){
  const conv=xtChatConv();
  if(conv&&/^sticker-/.test(file&&file.name||'')){
    try{if(!(await xtGroupOpts(conv,5000)).stickers_on)return toast('Stickers are turned off in this group')}catch(e){}
  }
  return attach.call(this,file,...more);
};

/* 8. The group's media history: photos, videos, voice notes, files and links. */
const signed=async paths=>{
  if(!paths.length)return {};
  const r=await fetch(SB.url+'/storage/v1/object/sign/message-attachments',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600,paths})});
  if(!r.ok)throw new Error('Could not open the files');
  return Object.fromEntries((await r.json()).filter(x=>x.signedURL).map(x=>[x.path,SB.url+'/storage/v1'+x.signedURL]));
};
const kindOf=a=>/^image\//.test(a.mime_type)?'Photos & videos':/^video\//.test(a.mime_type)?'Photos & videos':/^audio\//.test(a.mime_type)?'Voice & audio':'Files';
async function history(box,conv){
  const c=encodeURIComponent(conv);
  const [files,texts]=await Promise.all([
    XDB.rest('message_attachments?select=storage_path,file_name,mime_type,created_at,messages!inner(conversation_id,deleted_at)&messages.conversation_id=eq.'+c+'&messages.deleted_at=is.null&order=created_at.desc&limit=200'),
    XDB.rest('messages?select=body,created_at&conversation_id=eq.'+c+'&deleted_at=is.null&body=ilike.*http*&order=created_at.desc&limit=100')]);
  const list=files.filter(a=>!/^sticker-/.test(a.file_name||'')),urls=await signed(list.map(a=>a.storage_path));
  const links=texts.flatMap(t=>(t.body.match(/https?:\/\/[^\s<>"']+/g)||[]).map(url=>({url,at:t.created_at})));
  const names=['Photos & videos','Voice & audio','Files','Links'],bar=el('div'),view=el('div');
  bar.style.cssText='display:flex;gap:8px;overflow-x:auto;padding:8px 0';
  const show=name=>{
    [...bar.children].forEach(b=>b.classList.toggle('on',b.textContent===name));view.innerHTML='';view.style.cssText='';
    const rows=name==='Links'?links:list.filter(a=>kindOf(a)===name);
    if(!rows.length)return view.appendChild(el('div','glass card','Nothing here yet'));
    if(name==='Photos & videos')view.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:6px';
    rows.forEach(a=>{
      const u=name==='Links'?a.url:urls[a.storage_path];if(!u)return;
      const when=new Date(a.at||a.created_at).toLocaleDateString();
      if(name==='Photos & videos'){
        const m=el(/^video/.test(a.mime_type)?'video':'img');m.src=u;m.style.cssText='width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px';
        if(m.tagName==='VIDEO'){m.controls=true;m.preload='metadata';m.playsInline=true}else{m.alt=a.file_name||'Photo';m.onclick=()=>window.open(u,'_blank','noopener')}
        return view.appendChild(m);
      }
      const card=el('div','glass card');
      if(name==='Voice & audio'){const m=el('audio');m.controls=true;m.preload='none';m.src=u;m.style.width='100%';card.append(el('small','',when),m)}
      else{const l=el('a','',name==='Links'?a.url:a.file_name||'File');l.href=u;l.target='_blank';l.rel='noopener noreferrer';l.style.cssText='color:inherit;overflow-wrap:anywhere;display:block';card.append(l,el('small','',when))}
      view.appendChild(card);
    });
  };
  names.forEach(n=>{const b=el('button','sc',n);b.style.flex='none';b.onclick=()=>show(n);bar.appendChild(b)});
  box.innerHTML='';box.append(bar,view);show(names[0]);
}
S.GroupMedia=conv=>{
  setTimeout(()=>{const b=$('xtgmh');if(b)history(b,conv).catch(e=>b.textContent=e.message||'Could not load')},30);
  return "<div id='xtgmh'><div class='glass card'>Loading...</div></div>";
};
xtGroupSections.push((g,conv,s)=>{
  const b=el('button','btn','Photos, voice notes, files and links');b.style.cssText='width:100%;padding:12px';b.onclick=()=>openS('GroupMedia',0,conv);
  s.append(el('b','','Media history'),b);
});

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
