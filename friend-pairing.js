/* Friend pairing: contacts and mutual-friend suggestions. Needs migration friend_pairing_contacts_and_suggestions. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{},'return=representation');
const card=h=>"<div class='glass card'>"+h+'</div>';
const btn=(label,a,id)=>"<button class='fol' style='margin:4px' data-fp='"+a+"' data-id='"+(id||'')+"'>"+label+'</button>';
const person=(p,why)=>card("<b>"+esc(p.display_name||p.username)+"</b><small style='display:block;color:var(--mut)'>@"+esc(p.username)+(why?' · '+esc(why):'')+'</small>'+btn('Add friend','add',p.id));
const reason=s=>[s.in_contacts?'On your contact list':s.has_me?'Has your number':'',
  s.mutuals?s.mutuals+' mutual friend'+(s.mutuals>1?'s':''):'',s.circle?'In your friend circle':''].filter(Boolean).join(' · ');
const picker=()=>!!(navigator.contacts&&navigator.contacts.select);

async function list(){
  const box=$('fplist');if(!box)return;
  try{
    const rows=await rpc('friend_suggestions');
    box.innerHTML=rows.map(s=>person(s,reason(s))).join('')||card('No suggestions yet. Add your number and contacts, or search for a friend above.');
  }catch(e){box.innerHTML=card(esc(e.message||'Suggestions could not be loaded'))}
}
async function search(q){
  const box=$('fpfound');if(!box)return;
  q=q.replace(/[^\p{L}\p{N}_ .-]/gu,'').trim();
  if(q.length<2){box.innerHTML='';return}
  const like=encodeURIComponent('*'+q+'*');
  const rows=await XDB.rest('profiles?select=id,username,display_name&account_status=eq.active&id=neq.'+AUTH.uid()+'&or=(username.ilike.'+like+',display_name.ilike.'+like+')&limit=20','GET');
  box.innerHTML=rows.map(p=>person(p)).join('')||card('No one found.');
}
S.XtSuggest=()=>{
  if(!XDB.live())return card('Sign in to find friends.');
  setTimeout(list,30);
  return card("<div class='fld'><input id='fpq' placeholder='Search by name or username'></div>")+"<div id='fpfound'></div>"+
    card("<b>Find people you know</b><div class='fld'><label>Your phone number, so contacts can find you</label><input id='fpphone' type='tel' placeholder='0803 123 4567'></div>"+btn('Save number','phone')+btn('Remove number','nophone')+
    (picker()?"<p>Choose contacts from your phone:</p>"+btn('Choose contacts','pick'):"<div class='fld'><label>Your browser cannot open contacts. Type or paste numbers, separated by commas</label><textarea id='fpnums' rows='3'></textarea></div>"+btn('Match these numbers','typed'))+
    btn('Delete my saved contacts','clear')+"<small style='display:block;color:var(--mut)'>Numbers are stored scrambled, only to match you with people.</small>")+
    "<h3>People you may know</h3><div id='fplist'>"+card('Loading...')+'</div>';
};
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
  add:async(id,el)=>{await XDB.rest('friend_requests','POST',{sender_id:AUTH.uid(),recipient_id:id},'return=minimal');el.textContent='Request sent';el.dataset.fp='done'}
};
let wait;
document.addEventListener('input',e=>{if(e.target.id!=='fpq')return;clearTimeout(wait);wait=setTimeout(()=>search(e.target.value).catch(x=>toast(x.message)),300)});
document.addEventListener('click',async ev=>{
  const el=ev.target.closest&&ev.target.closest('[data-fp]');if(!el||el.disabled||!ACT[el.dataset.fp])return;
  el.disabled=true;try{await ACT[el.dataset.fp](el.dataset.id,el)}catch(e){toast(/duplicate/i.test(e.message)?'You already sent a request':e.message||'Something went wrong')}finally{el.disabled=el.dataset.fp==='done'}
});
})();
