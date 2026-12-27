/* Verification badges beside display names (not @tags). Images live in /badges/. */
(()=>{
const LABEL={official:'Xtrendz official',news:'Verified news channel',music:'Verified musician',podcast:'Verified podcast',movies:'Verified movie publisher',creator:'Verified creator',business:'Premium business',premium:'Premium',group:'Verified group'};
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`.xtbg{display:inline-block;width:1.2em;height:1.2em;margin-left:4px;vertical-align:-.22em;object-fit:contain}
.xtbg.t{width:auto;height:auto;color:#3d9bfc;font-style:normal;vertical-align:baseline}
/* the new badge replaces the old white tick */
.xtbg~.vb{display:none!important}
/* news channels: platinum ribbon instead of the white tick */
.vb[title='Verified channel']{display:inline-block!important;width:1.3em!important;height:1.3em!important;padding:0!important;border:0!important;box-shadow:none!important;vertical-align:-.25em;background:url(/badges/news.png) center/contain no-repeat!important}
.vb[title='Verified channel']>*{display:none!important}
.vb.xtoff{background-image:url(/badges/official.png)!important}
.xtbg~.vb[title='Verified channel']{display:none!important}`}));
let list=new Map(),at=0,busy=false;
async function load(){
  if(busy)return;busy=true;
  try{const rows=await XDB.rest('rpc/badge_list','POST',{});list=new Map(rows.map(r=>[r.display_name,r]));at=Date.now();document.querySelectorAll('.xtbg').forEach(b=>b.remove())}
  catch(e){console.warn(e);at=Date.now()}
  busy=false;
}
function badge(kind){
  const i=document.createElement('img');i.className='xtbg';i.src='/badges/'+kind+'.png';i.alt=i.title=LABEL[kind];
  /* until the picture is uploaded, show a plain tick */
  i.onerror=()=>{const t=document.createElement('i');t.className='xtbg t';t.title=LABEL[kind];t.textContent='\u2713';i.replaceWith(t)};
  return i;
}
/* two people can share a display name: then the @username must be next to it */
const near=(el,user)=>{for(let n=el,i=0;n&&i<3;n=n.parentElement,i++)if((n.textContent||'').toLowerCase().includes('@'+user))return true;return false};
function scan(){
  if(!XDB.live()||document.hidden)return;
  document.querySelectorAll(".vb[title='Verified channel']").forEach(v=>{const t=v.previousSibling;if(t&&/Xtrendz News\s*$/.test(t.textContent))v.classList.add('xtoff')});
  if(Date.now()-at>60000)load();
  document.querySelectorAll('b,strong,h1,h2,h3,h4').forEach(el=>{
    if(el.closest('[contenteditable]'))return;
    const node=[...el.childNodes].find(n=>n.nodeType===3&&n.nodeValue.trim());if(!node)return;
    const r=list.get(node.nodeValue.trim());if(!r)return;
    if(node.nextSibling&&node.nextSibling.classList&&node.nextSibling.classList.contains('xtbg'))return;
    if(r.shared&&!near(el,r.username))return;
    node.after(badge(r.badge));
  });
}
setInterval(scan,1000);

/* staff tools */
let me=null,asked=false;
function staffRow(){
  const box=$('xtadmin');if(!box||$('xtbadge'))return;
  if(!asked){asked=true;XDB.rest('rpc/my_admin','POST',{}).then(m=>me=m).catch(()=>{asked=false})}
  if(!me||!(me.super||me.admin))return;
  const row=(id,text,run)=>{const b=document.createElement('button');b.id=id;b.className='xtline';b.style.cssText='font:inherit;color:inherit;background:none;border:0';b.textContent=text+' \u203a';
    b.onclick=async e=>{e.stopPropagation();try{if(await run()!==false){at=0;toast('Saved')}}catch(x){toast(x.message||'Could not save')}};box.prepend(b)};
  row('xtbadge','Give or remove Premium',async()=>{
    const name=prompt('Username');if(!name)return false;
    const days=prompt('How many days of Premium? Enter 0 to remove it.','30');if(days===null||!days.trim())return false;
    await XDB.rest('rpc/admin_set_premium','POST',{p_username:name,p_days:Number(days)});
  });
  if(me.super)row('xtbadge2','Give or remove a badge',async()=>{
    const kind=(prompt('Badge: official, news, creator, podcast, music, movies, business, premium or group')||'').trim().toLowerCase();if(!kind)return false;
    const name=prompt(kind==='group'?'Group name':'Username');if(!name)return false;
    await XDB.rest('rpc/admin_set_badge','POST',{p_username:name,p_badge:kind,p_on:confirm('OK = give the badge. Cancel = remove it.')});
  });
}
setInterval(staffRow,1000);
document.head.appendChild(Object.assign(document.createElement('script'),{src:'profile-edit.js'}));
})();
