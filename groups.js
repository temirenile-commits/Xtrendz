/* Xtrendz groups: list, creation with friends, and group info where admins add friends. */
(()=>{
if(typeof XDB==='undefined')return;
const get=p=>XDB.rest(p),rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a),inn=a=>'in.('+a.join(',')+')';
const card=h=>"<div class='glass card'>"+h+"</div>";
const later=(id,f)=>setTimeout(()=>{const b=$(id);if(b)Promise.resolve(f(b)).catch(e=>b.innerHTML=card(esc(e.message||'Could not load')))},30);
const pick=list=>list.map(p=>"<label style='display:flex;gap:10px;padding:10px 0'><input type='checkbox' value='"+esc(p.id)+"'>"+esc(p.name)+"</label>").join('');
const chosen=box=>[...box.querySelectorAll('input[type=checkbox]:checked')].map(i=>i.value);
async function friends(){
  const me=AUTH.uid();
  const rows=await get('friend_requests?select=sender_id,recipient_id&status=eq.accepted&or=(sender_id.eq.'+me+',recipient_id.eq.'+me+')');
  const ids=[...new Set(rows.map(r=>r.sender_id===me?r.recipient_id:r.sender_id))];
  return ids.length?(await get('profiles?select=id,username,display_name&id='+inn(ids))).map(p=>({id:p.id,name:p.display_name||p.username})):[];
}
const open=window.xtOpenGroup=async g=>{window.xtGroup=g;await XDB.loadConversations();chatOpen(g.title,true)};
const mine=async()=>{
  const ids=(await get('conversation_members?select=conversation_id&left_at=is.null&user_id=eq.'+AUTH.uid())).map(r=>r.conversation_id);
  return ids.length?get('conversations?select=id,title&conversation_type=eq.group&order=updated_at.desc&id='+inn(ids)):[];
};

const oldList=S.GroupsList,oldCreate=S.CreateGroup;
S.GroupsList=a=>{
  if(!XDB.live())return oldList(a);
  later('xtgl',async box=>{
    const rows=await mine();
    box.innerHTML=rows.length?'':card('No groups yet');
    rows.forEach(g=>{
      const d=document.createElement('div');d.className='glass row';d.style.cssText='cursor:pointer;display:flex;align-items:center;gap:10px';
      const n=document.createElement('b');n.style.flex='1';n.textContent=g.title||'Group';
      const info=document.createElement('span');info.className='sc';info.textContent='Info';
      info.onclick=e=>{e.stopPropagation();openS('GroupInfo',0,g.id)};
      d.onclick=()=>open({id:g.id,title:g.title||'Group'}).catch(e=>toast(e.message));
      d.append(n,info);box.appendChild(d);
    });
  });
  return "<div id='xtgl'>"+card('Loading...')+"</div><span class='sc' onclick='openS(\"CreateGroup\")'>Create group</span>";
};

S.CreateGroup=a=>{
  if(!XDB.live())return oldCreate(a);
  later('xtgm',async box=>{
    const list=await friends();
    box.innerHTML=card('<b>Add friends</b>'+(pick(list)||'<p>Add some friends first, then add them here.</p>'));
    $('xtgb').onclick=async e=>{
      const btn=e.target,name=$('xtgn').value.trim();
      if(name.length<3)return toast('Use at least 3 characters for the name');
      btn.disabled=true;
      try{await rpc('group_create',{p_name:name,p_private:$('xtgp').checked,p_ids:chosen(box)});toast('Group created');openS('GroupsList')}
      catch(x){toast(x.message||'Could not create the group');btn.disabled=false}
    };
  });
  return "<div class='fld'><label>Group name</label><input id='xtgn' maxlength='80' placeholder='e.g. Study Group'></div><label style='display:flex;gap:10px;padding:10px 0'><input type='checkbox' id='xtgp' checked>Private group</label><div id='xtgm'>"+card('Loading...')+"</div><button class='btn' id='xtgb' style='width:100%;padding:13px'>Create group</button>";
};

S.GroupInfo=conv=>{
  conv=conv||(window.xtGroup&&window.xtGroup.id);
  later('xtgi',async box=>{
    const g=await rpc('group_info',{p_conversation:conv});
    box.dataset.conv=conv;
    box.innerHTML=card('<b>'+esc(g.name)+'</b><br><small>'+(g.is_private?'Private':'Public')+' group · '+g.members.length+' members</small>')+
      "<div id='xtgs'></div>"+
      (g.can_add?card('<b>Add friends</b><div id="xtga">'+(pick(g.friends)||'<p>All your friends are already here.</p>')+'</div>'+(g.friends.length?"<button class='btn' id='xtgadd' style='width:100%;padding:12px'>Add to group</button>":'')):'')+
      card('<b>Members</b>'+g.members.map(m=>"<div style='display:flex;justify-content:space-between;padding:8px 0'><span>"+esc(m.name)+"</span><small>"+(m.role==='member'?'':esc(m.role))+"</small></div>").join(''));
    const add=$('xtgadd');
    if(add)add.onclick=async()=>{
      const ids=chosen($('xtga'));if(!ids.length)return toast('Choose a friend');
      add.disabled=true;
      try{const n=await rpc('group_add_friends',{c:g.id,p_ids:ids});toast(n+' added');openS('GroupInfo',1,conv)}
      catch(x){toast(x.message||'Could not add them');add.disabled=false}
    };
    if(window.xtGroupSettings)xtGroupSettings(g,conv,$('xtgs'));
    if(window.xtGroupExtras)xtGroupExtras(g,conv,box);
  });
  return "<div id='xtgi'>"+card('Loading...')+"</div>";
};

/* a Group info button in the open group chat's header */
let busy=false;
setInterval(async()=>{
  const head=CUR==='PrivateChat'&&GR&&document.querySelector('.chd');
  if(!head||$('xtginfo')||busy||!XDB.live())return;
  busy=true;
  try{
    let g=window.xtGroup;
    if(!g||g.title!==CN)g=(await mine()).find(x=>x.title===CN);
    if(g&&!$('xtginfo')&&head.isConnected){
      const b=document.createElement('span');b.id='xtginfo';b.className='sc';b.textContent='Info';b.style.marginLeft='auto';
      b.onclick=e=>{e.stopPropagation();openS('GroupInfo',0,g.id)};head.appendChild(b);
    }
  }catch(e){console.warn(e)}
  busy=false;
},1500);
if(CUR==='GroupsList'||CUR==='CreateGroup')openS(CUR);
})();
