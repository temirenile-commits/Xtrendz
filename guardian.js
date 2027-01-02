/* Account notices: the user's restrictions and flagged content, with appeals. Opened from Settings. */
(()=>{
let serial=0;
const rpc=(f,a={})=>XDB.rest('rpc/'+f,'POST',a);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const words=s=>String(s||'').replace(/_/g,' ');
const BTN='background:rgba(20,20,24,.72);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:12px;font-weight:700;width:100%';
async function draw(root){
  root.textContent='Loading...';
  try{
    const d=await rpc('mod_mine');
    root.textContent='';
    if(!d.restrictions.length&&!d.cases.length)root.append(el('div','glass card','You have no account notices.'));
    d.restrictions.forEach(r=>{const c=el('div','glass card');
      c.append(el('b','',(r.function==='all'?'Account suspended':words(r.function)+' restricted')),el('div','','Reason: '+words(r.reason)),el('div','',r.ends_at?'Until '+new Date(r.ends_at).toLocaleString():'No end date'));root.append(c)});
    d.cases.forEach(x=>{const c=el('div','glass card');
      c.append(el('b','',words(x.category||'review')+' \u00b7 '+words(x.content_type)),el('div','',String(x.excerpt||'').slice(0,200)),
        el('small','',(x.status==='restored'?'Restored':x.status==='upheld'?'Confirmed by a moderator':'Waiting for review')+(x.policy_reference?' \u00b7 Rule: '+x.policy_reference:'')));
      if(x.appeal)c.append(el('div','','Appeal: '+x.appeal));
      else if(x.status!=='restored'){
        const t=el('textarea');t.rows=3;t.maxLength=2000;t.placeholder='Why should this be looked at again?';t.style.cssText='width:100%;box-sizing:border-box;margin:8px 0';
        const b=el('button','','Send appeal');b.type='button';b.style.cssText=BTN;
        b.onclick=async()=>{b.disabled=true;try{await rpc('mod_appeal',{p_case:x.id,p_message:t.value});toast('Appeal sent');draw(root)}catch(e){toast(e.message);b.disabled=false}};
        c.append(t,b);
      }
      root.append(c)});
  }catch(e){root.textContent='Could not load your notices.'}
}
S.XtNotices=()=>{
  const id='xtn'+(++serial);
  setTimeout(()=>{const root=document.getElementById(id);if(root)draw(root)},30);
  return "<h3 style='text-align:center'>Account notices</h3><div id='"+id+"'></div>";
};
/* a button on the Report or appeal page */
new MutationObserver(()=>{
  const root=document.querySelector('[id^="xtr"]');
  if(!root||root.querySelector('.xt-notices')||!root.firstChild)return;
  const b=el('button','xt-notices','Account notices');b.type='button';b.style.cssText=BTN+';margin-bottom:10px';b.onclick=()=>openS('XtNotices');
  root.prepend(b);
}).observe(document.body,{childList:true,subtree:true});
})();
