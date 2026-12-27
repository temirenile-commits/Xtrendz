/* One group page: photo header, then Overview, Members, Settings and Wallet tabs. Replaces the chat info screen for groups. */
(()=>{
const get=p=>XDB.rest(p),rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{}),q=encodeURIComponent;
const say=e=>toast((e&&e.message)||'Something went wrong');
const card=h=>"<div class='glass card'>"+h+"</div>";
const TABS=['Overview','Members','Settings','Wallet'];
let tab=0,G=null,convId=null;
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.gpa{width:96px;height:96px;border-radius:50%;margin:0 auto 10px;background:#8883 center/cover;display:flex;align-items:center;justify-content:center;font-size:36px}
.gpt{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid #8884;margin:12px 0}.gpt button{font:inherit;color:var(--mut);background:none;border:0;border-bottom:3px solid transparent;padding:12px 0}.gpt button.on{color:inherit;border-color:currentColor;font-weight:600}
.gpg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.gpg>*{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;background:#8883}
.gpl{display:block;color:inherit;padding:8px 0;overflow-wrap:anywhere}.gpb{display:block;width:100%;margin:8px 0}`}));
const button=(text,fn)=>{const b=document.createElement('button');b.className='fol gpb';b.textContent=text;b.onclick=async()=>{b.disabled=true;try{await fn(b)}catch(e){say(e)}b.disabled=false};return b};
const box=()=>$('xgp'),pane=i=>box().querySelector(`[data-p='${i}']`);
const sort=el=>{const h=((el.querySelector&&el.querySelector('b,h3,h4'))||el).textContent.toLowerCase();
  return /wallet|signer/.test(h)?3:/media|shared|links|files/.test(h)?0:/member/.test(h)?1:2};
function show(i){
  tab=Math.max(0,Math.min(3,i));
  box().querySelectorAll('.gpt button').forEach((b,j)=>b.classList.toggle('on',j===tab));
  box().querySelectorAll('[data-p]').forEach((p,j)=>p.hidden=j!==tab);
  if(tab===3)wallet();
}
async function media(el){
  const rows=await get('messages?select=body,message_attachments(storage_path,file_name,mime_type)&deleted_at=is.null&conversation_id=eq.'+q(convId)+'&order=created_at.desc&limit=200');
  const all=rows.flatMap(r=>r.message_attachments||[]),pics=all.filter(a=>/^(image|video)\//.test(a.mime_type)),files=all.filter(a=>!pics.includes(a));
  const links=[...new Set(rows.flatMap(r=>String(r.body||'').match(/https?:\/\/[^\s<>"']+/g)||[]))];
  const url=a=>XDB.mediaUrl({bucket_id:'message-attachments',object_path:a.storage_path,visibility:'private'}).catch(()=>'');
  el.innerHTML=card('<b>Photos and videos ('+pics.length+')</b><div class="gpg" style="margin-top:8px"></div>')
    +card('<b>Shared links ('+links.length+')</b>'+links.slice(0,30).map(l=>`<a class='gpl' href='${esc(l)}' target='_blank' rel='noopener noreferrer'>${esc(l)}</a>`).join(''))
    +card('<b>Shared files ('+files.length+')</b><div></div>');
  const grid=el.querySelector('.gpg'),list=el.lastElementChild.lastElementChild;
  for(const a of pics.slice(0,30)){const u=await url(a);if(!u)continue;const m=document.createElement(a.mime_type[0]==='v'?'video':'img');m.src=u;if(m.tagName==='VIDEO'){m.controls=true;m.preload='metadata'}else m.onclick=()=>window.open(u,'_blank','noopener');grid.appendChild(m)}
  for(const a of files.slice(0,30)){const u=await url(a),l=document.createElement('a');l.className='gpl';l.textContent=a.file_name||'File';if(u){l.href=u;l.target='_blank';l.rel='noopener'}list.appendChild(l)}
}
function members(el){
  el.innerHTML=card('<b>'+G.members.length+' members</b>'+G.members.map(m=>"<div style='display:flex;justify-content:space-between;padding:10px 0'><span>"+esc(m.name)+"</span><small>"+(m.role==='member'?'':esc(m.role))+"</small></div>").join(''));
  if(!G.can_add)return;
  const add=document.createElement('div');add.className='glass card';
  add.innerHTML='<b>Add from friends</b>'+(G.friends.map(f=>"<label style='display:flex;gap:10px;padding:8px 0'><input type='checkbox' value='"+esc(f.id)+"'>"+esc(f.name)+"</label>").join('')||'<p>All your friends are already here.</p>');
  if(G.friends.length)add.appendChild(button('Add to group',async()=>{
    const ids=[...add.querySelectorAll('input:checked')].map(i=>i.value);if(!ids.length)return toast('Choose a friend');
    toast(await rpc('group_add_friends',{c:G.id,p_ids:ids})+' added');openS('GroupInfo',1,convId)}));
  const link=async reset=>{
    const url=location.origin+'/#join='+await rpc('group_invite_link',{c:G.id,p_reset:reset});
    if(reset)return toast('Old link turned off');
    if(navigator.share)await navigator.share({title:G.name,url}).catch(()=>{});
    else{await navigator.clipboard.writeText(url);toast('Group link copied')}
  };
  const share=document.createElement('div');share.className='glass card';share.innerHTML='<b>\ud83d\udd87\ufe0f Group link</b>';
  share.append(button('Share group link',()=>link(false)),button('Reset link',()=>link(true)));
  el.prepend(add,share);
}
async function chatOptions(el){
  const [mine]=await get('conversation_members?select=muted_until&conversation_id=eq.'+q(convId)+'&user_id=eq.'+AUTH.uid());
  let muted=!!(mine&&mine.muted_until&&new Date(mine.muted_until)>new Date());
  const c=document.createElement('div');c.className='glass card';c.innerHTML='<b>Chat options</b>';
  c.append(button(muted?'Unmute conversation':'Mute conversation',async b=>{
    await rpc('update_my_conversation_membership',{p_conversation_id:convId,p_muted_until:muted?null:'2099-01-01T00:00:00Z',p_last_read_at:new Date().toISOString()});
    muted=!muted;b.textContent=muted?'Unmute conversation':'Mute conversation'}),
    button('Search conversation',()=>openS('ConversationSearch')),button('Chat background',()=>openS('ChatBackgrounds')));
  el.appendChild(c);
}
/* the group wallet screen already exists: draw it here and pick this group */
function wallet(){
  const el=pane(3);if(el.dataset.done||!S.XtGroupWallets)return;el.dataset.done=1;
  const host=document.createElement('div');host.innerHTML=S.XtGroupWallets();el.prepend(host);
  let tries=0;const t=setInterval(()=>{
    const list=host.querySelector('#xtgw'),b=list&&[...list.children].find(x=>x.tagName==='BUTTON'&&x.textContent===G.name);
    if(b){clearInterval(t);list.querySelectorAll(':scope>button').forEach(x=>x.hidden=true);b.click()}else if(++tries>30)clearInterval(t);
  },200);
}
async function draw(el){
  G=await rpc('group_info',{p_conversation:convId});
  el.dataset.conv=convId;
  el.innerHTML="<div style='text-align:center'><div class='gpa'></div><h2 style='margin:0'>"+esc(G.name)+"</h2><div style='color:var(--mut)'>"+G.members.length+" members</div></div>"
    +"<div class='gpt'>"+TABS.map(t=>'<button>'+t+'</button>').join('')+'</div>'+TABS.map((t,i)=>"<div data-p='"+i+"'></div>").join('');
  const head=el.querySelector('.gpa');head.textContent=G.name.charAt(0).toUpperCase();
  if(G.avatar_path)XDB.mediaUrl({bucket_id:'community-media',object_path:G.avatar_path,visibility:'private'}).then(u=>{head.textContent='';head.style.backgroundImage='url("'+u+'")'}).catch(()=>{});
  el.querySelectorAll('.gpt button').forEach((b,i)=>b.onclick=()=>show(i));
  let x=0,y=0;el.ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY};
  el.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))show(tab+(dx<0?1:-1))};
  const settings=document.createElement('div');settings.id='xtgs';pane(2).appendChild(settings);
  members(pane(1));
  media(pane(0)).catch(e=>pane(0).innerHTML=card(esc(e.message)));
  /* cards the other group scripts add to the page go to the matching tab */
  new MutationObserver(()=>{[...el.children].slice(6).forEach(c=>pane(sort(c)).appendChild(c))}).observe(el,{childList:true});
  if(window.xtGroupSettings)xtGroupSettings(G,convId,settings);
  if(window.xtGroupExtras)xtGroupExtras(G,convId,el);
  chatOptions(pane(2)).catch(say);
  show(tab);
}
S.GroupInfo=conv=>{
  conv=conv||(window.xtGroup&&window.xtGroup.id)||convId;if(conv!==convId)tab=0;convId=conv;
  setTimeout(()=>{const el=box();if(el)draw(el).catch(e=>el.innerHTML=card(esc(e.message||'Could not load')))},30);
  return "<div id='xgp'>"+card('Loading...')+"</div>";
};
const chatInfoScreen=S.ChatInfo;
S.ChatInfo=a=>{if(!GR)return chatInfoScreen(a);setTimeout(async()=>{
  try{const ids=(await get('communities?select=conversation_id&name=eq.'+q(CN))).map(r=>r.conversation_id);
    openS('GroupInfo',1,(window.xtGroup&&window.xtGroup.title===CN&&window.xtGroup.id)||ids[0])}catch(e){say(e)}},0);return card('Loading...')};

/* joining from a shared link */
let pending=(/#join=([0-9a-f-]{36})/i.exec(location.hash)||[])[1];
try{if(pending)sessionStorage.setItem('xt-join',pending);else pending=sessionStorage.getItem('xt-join')}catch(e){}
if(pending){const t=setInterval(async()=>{
  if(!XDB.live())return;clearInterval(t);
  try{sessionStorage.removeItem('xt-join')}catch(e){}
  history.replaceState(null,'',location.pathname);
  if(!confirm('Join this group?'))return;
  try{await rpc('group_join_link',{p_token:pending});toast('You joined the group');openS('GroupsList')}catch(e){say(e)}
},1000)}
})();
