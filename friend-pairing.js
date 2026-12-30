/* Friend pairing: contacts and mutual-friend suggestions. Needs migration friend_pairing_contacts_and_suggestions. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{},'return=representation');
const card=h=>"<div class='glass card'>"+h+'</div>';
const picker=()=>!!(navigator.contacts&&navigator.contacts.select);
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xfb,.xfab{background:rgba(18,20,26,.62)!important;color:#fff!important;border:1px solid rgba(255,255,255,.1)!important;border-radius:14px!important;box-shadow:none!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.xfb{font:inherit;font-size:13px;padding:10px 12px;margin:0;white-space:nowrap;cursor:pointer;flex:none}
.xfb:disabled{opacity:.7}
.xfrow,.xfbox{background:rgba(30,32,40,.62);border:1px solid rgba(255,255,255,.08);border-radius:20px;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);margin-bottom:10px}
.xfrow{display:flex;align-items:center;gap:8px;padding:12px;color:#fff}
.xfav{width:44px;height:44px;flex:none;border-radius:50%;background:#3a3f4b center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff}
.xfm{flex:1;min-width:0;cursor:pointer}.xfm>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.xfm small{color:var(--mut)}
#fpq{width:100%;box-sizing:border-box;font:inherit;color:#fff;background:rgba(30,32,40,.62);border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:14px 18px;margin-bottom:10px;outline:0}
.xfbox{padding:14px;margin-top:18px;color:#fff}.xfbox summary{cursor:pointer;font-weight:700}
.xfbox input,.xfbox textarea{width:100%;box-sizing:border-box;font:inherit;color:#fff;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:12px;margin:6px 0}
.xfbtns{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 12px}
.xfh{margin:18px 4px 10px;font-size:15px}`}));

const people={};
const photo=u=>typeof u==='string'&&/^https:\/\/[^"'\\\s]+$/.test(u)?u:'';
const btn=(label,a,id,off)=>"<button class='xfb' data-fit='1' data-fp='"+a+"' data-id='"+(id||'')+"'"+(off?' disabled':'')+'>'+label+'</button>';
/* one row for every list: photo, name, username, reason, Add friend and Message */
const row=(p,why,state)=>{
  const name=p.display_name||p.username||'User',u=photo(p.avatar_url);
  people[p.id]=name;
  return "<div class='xfrow'><div class='xfav'"+(u?" style='background-image:url(\""+esc(u)+"\")'>":'>'+esc(Array.from(name)[0].toUpperCase()))+'</div>'+
    "<div class='xfm' data-fp='view' data-id='"+p.id+"'><b>"+esc(name)+'</b><small>@'+esc(p.username||'')+'</small>'+(why?'<small>'+esc(why)+'</small>':'')+'</div>'+
    (state==='accepted'?btn('Friends ✓','done',p.id,1):state==='pending'?btn('Requested','done',p.id,1):btn('Add friend','add',p.id))+btn('Message','msg',p.id)+'</div>';
};
window.xtFriendRow=row;
const reason=s=>[s.in_contacts?'In your contacts':s.has_me?'Has your number':'',
  s.mutuals?s.mutuals+' mutual friend'+(s.mutuals>1?'s':''):'',s.circle?'In your circle':''].filter(Boolean).join(' · ');

