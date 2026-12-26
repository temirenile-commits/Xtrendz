/* 10. Anonymous posts. Admins choose: off, admins only, or everyone. */
(()=>{
if(typeof XDB==='undefined'||!window.xtGroupOpts)return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const MODES=[['off','Off'],['admins','Only admins can post'],['members','Everyone can post']];
const allowed=o=>o.anon_by==='members'||(o.anon_by==='admins'&&o.admin);

async function board(box,conv){
  xtDropOpts(conv);const o=await xtGroupOpts(conv);
  const posts=await rpc('group_anon_list',{c:o.id});
  if(!box.isConnected)return;
  box.innerHTML='';
  if(allowed(o)){
    const c=el('div','glass card'),text=el('textarea'),send=el('button','btn','Post anonymously');
    text.maxLength=1000;text.rows=3;text.placeholder='Say it without your name';text.style.cssText='width:100%;box-sizing:border-box;padding:10px;border-radius:10px;font-size:16px';
    send.style.cssText='width:100%;padding:12px;margin-top:8px';
    send.onclick=async()=>{
      if(!text.value.trim())return toast('Write something first');
      send.disabled=true;
      try{await rpc('group_anon_post',{c:o.id,p_body:text.value});toast('Posted');await board(box,conv)}catch(e){toast(e.message);send.disabled=false}
    };
    c.append(text,send,el('small',null,'Members and group admins never see who wrote it.'));box.appendChild(c);
  }else box.appendChild(el('div','glass card',o.anon_by==='off'?'Anonymous posting is turned off.':'Only admins can post anonymously here.'));
  if(!posts.length)box.appendChild(el('div','glass card','No anonymous posts yet.'));
  posts.forEach(p=>{
    const c=el('div','glass card'),body=el('div',null,p.body),foot=el('div');
    body.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0';
    foot.style.cssText='display:flex;justify-content:space-between;align-items:center';
    foot.appendChild(el('small',null,new Date(p.created_at).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+(p.mine?' · yours':'')));
    if(p.mine||o.admin){
      const del=el('button','sc','Delete');
      del.onclick=async()=>{if(!confirm('Delete this post?'))return;try{await rpc('group_anon_delete',{p_id:p.id});await board(box,conv)}catch(e){toast(e.message)}};
      foot.appendChild(del);
    }
    c.append(el('b',null,'🕶 Anonymous'),body,foot);box.appendChild(c);
  });
}
S.GroupAnon=conv=>{
  setTimeout(()=>{const b=$('xtanon');if(b)board(b,conv).catch(e=>b.textContent=e.message||'Could not load')},30);
  return "<div id='xtanon'><div class='glass card'>Loading...</div></div>";
};

xtGroupSections.push(async(g,conv,s)=>{
  xtDropOpts(conv);const o=await xtGroupOpts(conv);
  const open=el('button','btn','Open anonymous posts');open.style.cssText='width:100%;padding:12px';open.onclick=()=>openS('GroupAnon',0,conv);
  s.append(el('b',null,'Anonymous posts'),el('p',null,(MODES.find(m=>m[0]===o.anon_by)||MODES[0])[1]),open);
  if(!o.admin)return;
  const pick=el('select');pick.style.cssText='width:100%;margin-top:8px';
  MODES.forEach(([v,l])=>pick.add(new Option(l,v,false,o.anon_by===v)));
  pick.onchange=async()=>{try{await rpc('group_set_option',{c:o.id,p_key:'anon_by',p_value:pick.value});xtDropOpts(conv);toast('Saved');openS('GroupInfo',1,conv)}catch(e){toast(e.message)}};
  s.appendChild(pick);
});

/* one row of group tools under the chat header; each tool adds its own chip */
window.xtGroupChip=(id,label,order,run)=>{
  const head=document.querySelector('.chd');if(!head)return;
  let bar=$('xtgbar');
  if(!bar){bar=el('div');bar.id='xtgbar';bar.style.cssText='display:flex;gap:8px;overflow-x:auto;padding:6px 10px;flex:0 0 auto';head.after(bar)}
  let chip=$(id);
  if(!chip){chip=el('button','sc',label);chip.id=id;chip.style.cssText='flex:none;order:'+order;bar.appendChild(chip)}
  chip.onclick=run;
};
setInterval(async()=>{
  const conv=window.xtChatConv&&xtChatConv();if(!conv||!document.querySelector('.chd'))return;
  try{
    const o=await xtGroupOpts(conv);
    if(o.anon_by!=='off')xtGroupChip('xtanonchip','🕶 Anonymous',1,()=>openS('GroupAnon',0,conv));
    else if($('xtanonchip'))$('xtanonchip').remove();
  }catch(e){}
},1500);

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
