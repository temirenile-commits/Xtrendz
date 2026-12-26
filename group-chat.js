/* Group chat features. Each section adds itself to the Group info screen; the server enforces every rule. */
(()=>{
if(typeof XDB==='undefined')return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const card=h=>"<div class='glass card'>"+h+"</div>";
const later=(id,f)=>setTimeout(()=>{const b=$(id);if(b)Promise.resolve(f(b)).catch(e=>b.innerHTML=card(esc(e.message||'Could not load')))},30);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(label,run)=>{const b=el('button','btn',label);b.style.cssText='width:100%;padding:12px;margin-top:8px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};return b};
const sections=window.xtGroupSections=[];
window.xtGroupExtras=(g,conv,box)=>sections.forEach(f=>{
  const s=el('div','glass card');box.appendChild(s);
  Promise.resolve(f(g,conv,s)).catch(e=>{console.warn(e);s.remove()});
});

/* 4. Every group has its own wallet. The owner switches it on once. */
sections.push((g,conv,s)=>{
  s.append(el('b','','Group wallet'),button('Open group wallet',()=>openS('GroupWallet',0,g.id)));
});
S.GroupWallet=c=>{
  later('xtgwl',async box=>{
    const open=async()=>{box.innerHTML='';const inner=el('div');box.appendChild(inner);await xtWalletShow(inner,c)};
    try{await open()}
    catch(e){
      if(!/not found/i.test(e.message))throw e;
      const row=(await XDB.rest('communities?select=owner_id&id=eq.'+encodeURIComponent(c)))[0];
      box.innerHTML=card('This group does not have a wallet yet.');
      if(row&&row.owner_id===AUTH.uid())box.firstChild.appendChild(button('Switch on group wallet',async()=>{await rpc('group_wallet_activate',{p_community:c});await open()}));
      else box.firstChild.appendChild(el('p','','Only the group owner can switch it on.'));
    }
  });
  return "<div id='xtgwl'>"+card('Loading...')+"</div>";
};

/* 5. Tagging: @name for any member, @all for the owner and one chosen admin. */
const cache=new Map();
const tagInfo=window.xtTagInfo=async conv=>{
  const hit=cache.get(conv);
  if(hit&&Date.now()-hit.at<30000)return hit.v;
  const v=await rpc('group_tag_info',{p_conversation:conv});cache.set(conv,{at:Date.now(),v});return v;
};
addEventListener('hashchange',()=>tagBar.remove());
const chatConv=window.xtChatConv=()=>{const c=CUR==='PrivateChat'&&GR&&IB.find(c=>c.n===CN&&c.k==='g');return c&&c.dbid||null};
window.xtOpenConversation=async conv=>{const g=await rpc('group_info',{p_conversation:conv});await xtOpenGroup({id:conv,title:g.name})};
sections.push(async(g,conv,s)=>{
  cache.delete(conv);const t=await tagInfo(conv),two=t.members.filter(m=>m.role==='owner'||m.tagger);
  s.append(el('b','','Tagging'),el('p','','Type @ in the chat to tag someone. @all can be used by: '+two.map(m=>m.name).join(' and ')));
  if(!t.owner)return;
  const pick=el('select');pick.style.width='100%';pick.add(new Option('Only me',''));
  t.members.filter(m=>m.role!=='owner').forEach(m=>pick.add(new Option(m.name,m.id,false,m.tagger)));
  s.append(el('small','','Second @all admin (they become an admin)'),pick,button('Save @all admin',async()=>{
    await rpc('group_set_tagger',{c:t.id,p_user:pick.value||null});toast('Saved');openS('GroupInfo',1,conv);
  }));
});
const tagBar=el('div');tagBar.id='xtat';tagBar.style.cssText='display:flex;position:fixed;left:0;right:0;z-index:30;align-items:center;gap:8px;overflow-x:auto;padding:6px 10px';
document.addEventListener('input',async e=>{
  const box=e.target;if(box.id!=='cIx')return;
  const typed=()=>/(^|\s)@([A-Za-z0-9_.]*)$/.exec(box.value.slice(0,box.selectionStart));
  const conv=chatConv();
  if(!conv||!typed()){tagBar.remove();return}
  try{
    const t=await tagInfo(conv),m=typed();if(!m||!box.isConnected){tagBar.remove();return}
    const q=m[2].toLowerCase();
    const list=(t.can_tag_all?[{username:'all',name:'Everyone'}]:[]).concat(t.members.filter(x=>x.id!==AUTH.uid()))
      .filter(x=>x.username.toLowerCase().startsWith(q)||x.name.toLowerCase().startsWith(q)).slice(0,8);
    tagBar.innerHTML='';
    list.forEach(x=>{const b=el('button','sc','@'+x.username);b.type='button';b.style.flex='none';
      b.onclick=()=>{const at=box.selectionStart,head=box.value.slice(0,at).replace(/@[A-Za-z0-9_.]*$/,'@'+x.username+' ');
        box.value=head+box.value.slice(at);box.focus();box.setSelectionRange(head.length,head.length);tagBar.remove()};
      tagBar.appendChild(b)});
    if(!list.length){tagBar.remove();return}
    document.body.appendChild(tagBar);
    tagBar.style.bottom=(innerHeight-box.closest('.cmpz').getBoundingClientRect().top+4)+'px';
  }catch(x){console.warn(x)}
});
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.cmpz .cb'))tagBar.remove()});
const drawBubble=window.bub;
window.bub=function(x,i,...a){
  const html=drawBubble.call(this,x,i,...a);
  return GR?html.replace(/(^|[\s>])@([A-Za-z0-9_.]{2,40})/g,'$1<b>@$2</b>'):html;
};

/* the chat header shows the real number of members */
setInterval(async()=>{
  if(tagBar.isConnected&&(CUR!=='PrivateChat'||!$('cIx')||!$('cIx').value))tagBar.remove();
  const conv=chatConv(),line=conv&&document.querySelector('.chd .m small');
  if(!line)return;
  try{const n=(await tagInfo(conv)).members.length,text=n+(n===1?' member':' members');if(line.isConnected&&line.textContent!==text)line.textContent=text}catch(e){}
},1500);

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
