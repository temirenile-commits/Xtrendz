/* Blue verified tick and gold Premium star beside @usernames; staff can grant Premium from their profile. */
(()=>{
const css=document.createElement('style');
/* drawn with CSS only, so the badges never change any element's text */
css.textContent=`.xtbg{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;margin-left:5px;font-style:normal;line-height:1}
.xtbg.v{width:1.75em;height:1.35em;border-radius:1em;background:#06223d}
.xtbg.v::after{content:'\\2713';color:#3d9bfc;font-size:.95em;font-weight:700}
.xtbg.p{width:1.3em;height:1.3em;border-radius:.3em;background:#d6a83a}
.xtbg.p::after{content:'\\2726';color:#fff;font-size:.85em}`;
document.head.appendChild(css);

const known={};let busy=false;
function scan(){
  if(!XDB.live()||document.hidden)return;
  const found=[],want=new Set(),walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let t=walk.nextNode();t;t=walk.nextNode()){
    const m=t.nodeValue.match(/^\s*@([A-Za-z0-9_.]{2,30})/);
    if(!m||t.parentElement.closest('script,style,textarea,select,[contenteditable]'))continue;
    const name=m[1].replace(/\.+$/,'').toLowerCase(),end=m[0].replace(/\.+$/,'').length;
    const next=t.nextSibling;
    if(next&&next.classList&&next.classList.contains('xtbg')&&end===t.nodeValue.length)continue;
    const k=known[name];
    if(!k||Date.now()-k.at>60000)want.add(name);
    if(k&&(k.verified||k.premium))found.push([t,end,k]);
  }
  found.forEach(([t,end,k])=>{
    if(end<t.nodeValue.length)t.splitText(end);
    const after=t.nextSibling;
    if(after&&after.classList&&after.classList.contains('xtbg'))return;
    const badge=(cls,label)=>{const i=document.createElement('i');i.className='xtbg '+cls;i.title=label;i.setAttribute('role','img');i.setAttribute('aria-label',label);return i};
    const list=[];if(k.verified)list.push(badge('v','Verified'));if(k.premium)list.push(badge('p','Premium'));
    t.after(...list);
  });
  load([...want].slice(0,100));
}
async function load(names){
  if(busy||!names.length)return;busy=true;
  try{
    const rows=await XDB.rest('rpc/user_badges','POST',{p_names:names});
    names.forEach(n=>{const r=rows.find(x=>x.username===n)||{},old=known[n];
      if(old&&(old.verified!==!!r.verified||old.premium!==!!r.premium))document.querySelectorAll('.xtbg').forEach(b=>b.remove());
      known[n]={verified:!!r.verified,premium:!!r.premium,at:Date.now()}});
  }catch(e){console.warn(e)}
  busy=false;
}
setInterval(scan,1000);

/* admins: give or remove Premium by hand until payments exist */
let admin=false,asked=false;
function staffRow(){
  const box=$('xtadmin');if(!box||$('xtprem'))return;
  if(!asked){asked=true;XDB.rest('rpc/my_admin','POST',{}).then(m=>{admin=m.super||m.admin}).catch(()=>{asked=false})}
  if(!admin)return;
  const b=document.createElement('button');b.id='xtprem';b.className='xtline';b.style.cssText='font:inherit;color:inherit;background:none;border:0';b.textContent='Give or remove Premium \u203a';
  b.onclick=async e=>{e.stopPropagation();
    const name=prompt('Username');if(!name)return;
    const days=prompt('How many days of Premium? Enter 0 to remove it.','30');if(days===null||days.trim()==='')return;
    try{await XDB.rest('rpc/admin_set_premium','POST',{p_username:name,p_days:Number(days)});Object.keys(known).forEach(k=>delete known[k]);document.querySelectorAll('.xtbg').forEach(x=>x.remove());toast('Saved')}
    catch(x){toast(x.message||'Could not save')}};
  box.prepend(b);
}
setInterval(staffRow,1000);
})();
