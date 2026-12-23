/* Xtrendz story replies: saved like reactions, listed for the story owner. */
(()=>{
let sending=false;
const current=()=>typeof SV!=='undefined'&&STORIES[SV.u]&&STORIES[SV.u].items[SV.i];
const oldReply=window.svReply;
window.svReply=async()=>{
  const it=current(),input=$('sri');
  if(!it||!it.id||!input||!XDB.live())return oldReply();
  const body=input.value.trim();
  if(!body)return toast('Type a reply first');
  if(sending)return;
  sending=true;
  try{
    await XDB.rest('story_replies','POST',{story_id:it.id,user_id:AUTH.uid(),body},'return=minimal');
    input.value='';input.blur();toast('Reply sent');
  }catch(e){toast(e.message||'Could not send your reply')}
  finally{sending=false}
};
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='sri'){e.preventDefault();svReply()}});

/* owner: a replies button under the views and reactions button */
function ownerButton(){
  const foot=document.querySelector('#svx .fsf'),it=current();
  if(!foot||!it||!it.id||!STORIES[SV.u].own||foot.querySelector('.xt-replies'))return;
  const wrap=document.createElement('div'),button=document.createElement('button'),list=document.createElement('div');
  wrap.className='xt-replies';wrap.style.marginTop='8px';
  button.className='fol';button.style.cssText='width:100%;padding:12px';button.textContent='Replies';
  list.hidden=true;list.style.cssText='max-height:30vh;overflow-y:auto;padding:8px;text-align:left;color:#fff';
  wrap.append(button,list);foot.appendChild(wrap);
  let rows=[];
  const read=()=>XDB.rest('story_replies?select=user_id,body,created_at&story_id=eq.'+it.id+'&order=created_at.asc&limit=200');
  const count=()=>button.textContent='💬 '+rows.length+(rows.length===1?' reply':' replies');
  read().then(r=>{rows=r;count()}).catch(e=>console.warn(e));
  button.onclick=async()=>{
    if(!list.hidden){list.hidden=true;SV.paused=0;return}
    SV.paused=1;list.hidden=false;list.textContent='Loading...';
    try{
      rows=await read();count();
      const ids=[...new Set(rows.map(r=>r.user_id))];
      const people=ids.length?await XDB.rest('profiles?select=id,username,display_name&id=in.('+ids.join(',')+')'):[];
      list.textContent=rows.length?'':'No replies yet';
      rows.forEach(r=>{
        const p=people.find(x=>x.id===r.user_id)||{},line=document.createElement('p'),name=document.createElement('b');
        name.textContent=(p.display_name||p.username||'Someone')+': ';
        line.append(name,document.createTextNode(r.body));list.appendChild(line);
      });
    }catch(e){list.textContent='Could not load replies'}
  };
}
new MutationObserver(ownerButton).observe(document.body,{childList:true,subtree:true});
})();
