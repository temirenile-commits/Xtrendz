/* Xtrendz profile polish. Loaded after profile.js. */
(()=>{
const get=p=>XDB.rest(p),uid=()=>AUTH.uid();
const SEL='id,body,is_reel,created_at,post_media(sort_order,user_media(bucket_id,object_path,mime_type,visibility))';
const css=document.createElement('style');
css.textContent=`#xtp .xtgrid.tall button{aspect-ratio:3/4}
.xtring{position:relative;overflow:hidden}.xtring img,.xtring video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.xtsv{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.xtsv button{aspect-ratio:1;border:0;border-radius:10px;padding:0;overflow:hidden;position:relative;background:#55708a44;color:inherit;font:inherit;font-size:12px}.xtsv img,.xtsv video{width:100%;height:100%;object-fit:cover;display:block}
.xtsv .txt{padding:8px;text-align:left;overflow-wrap:anywhere}
/* header: no cover block, photo in the middle, settings as a small badge on it */
#xtp .xtcover{display:none}
#xtp .xthead{flex-direction:column;align-items:center;justify-content:center;gap:14px;margin:14px 0 8px;text-align:center}
#xtp .xtpic{position:relative;width:112px;height:112px}
#xtp .xtpic .xtav{width:112px;height:112px;box-sizing:border-box}
#xtp .xtpic .xtico{position:absolute;right:0;bottom:-2px;width:32px;height:32px;box-sizing:border-box;display:grid;place-items:center;margin:0;padding:0;border:2px solid #fff;border-radius:50%}
#xtp .xtpic .xtico svg{width:17px;height:17px}
#xtp>h2,#xtp>h2+.xtmut,#xtp>h2+.xtmut+p{text-align:center}
#xtp [data-pf='archive'],#xtp #xtarch{display:none!important}`;
document.head.appendChild(css);
document.head.appendChild(Object.assign(document.createElement('script'),{src:'story-cleanup.js'}));

const gear=s=>`<svg width='${s||22}' height='${s||22}' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' style='display:block'><circle cx='12' cy='12' r='3'/><path d='M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.35a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.65 15 1.7 1.7 0 0 0 3.09 14H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06A2 2 0 1 1 7.08 4.24l.06.06A1.7 1.7 0 0 0 9 4.65 1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.04 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.56 1.04H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15z'/></svg>`;
try{const base=ic;ic=(n,s)=>/^(settings?|gear|cog)$/i.test(n)?gear(s):base(n,s)}catch(e){console.warn(e)}

async function thumb(el,m){
  const url=await XDB.mediaUrl(m),v=/^video/.test(m.mime_type||'');
  const n=document.createElement(v?'video':'img');
  if(v){n.muted=true;n.playsInline=true;n.preload='metadata';n.src=url+'#t=0.1'}else{n.src=url;n.alt=''}
  el.textContent='';el.appendChild(n);
}

/* ---- saved ---- */
async function saved(box,limit){
  const ids=(await get('saved_posts?select=post_id&user_id=eq.'+uid()+'&order=created_at.desc&limit='+limit)).map(r=>r.post_id);
  const rows=ids.length?await get('posts?select='+SEL+'&status=eq.published&id=in.('+ids.join(',')+')'):[];
  if(!rows.length){box.innerHTML="<p style='color:var(--mut)'>Nothing saved yet</p>";return}
  box.innerHTML="<div class='xtsv'></div>";
  ids.map(i=>rows.find(r=>r.id===i)).filter(Boolean).forEach(p=>{
    const b=document.createElement('button');
    Object.assign(b.dataset,{pf:'open',id:p.id,reel:p.is_reel?1:''});
    const m=(p.post_media||[]).sort((x,y)=>x.sort_order-y.sort_order).map(x=>x.user_media).find(Boolean);
    if(!m){b.className='txt';b.textContent=(p.body||'').slice(0,80)}
    box.firstChild.appendChild(b);
    if(m)thumb(b,m).catch(()=>b.textContent='Unavailable');
  });
}
const fail=box=>e=>{box.textContent=e.message||'Could not load saved items'};
S.XtSaved=()=>{setTimeout(()=>{const b=$('xtsaved');if(b)saved(b,100).catch(fail(b))},30);return "<h3>Saved</h3><div id='xtsaved'>Loading...</div>"};
const activity=S.MyActivity;
if(activity)S.MyActivity=k=>k==='saved'?S.XtSaved():activity(k);

/* ---- move account items out of menus into profile management ---- */
const moved=[];
try{SEC.forEach(sec=>{sec.t=sec.t.filter(t=>{
  const [id,label]=t;
  if(/^saved$/i.test(label))S[id]=S.XtSaved;
  if(!/^(edit|edit profile|privacy.*|blocked.*|security.*|account.*|password.*)$/i.test(label)&&!/^(EditProfile|Privacy|PrivacySettings|BlockedUsers|Security|AccountSettings)$/.test(id))return true;
  if(id!=='EditProfile'&&!moved.some(m=>m[0]===id))moved.push(t);
  return false;
})})}catch(e){console.warn(e)}
const manage=S.XtManage;
if(manage)S.XtManage=()=>{
  const links=[['EditProfile','Edit profile'],...moved].map(([id,label])=>`<button class='xtline' data-x='go' data-id='${id}' style='font:inherit;color:inherit;background:none;border:0'><span>${esc(label)}</span><span>\u203a</span></button>`).join('');
  return `<div class='glass card'>${links}</div>`+manage();
};
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('[data-x]');if(!t)return;
  e.stopPropagation();openS(t.dataset.x==='saved'?'XtSaved':t.dataset.id);
},true);

/* ---- touch up the profile each time it is drawn ---- */
let stories=null;
function polish(){
  const box=$('xtp');if(!box||!XDB.live())return;
  const grid=$('xtgrid');if(grid&&grid.classList.contains('reel'))grid.classList.replace('reel','tall');
  const face=box.querySelector('.xthead>.xtav'),cog=box.querySelector('.xtico');
  if(face&&cog){const pic=document.createElement('div');pic.className='xtpic';face.before(pic);pic.append(face,cog)}
  const g=box.querySelector('.xtico');if(g&&!g.querySelector('svg'))g.innerHTML=gear(22);
  const old=box.querySelector("[data-pf='saved']");
  if(old){
    const sec=old.closest('section');
    sec.innerHTML="<h3>Saved <button data-x='saved'><small>See all \u203a</small></button></h3><div>Loading...</div>";
    saved(sec.lastChild,6).catch(fail(sec.lastChild));
  }
  const rings=[...box.querySelectorAll("[data-pf='story']:not([data-done])")];
  if(!rings.length)return;
  rings.forEach(r=>r.dataset.done=1);
  stories=get('stories?select=id,body,user_media(bucket_id,object_path,mime_type,visibility)&owner_id=eq.'+uid()+'&order=created_at.desc&limit=50');
  stories.then(rows=>rings.forEach(r=>{
    const s=rows.find(x=>x.id===r.dataset.id),ring=r.querySelector('.xtring');if(!s)return;
    if(s.user_media)thumb(ring,s.user_media).catch(()=>{});
    else{ring.style.fontSize='10px';ring.textContent=(s.body||'').slice(0,24)}
  })).catch(e=>console.warn(e));
}
new MutationObserver(polish).observe(document.body,{childList:true,subtree:true});
polish();
})();
