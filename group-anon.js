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

/* ---- inside the group chat: member photos and names, and anonymous posts in the message list ---- */
const css=el('style',null,`#tlx .xtfaced{position:relative;padding-left:44px!important}
.xtface{position:absolute;left:0;top:4px;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:#6b4fd8 center/cover no-repeat;color:#fff;font-weight:700;cursor:pointer}
.xtanonmsg{position:relative;padding-left:44px;margin:6px 0;text-align:left}.xtanonmsg .xtface{cursor:default;background-color:#444b55}
.xtanonmsg .xtbody{display:inline-block;max-width:80%;background:#14181dcc;color:#fff;border-radius:18px;padding:8px 14px;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left}
.xtanonmsg b,.xtanonmsg small{display:block}.xtanonmsg small{opacity:.6;font-size:11px}`);
document.head.appendChild(css);
const chatConv=()=>(window.xtChatConv&&xtChatConv())||null;
let data={conv:null,posts:[],people:{},times:{}},loading=false,loadedAt=0,anonFor=null;
const plain=s=>{const t=document.createElement('textarea');t.innerHTML=s||'';return t.value};

async function refresh(conv){
  if(loading)return;
  loading=true;
  try{
    const o=await xtGroupOpts(conv),id=encodeURIComponent(conv);
    const [posts,members,msgs]=await Promise.all([
      rpc('group_anon_list',{c:o.id}),
      XDB.rest('conversation_members?select=user_id,profiles(display_name,username,avatar_url)&conversation_id=eq.'+id),
      XDB.rest('messages?select=id,created_at&conversation_id=eq.'+id+'&order=created_at.desc&limit=500')]);
    const people={},times={};
    members.forEach(m=>{const p=m.profiles;if(!p)return;const n=p.display_name||p.username,u=p.avatar_url;
      /* two members with the same name: show the letter rather than the wrong face */
      people[n]=n in people?'':(typeof u==='string'&&u.startsWith(SB.url+'/storage/v1/object/public/profile-avatars/')&&!/["\\\s]/.test(u)?u:'')});
    msgs.forEach(m=>times[m.id]=Date.parse(m.created_at));
    data={conv,posts:posts.slice().reverse(),people,times};
  }catch(e){console.warn(e)}
  loading=false;loadedAt=Date.now();decorate();
}

function face(row,name){
  if(row.querySelector('.xtface'))return;
  const f=el('span','xtface'),u=data.people[name];
  if(u)f.style.backgroundImage='url("'+u+'")';else f.textContent=(name[0]||'?').toUpperCase();
  const visit=e=>{e.stopPropagation();person(name)};
  f.onclick=visit;row.classList.add('xtfaced');row.appendChild(f);
  const label=[...row.querySelectorAll('*')].find(n=>!n.childElementCount&&n!==f&&!n.closest('.rp')&&n.textContent.trim()===name);
  if(label){label.style.cursor='pointer';label.onclick=visit}
}
function anonNode(p){
  const n=el('div','xtanonmsg'),body=el('div','xtbody');
  n.dataset.id=p.id;
  body.append(el('b',null,p.mine?'Anonymous (you)':'Anonymous'),el('span',null,p.body),el('small',null,new Date(p.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})));
  n.append(el('span','xtface','A'),body);
  return n;
}
function decorate(){
  const conv=chatConv(),list=$('tlx');
  if(anonFor&&anonFor!==conv)setAnon(null);
  if(!conv||!list||data.conv!==conv)return;
  const rows=[...list.querySelectorAll('.mw')],chat=CV[CN]||[];
  rows.forEach((row,i)=>{const m=chat[i];if(m&&!m.me&&m.by)face(row,plain(m.by))});
  list.querySelectorAll('.xtanonmsg').forEach(n=>{if(!data.posts.some(p=>p.id===n.dataset.id))n.remove()});
  data.posts.forEach(p=>{
    if([...list.querySelectorAll('.xtanonmsg')].some(n=>n.dataset.id===p.id))return;
    const at=Date.parse(p.created_at);
    const next=rows.find((row,i)=>{const m=chat[i];return m&&data.times[m.dbid]>at});
    if(next)next.parentNode.insertBefore(anonNode(p),next);
    else(rows.length?rows[rows.length-1].parentNode:list).appendChild(anonNode(p));
  });
}
new MutationObserver(decorate).observe(document.body,{childList:true,subtree:true});
setInterval(()=>{
  const conv=chatConv();decorate();
  if(conv&&$('tlx')&&XDB.live()&&(data.conv!==conv||Date.now()-loadedAt>5000))refresh(conv);
},700);

/* Anonymous mode: the next messages typed in the chat are posted without a name */
function setAnon(conv){
  anonFor=conv;
  let note=$('xtanonnote');
  if(!conv){if(note)note.remove();return}
  const bar=document.querySelector('.cmpz');if(!bar)return;
  if(!note){note=el('button','sc','🕶 Posting as Anonymous (text only). Tap to stop');note.id='xtanonnote';note.type='button';note.style.cssText='display:block;margin:4px auto';note.onclick=()=>setAnon(null);bar.before(note)}
}
document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('#xtquick button');
  if(!b||!/Anonymous/.test(b.textContent))return;
  e.stopPropagation();
  const conv=chatConv();if(!conv)return;
  if(anonFor)return setAnon(null);
  try{
    xtDropOpts(conv);const o=await xtGroupOpts(conv);
    if(!allowed(o))return toast(o.anon_by==='off'?'Anonymous posting is turned off.':'Only admins can post anonymously here.');
    setAnon(conv);const box=$('cIx');if(box)box.focus();
  }catch(x){toast(x.message||'Something went wrong')}
},true);
const sendChat=window.cSend;
let posting=false;
window.cSend=function(...a){
  const conv=chatConv();
  if(!anonFor||anonFor!==conv)return sendChat.apply(this,a);
  const box=$('cIx'),text=box&&box.value.trim();
  if(!text||posting)return;
  posting=true;
  (async()=>{
    try{
      const o=await xtGroupOpts(conv);
      await rpc('group_anon_post',{c:o.id,p_body:text});
      box.value='';box.dispatchEvent(new Event('input'));
      loadedAt=0;await refresh(conv);
      const mine=document.querySelectorAll('#tlx .xtanonmsg');if(mine.length)mine[mine.length-1].scrollIntoView({block:'nearest'});
    }catch(x){toast(x.message||'Could not post')}
    posting=false;
  })();
};
/* while anonymous mode is on, nothing may be sent under the writer's name */
const stop=()=>toast('Anonymous posts are text only. Turn Anonymous off to send this.');
const attach=window.attachMsgFile;
if(attach)window.attachMsgFile=function(...a){if(anonFor&&anonFor===chatConv())return stop();return attach.apply(this,a)};
const send=XDB.sendMessage;
XDB.sendMessage=function(...a){
  if(anonFor&&anonFor===chatConv()){stop();return Promise.reject(new Error('Anonymous mode is on'))}
  return send.apply(XDB,a);
};

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
