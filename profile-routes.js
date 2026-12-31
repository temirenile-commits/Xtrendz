/* Xtrendz profile routes. Loaded after profile-polish.js. */
(()=>{
const css=document.createElement('style');
css.textContent='#xtmenu{display:none!important}';
document.head.appendChild(css);

/* ---- general settings: move account items to profile management, billing to the profile page ---- */
const account=[],billing=[];
try{SEC.forEach(sec=>{sec.t=sec.t.filter(t=>{
  const name=t[0]+' '+t[1];
  if(sec.adm)return true; /* staff screens live in /admin */
  if(/billing|payment|subscription|invoice/i.test(name)){billing.push(t);return false}
  if(/account|privacy|security|password|blocked/i.test(name)){account.push(t);return false}
  return true;
})})}catch(e){console.warn(e)}

const row=(attr,id,label)=>`<button class='xtline' ${attr} data-id='${id}' style='font:inherit;color:inherit;background:none;border:0'><span>${esc(label)}</span><span>\u203a</span></button>`;
const manage=S.XtManage;
if(manage)S.XtManage=()=>{
  const html=manage();
  const extra=account.filter(([id])=>!html.includes("data-id='"+id+"'"));
  return (extra.length?`<div class='glass card'>${extra.map(([id,label])=>row("data-x='go'",id,label)).join('')}</div>`:'')+html;
};

/* ---- own rows on the profile page, each opening its full page ---- */
let mine=null,asked=0;
function routes(){
  const box=$('xtp');if(!box||!XDB.live()||!box.querySelector('.xtsec')||$('xtroutes'))return;
  const has=r=>mine&&mine.includes(r);
  const list=[['history','Watch history'],['reposts','Reposts'],['drafts','Drafts'],
    ['creator',has('creator')?'Creator dashboard':'Verification'],
    ['seller',has('seller')?'Seller dashboard':'Become a seller']];
  const sec=document.createElement('section');sec.className='xtsec';sec.id='xtroutes';
  sec.innerHTML=list.map(([k,t])=>row("data-xr='hub'",k,t)).join('')+billing.concat([['XtAds','Advertise'],['XtPolicies','Policies']]).map(([id,label])=>row("data-xr='page'",id,label)).join('');
  const all=box.querySelectorAll('.xtsec');
  all[all.length-1].before(sec);
  if(!mine&&Date.now()-asked>10000){
    asked=Date.now();
    XDB.rest('user_roles?select=role&user_id=eq.'+AUTH.uid()).then(r=>{mine=r.map(x=>x.role);const s=$('xtroutes');if(s)s.remove();routes()}).catch(e=>console.warn(e));
  }
}
new MutationObserver(routes).observe(document.body,{childList:true,subtree:true});
routes();
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('[data-xr]');if(!t)return;
  e.stopPropagation();
  if(t.dataset.xr==='hub')openS('MyActivity',0,t.dataset.id);else openS(t.dataset.id);
},true);

/* ---- stories on the profile open the normal viewer, and closing returns to the profile ---- */
let watch=0;
window.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest("[data-pf='story']");if(!t)return;
  const i=((STORIES[0]&&STORIES[0].items)||[]).findIndex(x=>x.id===t.dataset.id);
  if(i<0)return; /* expired stories are not in the viewer, so the archive preview handles them */
  e.stopPropagation();e.preventDefault();
  openStory(0);
  SV.i=i;SV.p=0;
  if(!SV.load){svDraw();svTick()}
  clearInterval(watch);
  let opened=false;
  watch=setInterval(()=>{
    if(CUR==='StoryViewer'){opened=true;return}
    if(!opened)return;
    clearInterval(watch);
    setTimeout(()=>{if(!$('xtp'))back()},300);
  },200);
},true);
})();
