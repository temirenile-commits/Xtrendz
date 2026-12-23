/* Xtrendz groups: real creation and a real list, using the existing group conversations. */
(()=>{
if(typeof XDB==='undefined')return;
const get=p=>XDB.rest(p),inn=a=>'in.('+a.join(',')+')';
const card=h=>"<div class='glass card'>"+h+"</div>";
const mine=async()=>(await get('conversation_members?select=conversation_id&user_id=eq.'+AUTH.uid())).map(r=>r.conversation_id);
const later=(id,f)=>setTimeout(()=>{const b=$(id);if(b)f(b).catch(e=>b.innerHTML=card(esc(e.message||'Could not load')))},30);
const oldList=S.GroupsList,oldCreate=S.CreateGroup;
const open=async name=>{await XDB.loadConversations();chatOpen(name,true)};
S.GroupsList=a=>{
  if(!XDB.live())return oldList(a);
  later('xtgl',async box=>{
    const ids=await mine();
    const rows=ids.length?await get('conversations?select=id,title&conversation_type=eq.group&order=updated_at.desc&id='+inn(ids)):[];
    box.innerHTML=rows.length?'':card('No groups yet');
    rows.forEach(g=>{const d=document.createElement('div');d.className='glass row';d.style.cursor='pointer';d.textContent=g.title||'Group';d.onclick=()=>open(g.title||'Group').catch(e=>toast(e.message));box.appendChild(d)});
  });
  return "<div id='xtgl'>"+card('Loading...')+"</div><span class='sc' onclick='openS(\"CreateGroup\")'>Create group</span>";
};
S.CreateGroup=a=>{
  if(!XDB.live())return oldCreate(a);
  later('xtgm',async box=>{
    const ids=await mine();
    const direct=ids.length?(await get('conversations?select=id&conversation_type=eq.direct&id='+inn(ids))).map(c=>c.id):[];
    const others=direct.length?await get('conversation_members?select=user_id&user_id=neq.'+AUTH.uid()+'&conversation_id='+inn(direct)):[];
    const people=others.length?await get('profiles?select=id,username,display_name&id='+inn([...new Set(others.map(o=>o.user_id))])):[];
    box.innerHTML=card('<b>Add members</b>'+(people.map(p=>"<label style='display:flex;gap:10px;padding:10px 0'><input type='checkbox' value='"+p.id+"'>"+esc(p.display_name||p.username)+"</label>").join('')||'<p>Start a chat with someone to add them here.</p>'));
    $('xtgb').onclick=async e=>{
      const btn=e.target,name=$('xtgn').value.trim();
      if(!name)return toast('Enter a group name');
      btn.disabled=true;
      try{
        await XDB.rest('rpc/create_group_conversation','POST',{p_title:name,p_member_ids:[...box.querySelectorAll('input:checked')].map(i=>i.value)});
        toast('Group created');openS('GroupsList');
      }catch(x){toast(x.message||'Could not create the group');btn.disabled=false}
    };
  });
  return "<div class='fld'><label>Group name</label><input id='xtgn' maxlength='120' placeholder='e.g. Study Group'></div><div id='xtgm'>"+card('Loading...')+"</div><button class='btn' id='xtgb' style='width:100%;padding:13px'>Create group</button>";
};
if(CUR==='GroupsList'||CUR==='CreateGroup')openS(CUR);
})();
