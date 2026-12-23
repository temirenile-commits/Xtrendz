/* Makes the existing "Allow tags and mentions" row persistent. The database enforces it. */
(()=>{
const get=()=>XDB.rest('profile_settings?select=allow_mentions&user_id=eq.'+AUTH.uid());
const set=v=>XDB.rest('profile_settings?on_conflict=user_id','POST',{user_id:AUTH.uid(),allow_mentions:v},'resolution=merge-duplicates,return=minimal');
async function bind(label){
  const row=label.closest('.row')||label.parentElement;if(row.dataset.xtm)return;row.dataset.xtm=1;
  [...row.children].forEach(c=>{if(c!==label&&!c.contains(label))c.style.display='none'});
  const box=document.createElement('input');box.type='checkbox';box.disabled=true;box.setAttribute('aria-label','Allow tags and mentions');
  row.addEventListener('click',e=>{if(e.target!==box)e.stopPropagation()},true);
  row.appendChild(box);
  try{const [r]=await get();box.checked=r?r.allow_mentions:true;box.disabled=false}
  catch(e){toast('Could not load your mention setting');delete row.dataset.xtm;box.remove();return}
  box.onchange=async()=>{
    box.disabled=true;
    try{await set(box.checked)}catch(e){box.checked=!box.checked;toast('Could not save. Try again')}
    box.disabled=false;
  };
}
new MutationObserver(()=>{
  if(!XDB.live())return;
  document.querySelectorAll('b,span,div,label,p').forEach(e=>{if(!e.children.length&&e.textContent.trim()==='Allow tags and mentions')bind(e)});
}).observe(document.body,{childList:true,subtree:true});
})();
