/* Xtrendz profile page. Loaded after hub.js. */
(()=>{
const q=encodeURIComponent,uid=()=>AUTH.uid(),get=p=>XDB.rest(p);
const say=e=>toast((e&&e.message)||'Something went wrong');
const css=document.createElement('style');
css.textContent=`#xtp{max-width:600px;margin:0 auto;overflow-wrap:anywhere}#xtp button,.xtb{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.xtcover{height:120px;border-radius:16px;background:#202b40}
.xthead{display:flex;align-items:flex-end;justify-content:space-between;margin:-48px 12px 8px}
#xtp .xtav{width:96px;height:96px;border-radius:50%;border:3px solid #fff;background:#687d9c;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700;color:#fff;margin:0}
#xtp .xtpri{background:#fff;color:#1b2438;border-radius:14px;padding:11px 18px;font-weight:600}
#xtp .xtico{background:#334560;color:#fff;border-radius:14px;padding:11px 14px;margin-left:8px}
.xtstats{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;padding:14px 0;border-bottom:1px solid #8883}.xtstats b{display:block;font-size:22px}
.xtsec{padding:16px 0;border-bottom:1px solid #8883}.xtsec h3{margin:0 0 12px;display:flex;justify-content:space-between;align-items:center;font-size:17px}
.xtsec small,.xtmut{color:var(--mut)}
.xtrow{display:flex;gap:12px;overflow-x:auto}.xtrow button{flex:none;width:68px;padding:0;font-size:12px}
.xtring{display:flex;align-items:center;justify-content:center;width:66px;height:66px;border-radius:50%;border:2px solid #3b8cf0;background:#8882;margin-bottom:4px;font-size:20px}
.xttabs{display:grid;grid-template-columns:repeat(4,1fr);margin-bottom:8px}#xtp .xttabs button{padding:10px 0;border-bottom:2px solid transparent;color:var(--mut)}#xtp .xttabs button[aria-selected=true]{color:inherit;border-color:#3b8cf0;font-weight:600}
.xtgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#xtp .xtgrid button{aspect-ratio:1;border-radius:10px;background:#55708a44;overflow:hidden;padding:0;position:relative;font-size:12px}#xtp .xtgrid.reel button{aspect-ratio:3/4}.xtgrid img,.xtgrid video{width:100%;height:100%;object-fit:cover;display:block}
.xtplay{position:absolute;top:6px;right:6px;background:#0009;color:#fff;border-radius:8px;padding:2px 7px}
.xtline{display:flex;justify-content:space-between;align-items:center;width:100%;padding:13px 0;text-align:left}`;
document.head.appendChild(css);

const SEL='id,body,is_reel,created_at,post_media(sort_order,user_media(bucket_id,object_path,mime_type,visibility))';
let tab='posts',D=null;
const line=(label,act,right)=>`<button class='xtline' data-pf='${act}'><span>${label}</span><span class='xtmut'>${right||'›'}</span></button>`;

const previous=V.me;
V.me=()=>{
  if(!XDB.live())return previous();
  setTimeout(()=>load().catch(e=>{const b=$('xtp');if(b)b.innerHTML=`<p class='xtmut'>${esc(e.message||'Could not load your profile')}</p><button class='xtb' data-pf='retry'>Try again</button>`}),30);
  return "<div id='xtp'><p class='xtmut'>Loading your profile...</p></div>";
};

async function load(){
  const u=uid();
  const [me,followers,following,posts,stories]=await Promise.all([
    get('profiles?select=username,display_name,bio,avatar_url,verified_at&id=eq.'+u),
    get('follows?select=created_at&following_id=eq.'+u+'&limit=1000'),
    get('follows?select=following_id&follower_id=eq.'+u+'&limit=1000'),
    get('posts?select='+SEL+'&author_id=eq.'+u+'&status=eq.published&order=created_at.desc&limit=100'),
    get('stories?select=id,body,created_at,expires_at,user_media(bucket_id,object_path,mime_type,visibility)&owner_id=eq.'+u+'&status=eq.published&order=created_at.desc&limit=50')]);
  D={u,me:me[0]||{},followers,following,posts,stories};
  draw();
}

function draw(){
  const box=$('xtp');if(!box||!D)return;
  const {me,followers,following,posts,stories}=D,name=me.display_name||me.username||'You';
  const live=stories.filter(s=>new Date(s.expires_at)>new Date());
  const story=s=>`<button data-pf='story' data-id='${s.id}'><span class='xtring'>▶</span>${esc(timeAgo(s.created_at))}</button>`;
  box.innerHTML=`<div class='xtcover'></div>
  <div class='xthead'><div class='xtav'>${esc(name.split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase())}</div>
  <div><button class='xtpri' data-pf='edit'>Edit profile</button><button class='xtico' data-pf='manage' aria-label='Profile management'>⚙</button></div></div>
  <h2 style='margin:8px 0 2px'>${esc(name)}${me.verified_at?" <span style='color:#3b8cf0' title='Verified'>✓</span>":''}</h2>
  <div class='xtmut'>@${esc(me.username||'')}</div><p style='white-space:pre-wrap'>${esc(me.bio||'')}</p>
  <div class='xtstats'><div><b>${fnum(posts.length)}</b>Posts</div><div><b>${fnum(followers.length)}</b>Followers</div><div><b>${fnum(following.length)}</b>Following</div></div>
  <section class='xtsec'><h3>Stories <button data-pf='archive'><small>Archive</small></button></h3><div class='xtrow'>${live.map(story).join('')||"<span class='xtmut'>No active stories</span>"}</div><div class='xtrow' id='xtarch' hidden style='margin-top:12px'>${stories.filter(s=>!live.includes(s)).map(story).join('')||"<span class='xtmut'>No archived stories yet</span>"}</div></section>
  <section class='xtsec'><h3>My content</h3><div class='xttabs' role='tablist'>${['posts','reels','media','tagged'].map(k=>`<button role='tab' aria-selected='${k===tab}' data-pf='tab' data-id='${k}'>${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</div><div id='xtgrid'></div></section>
  <section class='xtsec'><h3>Creator insights <small>Only you</small></h3><div id='xtins'>${line('Show insights','insights')}</div></section>
  <section class='xtsec'><h3>Saved <small>Only you</small></h3>${line('Saved posts and reels','saved')}</section>
  <section class='xtsec'><h3>Profile management</h3>${line('Privacy, account and security','manage')}</section>`;
  avatar(box.querySelector('.xtav'),me.avatar_url);
  grid().catch(say);
}
function avatar(el,url){
  if(url&&!/["\\\s]/.test(url)){el.textContent='';el.style.background='center/cover url("'+url+'")'}
}

const first=p=>(p.post_media||[]).slice().sort((a,b)=>a.sort_order-b.sort_order).map(m=>m.user_media).find(Boolean);
async function media(el,m){
  const url=await XDB.mediaUrl(m),v=/^video/.test(m.mime_type||'');
  const n=document.createElement(v?'video':'img');n.src=url;if(v){n.muted=true;n.playsInline=true;n.preload='metadata'}else n.alt='';
  el.prepend(n);return n;
}
async function grid(){
  const want=tab;let rows=D.posts;
  if(want==='posts')rows=rows.filter(p=>!p.is_reel);
  if(want==='reels')rows=rows.filter(p=>p.is_reel);
  if(want==='media')rows=rows.filter(first);
  if(want==='tagged'){
    const name=D.me.username||'';
    const found=name?await get('posts?select='+SEL+'&status=eq.published&body=ilike.'+q('*@'+name+'*')+'&order=created_at.desc&limit=60'):[];
    const exact=new RegExp('@'+name+'(?![A-Za-z0-9_])','i');
    rows=found.filter(p=>exact.test(p.body));
  }
  const box=$('xtgrid');if(!box||tab!==want)return;
  box.className='xtgrid'+(want==='reels'?' reel':'');
  box.innerHTML=rows.map(p=>`<button data-pf='open' data-id='${p.id}' data-reel='${p.is_reel?1:''}'>${first(p)?'':esc((p.body||'').slice(0,60))}${p.is_reel?"<span class='xtplay'>▶</span>":''}</button>`).join('');
  if(!rows.length){box.className='xtmut';box.textContent={posts:'No posts yet',reels:'No reels yet',media:'No photos or videos yet',tagged:'No posts mention you yet'}[want]}
  rows.forEach((p,i)=>{const m=first(p);if(m)media(box.children[i],m).catch(()=>{box.children[i].append('Unavailable')})});
}

async function insights(){
  const box=$('xtins');box.textContent='Loading...';
  const ids=D.posts.map(p=>p.id),list='in.('+ids.join(',')+')';
  const count=async t=>ids.length?(await get(t+'?select=post_id&post_id='+list+'&limit=1000')).length:0;
  const [views,likes,comments]=await Promise.all([ids.length?XDB.rest('rpc/post_view_counts','POST',{p_ids:ids}):[],count('post_likes'),count('comments')]);
  const total=views.reduce((n,x)=>n+Number(x.views),0),reached=views.filter(x=>Number(x.views)>0).length;
  const week=D.followers.filter(f=>Date.now()-new Date(f.created_at)<6048e5).length;
  box.innerHTML=[['Views',fnum(total)],['Posts with views',reached+' of '+ids.length],['Likes and comments',fnum(likes+comments)],['Engagement per view',total?Math.round((likes+comments)/total*100)+'%':'No views yet'],['New followers, 7 days',fnum(week)]].map(([k,v])=>`<div class='xtline'><span>${k}</span><b>${v}</b></div>`).join('');
}

async function showStory(id){
  const s=D.stories.find(x=>x.id===id);if(!s)return;
  const o=document.createElement('div');
  o.style.cssText='position:fixed;inset:0;z-index:9999;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px';
  o.innerHTML=`<p>${esc(s.body||'')}</p><button class='xtb' style='padding:14px'>Close</button>`;
  o.lastElementChild.onclick=()=>o.remove();document.body.appendChild(o);
  if(s.user_media){const n=await media(o,s.user_media);n.style.cssText='max-width:100%;max-height:70vh';if(n.play){n.muted=false;n.controls=true}}
}

/* ---- management (private) ---- */
S.XtManage=()=>{
  setTimeout(()=>privacy().catch(say),30);
  return `<div id='xtmanage'><h3>Profile management</h3><div class='glass card'><div id='xtpriv'>Loading privacy settings...</div></div><div class='glass card'><b>Blocked accounts</b><div id='xtblocked'>Loading...</div></div><div class='glass card'><b>Account security</b><div class='fld'><label>New password</label><input type='password' id='xtpw' autocomplete='new-password' minlength='8'></div><button class='fol' data-pf='password'>Change password</button></div>${previous()}</div>`;
};
async function privacy(){
  const [s]=await get('profile_settings?select=profile_visibility,allow_message_requests,allow_calls&user_id=eq.'+uid());
  const box=$('xtpriv');if(!box||!s)return;
  box.innerHTML=`<b>Privacy</b><label class='xtline'>Who can see your profile<select data-set='profile_visibility'>${['public','friends','followers','private'].map(v=>`<option ${v===s.profile_visibility?'selected':''}>${v}</option>`).join('')}</select></label>`+[['allow_message_requests','Allow message requests'],['allow_calls','Allow calls']].map(([k,t])=>`<label class='xtline'>${t}<input type='checkbox' data-set='${k}' ${s[k]?'checked':''}></label>`).join('');
  const links=await get('blocks?select=blocked_id&blocker_id=eq.'+uid());
  const who=links.length?await get('profiles?select=id,username&id=in.('+links.map(l=>l.blocked_id).join(',')+')'):[];
  const b=$('xtblocked');if(!b)return;
  b.innerHTML=links.map(l=>line('@'+esc((who.find(p=>p.id===l.blocked_id)||{}).username||'unavailable account'),"unblock' data-id='"+l.blocked_id,'Unblock')).join('')||"<p class='xtmut'>You have not blocked anyone</p>";
}
document.addEventListener('change',async e=>{
  const k=e.target.dataset&&e.target.dataset.set;if(!k)return;
  const t=e.target,value=t.type==='checkbox'?t.checked:t.value;
  try{const r=await XDB.rest('profile_settings?user_id=eq.'+uid(),'PATCH',{[k]:value});if(!r||!r.length)throw new Error('Setting was not saved');toast('Saved')}
  catch(x){say(x);privacy().catch(say)}
});

const ACT={
  edit:()=>openS('EditProfile'),
  manage:()=>openS('XtManage'),
  saved:()=>openS('MyActivity',0,'saved'),
  retry:load,
  archive:()=>{const a=$('xtarch');a.hidden=!a.hidden},
  tab:async(id,t)=>{tab=id;t.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',b===t));await grid()},
  open:(id,t)=>t.dataset.reel?openPostReel(id):openS('Comments',0,id),
  story:showStory,
  insights,
  unblock:async id=>{await XDB.rest('blocks?blocker_id=eq.'+uid()+'&blocked_id=eq.'+q(id),'DELETE',undefined,'return=minimal');toast('Unblocked');await privacy()},
  password:async()=>{
    const password=$('xtpw').value;if(password.length<8)return toast('Use at least 8 characters');
    const r=await fetch(SB.url+'/auth/v1/user',{method:'PUT',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({password})});
    if(!r.ok){const b=await r.json().catch(()=>({}));throw new Error(b.msg||b.message||'Password was not changed')}
    $('xtpw').value='';toast('Password changed');
  }
};
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-pf]');if(!t)return;
  e.stopPropagation();
  try{await ACT[t.dataset.pf](t.dataset.id,t)}catch(x){say(x)}
},true);

/* if the profile tab was drawn before this file arrived, redraw it */
const old=document.querySelector('.avinfo');
if(old&&XDB.live()){const menu=$('xtmenu');if(menu)menu.remove();old.parentElement.outerHTML=V.me()}
})();