async function list(){
  const box=$('fplist');if(!box)return;
  try{
    const rows=await rpc('friend_suggestions');
    box.innerHTML=rows.map(s=>row(s,reason(s))).join('')||card('No suggestions yet. Add your contacts below, or search for a friend above.');
  }catch(e){box.innerHTML=card(esc(e.message||'Suggestions could not be loaded'))}
}
async function search(q){
  const box=$('fpfound');if(!box)return;
  q=q.replace(/[^\p{L}\p{N}_ .-]/gu,'').trim();
  if(q.length<2){box.innerHTML='';return}
  const like=encodeURIComponent('*'+q+'*'),me=AUTH.uid();
  const [rows,links]=await Promise.all([
    XDB.rest('profiles?select=id,username,display_name,avatar_url&account_status=eq.active&id=neq.'+me+'&or=(username.ilike.'+like+',display_name.ilike.'+like+')&limit=20','GET'),
    XDB.rest('friend_requests?select=sender_id,recipient_id,status&status=in.(accepted,pending)&or=(sender_id.eq.'+me+',recipient_id.eq.'+me+')','GET')]);
  const state=id=>{const l=links.find(r=>r.sender_id===id||r.recipient_id===id);return l&&l.status};
  box.innerHTML=rows.map(p=>row(p,'',state(p.id))).join('')||card('No one found.');
}
S.XtSuggest=()=>{
  if(!XDB.live())return card('Sign in to find friends.');
  setTimeout(list,30);
  return "<input id='fpq' placeholder='Search by name or username' autocomplete='off'><div id='fpfound'></div>"+
    "<h3 class='xfh'>People you may know</h3><div id='fplist'>"+card('Loading...')+'</div>';
};
/* contacts sit at the bottom, folded away until wanted */
window.xtContactsBox=open=>"<details class='xfbox' id='xfcontacts'"+(open?' open':'')+"><summary>Find people from your contacts</summary>"+
  "<p><small>Your phone number, so contacts can find you</small></p><input id='fpphone' type='tel' placeholder='0803 123 4567'><div class='xfbtns'>"+btn('Save number','phone')+btn('Remove number','nophone')+'</div>'+
  (picker()?"<div class='xfbtns'>"+btn('Choose contacts','pick')+btn('Delete saved contacts','clear')+'</div>'
    :"<p><small>Your browser cannot open contacts. Type or paste numbers, separated by commas</small></p><textarea id='fpnums' rows='3'></textarea><div class='xfbtns'>"+btn('Match numbers','typed')+btn('Delete saved contacts','clear')+'</div>')+
  "<small style='display:block;color:var(--mut)'>Numbers are stored scrambled, only to match you with people.</small></details>";

async function sync(numbers){
  if(!numbers.length)throw new Error('No phone numbers were chosen');
  for(let i=0;i<numbers.length;i+=2000)await rpc('sync_contacts',{p_phones:numbers.slice(i,i+2000)});
  toast('Contacts checked');await list();
}
const ACT={
  phone:async()=>{const p=$('fpphone').value.trim();if(!p)throw new Error('Enter your phone number');await rpc('set_my_phone',{p_phone:p});toast('Number saved')},
  nophone:async()=>{await rpc('set_my_phone',{p_phone:''});$('fpphone').value='';toast('Number removed')},
  pick:async()=>{const chosen=await navigator.contacts.select(['tel'],{multiple:true});await sync(chosen.flatMap(c=>c.tel||[]))},
  typed:()=>sync($('fpnums').value.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)),
  clear:async()=>{await rpc('clear_contacts');toast('Saved contacts deleted');await list()},
  view:id=>window.person(people[id]),
  msg:id=>chatOpen(people[id],false),
  add:async(id,el)=>{await XDB.rest('friend_requests','POST',{sender_id:AUTH.uid(),recipient_id:id},'return=minimal');el.textContent='Requested';el.dataset.fp='done'}
};
let wait;
document.addEventListener('input',e=>{if(e.target.id!=='fpq')return;clearTimeout(wait);wait=setTimeout(()=>search(e.target.value).catch(x=>toast(x.message)),300)});
document.addEventListener('click',async ev=>{
  const el=ev.target.closest&&ev.target.closest('[data-fp]');if(!el||el.disabled||!ACT[el.dataset.fp])return;
  el.disabled=true;try{await ACT[el.dataset.fp](el.dataset.id,el)}catch(e){toast(/duplicate/i.test(e.message)?'You already sent a request':e.message||'Something went wrong')}finally{el.disabled=el.dataset.fp==='done'}
});
/* the floating "Find people" button takes the same dark style */
setInterval(()=>document.querySelectorAll('button,a,[onclick]').forEach(b=>{if(b.textContent.trim()==='Find people')b.classList.add('xfab')}),700);
})();
