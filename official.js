/* Official Xtrendz: support chat button, logo on official names, delegation for the super admin. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const LOGO='/xtrendz-logo.png';
const NAMES=/^(Xtrendz( News| Podcast| Official)?|Team Xtrendz( \u00b7 .*)?)$/;
const help=document.createElement('button');
help.className='fol';help.textContent='Message Team Xtrendz';
help.style.cssText='position:fixed;left:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:700;padding:10px 14px;display:none';
help.onclick=async()=>{
  help.disabled=true;
  try{await rpc('support_chat');toast('Open the Team Xtrendz chat in your messages and tell us the problem');openS('ChatsInbox')}
  catch(e){toast(e.message||'Could not open the chat')}
  help.disabled=false;
};
document.body.append(help);
/* show the logo on official rows once the logo file is uploaded */
const logo=new Image();let ready=false;logo.onload=()=>ready=true;logo.src=LOGO;
let me=null,asked=false;
setInterval(()=>{
  help.style.display=XDB.live()&&/^(ChatsInbox|Help|HelpCenter|Settings)$/.test(String(CUR))?'block':'none';
  if(!XDB.live())return;
  if(ready)document.querySelectorAll('.row').forEach(row=>{
    const b=row.querySelector('b'),av=row.querySelector('.av');if(!b||!av||av.dataset.xt)return;
    const t=[...b.childNodes].find(n=>n.nodeType===3&&n.nodeValue.trim());
    if(t&&NAMES.test(t.nodeValue.trim())){av.dataset.xt=1;av.textContent='';av.style.background='#fff url('+LOGO+') center/cover'}
  });
  const box=$('xtadmin');if(!box||$('xtdelegate'))return;
  if(!asked){asked=true;rpc('my_admin').then(m=>me=m).catch(()=>{asked=false})}
  if(!me||!me.super)return;
  const b=document.createElement('button');b.id='xtdelegate';b.className='xtline';b.style.cssText='font:inherit;color:inherit;background:none;border:0';b.textContent='Delegate the official Xtrendz role \u203a';
  b.onclick=async e=>{
    e.stopPropagation();
    const name=prompt('Username to delegate');if(!name)return;
    try{await rpc('official_set',{p_username:name,p_on:confirm('OK = give the official role. Cancel = remove it.')});toast('Saved')}
    catch(x){toast(x.message||'Could not save')}
  };
  box.prepend(b);
},1000);
['premium.js','verification.js','creator.js','earnings.js','dashboard.js','studio.js'].forEach(src=>document.head.appendChild(Object.assign(document.createElement('script'),{src})));
})();
