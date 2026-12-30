/* Xtrendz profile management: the real Privacy and Security screens live here. Loaded after profile-routes.js. */
(()=>{
const inside=['Privacy','Security'];
const prev=S.XtManage;
if(prev&&inside.every(n=>S[n]))S.XtManage=(...a)=>{
  const t=document.createElement('template');t.innerHTML=prev(...a);
  const root=t.content.querySelector('#xtmanage');
  if(!root)return t.innerHTML;
  root.querySelectorAll('#xtpriv,#xtblocked,#xtpw').forEach(e=>{const c=e.closest('.card');if(c)c.remove()});
  const account=['AccountSettings','Account'].find(n=>S[n]);
  const block=inside.map(n=>`<h3>${n}</h3><div>${S[n]()}</div>`).join('')+
    (account?`<div class='glass card'><button class='xtline' data-x='go' data-id='${account}' style='font:inherit;color:inherit;background:none;border:0'><span>Account settings</span><span>\u203a</span></button></div>`:'');
  const head=root.querySelector('h3');
  if(head)head.insertAdjacentHTML('afterend',block);else root.insertAdjacentHTML('afterbegin',block);
  return t.innerHTML;
};

/* a switch that redraws Privacy or Security must stay on profile management */
const go=window.openS;
window.openS=(id,...a)=>CUR==='XtManage'&&inside.includes(id)&&a[0]?go('XtManage',...a):go(id,...a);

/* ---- take Privacy, Security and Account settings out of general settings ---- */
const gone=/^(page )?(privacy|security|account)( settings| security| and security)?$/i;
const link=/openS\(\s*["'](Privacy|Security|Account|AccountSettings)["']/;
function hide(){
  document.querySelectorAll('[onclick],.row,.set,li,a').forEach(e=>{
    if(e.closest('#xtmanage,#xtp')||e.style.display==='none')return;
    const label=((e.querySelector('b')||e).textContent||'').replace(/[\u203a>]\s*$/,'').trim();
    if(link.test(e.getAttribute('onclick')||'')||gone.test(label))e.style.display='none';
  });
}
let due=0;
new MutationObserver(()=>{if(!due)due=setTimeout(()=>{due=0;hide()},200)}).observe(document.body,{childList:true,subtree:true});
hide();
})();

/* Stop the endless reload on profiles opened by username: keep the result under the name that was asked for. */
(()=>{
const rest=XDB.rest;
XDB.rest=async function(path,...a){
  const rows=await rest.call(XDB,path,...a);
  const m=/^profiles\?select=id,username,display_name,bio,avatar_url,verified_at&or=.*display_name\.eq\.(.*)\)&limit=1$/.exec(path);
  if(m&&rows[0])PROFST[decodeURIComponent(m[1])]=rows[0];
  return rows;
};
})();
