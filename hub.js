/* Profile activity, drafts, creator and seller, admin review, badges, home view counts. Loaded after engage.js. */
(()=>{
const me=()=>AUTH.uid(),say=e=>toast((e&&e.message)||'Something went wrong');
const get=p=>XDB.rest(p);
const inn=a=>'in.('+a.join(',')+')';
const note=t=>"<div class='glass card' style='text-align:center'>"+t+"</div>";
const btn=(label,act,arg)=>"<button class='fol' style='margin:4px' data-hub='"+act+"' data-arg='"+(arg||'')+"'>"+label+"</button>";

/* ---- profile menu ---- */
const NAMES={posts:'My posts',reels:'My reels',drafts:'Drafts',saved:'Saved',reposts:'Reposts',history:'Watch history',creator:'Verification',seller:'Seller',admin:'Review applications'};
const roles=async()=>(await get('user_roles?select=role&user_id=eq.'+me())).map(r=>r.role);
const oldMe=V.me;
V.me=()=>{
  const html=oldMe();if(!XDB.live())return html;
  setTimeout(menu,50);
  return html+"<div class='glass card' id='xtmenu' style='text-align:center'></div>";
};
async function menu(){
  const e=$('xtmenu');if(!e||e.dataset.done)return;e.dataset.done=1;
  let mine=[];try{mine=await roles()}catch(x){console.warn(x)}
  e.innerHTML=['posts','reels','drafts','saved','reposts','history'].map(k=>btn(NAMES[k],'open',k)).join('')+'<hr style="opacity:.2">'+
    btn(mine.includes('creator')?'Creator dashboard':'Verification','open','creator')+
    btn(mine.includes('seller')?'Seller dashboard':'Become a seller','open','seller')+
    (mine.includes('admin')?btn(NAMES.admin,'open','admin'):'');
}
/* the menu is also added if the profile tab was drawn before this file arrived */
setInterval(()=>{const c=document.querySelector('.avinfo');if(c&&XDB.live()&&!$('xtmenu')){const d=document.createElement('div');d.className='glass card';d.id='xtmenu';d.style.textAlign='center';c.parentElement.after(d);menu()}},1000);

S.MyActivity=key=>{
  setTimeout(()=>show(key).catch(e=>{const b=$('xthub');if(b)b.innerHTML=note(esc(e.message||'Could not load')+'<br>'+btn('Retry','open',key))}),30);
  return "<h3 style='text-align:center'>"+NAMES[key]+"</h3><div id='xthub'>"+note('Loading...')+"</div>";
};
async function byIds(ids){
  if(!ids.length)return [];
  const rows=await get('feed_posts?select=id,body,is_reel,created_at&status=eq.published&id='+inn(ids));
  return ids.map(i=>rows.find(r=>r.id===i)).filter(Boolean);
}
const item=(r,draft)=>"<div class='glass card'><small style='color:var(--mut)'>"+(r.is_reel?'Reel':'Post')+', '+timeAgo(r.created_at)+"</small><p style='white-space:pre-wrap;overflow-wrap:anywhere'>"+esc(r.body||'(media only)')+"</p>"+(draft?btn('Publish','publish',r.id)+btn('Delete','drop',r.id):btn('Open',r.is_reel?'reel':'post',r.id))+"</div>";
async function show(key){
  const box=$('xthub');if(!box)return;
  if(key==='creator')return verification(box);
  if(key==='seller')return role(box,key);
  if(key==='admin')return admin(box);
  const u=me();let rows;
  if(key==='posts'||key==='reels'||key==='drafts')rows=await get('posts?select=id,body,is_reel,created_at&author_id=eq.'+u+'&order=created_at.desc&limit=100&status=eq.'+(key==='drafts'?'draft':'published')+(key==='drafts'?'':'&is_reel=eq.'+(key==='reels')));
  else{
    const t={saved:['saved_posts','created_at'],reposts:['post_reposts','created_at'],history:['post_views','viewed_at']}[key];
    const links=await get(t[0]+'?select=post_id&user_id=eq.'+u+'&order='+t[1]+'.desc&limit=100');
    rows=await byIds(links.map(l=>l.post_id));
    if(key==='history')rows=rows.filter(r=>r.is_reel);
  }
  box.innerHTML=rows.length?rows.map(r=>item(r,key==='drafts')).join(''):note('Nothing here yet');
}

/* ---- creator and seller ---- */
const verifier=async()=>{for(let i=0;i<50&&!window.xtVerify;i++)await new Promise(r=>setTimeout(r,100));if(!window.xtVerify)throw new Error('Verification is still loading. Try again');return window.xtVerify};
/* the creator page is the verification page: dashboard for verified creators, then progress and applications */
async function verification(box){
  const v=await verifier(),verified=(await XDB.rest('rpc/creator_overview','POST',{})).can_sell||(await roles()).includes('creator');
  box.textContent='';
  if(verified){const d=document.createElement('div');box.append(d);await dashboard(d,'creator');d.insertAdjacentHTML('beforeend',"<button class='fol' style='margin:4px' data-hub='studio' data-arg=''>Creator studio</button>")}
  const rest=document.createElement('div');box.append(rest);await v.page(rest);
}
async function role(box,kind){
  const u=me();
  if((await roles()).includes(kind))return dashboard(box,kind);
  const [a]=await get('role_applications?select=status&user_id=eq.'+u+'&kind=eq.'+kind+'&order=created_at.desc&limit=1');
  if(a&&a.status==='pending'){box.innerHTML=note('Your application is waiting for admin review.');return}
  box.innerHTML="<div class='glass card'>"+(a?'<p>Your last application was not approved. You can apply again.</p>':'')+
    '<p>'+(kind==='creator'?'Creators get a verification badge and a dashboard with views, likes, comments, reposts and followers.':'Approved sellers get a seller pass and a seller dashboard.')+"</p><div class='fld'><label>"+(kind==='creator'?'Tell us about your content':'Tell us what you will sell')+"</label><textarea id='xtwhy' rows='5' maxlength='2000'></textarea></div>"+btn('Send application','apply',kind)+'</div>';
}
async function dashboard(box,kind){
  const u=me();
  if(kind==='seller'){box.innerHTML=note('<b>Seller pass: active</b><br><small>Pass number '+u.slice(0,8).toUpperCase()+'</small>');return}
  const ids=(await get('posts?select=id&status=eq.published&author_id=eq.'+u+'&order=created_at.desc&limit=100')).map(p=>p.id);
  const count=async t=>ids.length?(await get(t+'?select=post_id&post_id='+inn(ids)+'&limit=1000')).length:0;
  const [views,likes,comments,reposts,fans]=await Promise.all([
    ids.length?XDB.rest('rpc/post_view_counts','POST',{p_ids:ids}).then(v=>v.reduce((n,x)=>n+Number(x.views),0)):0,
    count('post_likes'),count('comments'),count('post_reposts'),
    get('follows?select=follower_id&following_id=eq.'+u+'&limit=1000').then(f=>f.length)]);
  box.innerHTML=note('<b>Verified creator \u2713</b>')+[['Posts and reels',ids.length],['Views',views],['Likes',likes],['Comments',comments],['Reposts',reposts],['Followers',fans]]
    .map(([k,v])=>"<div class='glass card' style='display:flex;justify-content:space-between'><span>"+k+'</span><b>'+fnum(v)+'</b></div>').join('');
}
async function admin(box){
  const rows=await get('role_applications?select=id,user_id,kind,details&status=eq.pending&order=created_at.asc&limit=100');
  const who=rows.length?await get('profiles?select=id,username&id='+inn(rows.map(r=>r.user_id))):[];
  box.innerHTML=rows.length?rows.map(r=>"<div class='glass card'><b>@"+esc((who.find(p=>p.id===r.user_id)||{}).username||'unknown')+'</b> wants to be a '+r.kind+"<p style='white-space:pre-wrap;overflow-wrap:anywhere'>"+esc(r.details)+'</p>'+btn('Approve','yes',r.id)+btn('Reject','no',r.id)+'</div>').join(''):note('No applications waiting');
  await (await verifier()).review(box);
}

/* ---- actions ---- */
const reopen=k=>show(k);
const ACT={
  open:k=>openS('MyActivity',0,k),
  studio:()=>openS('CreatorStudio'),
  reel:id=>openPostReel(id),
  post:id=>openS('Comments',0,id),
  publish:async id=>{await XDB.rest('posts?id=eq.'+id,'PATCH',{status:'published'},'return=minimal');toast('Published');await XDB.loadFeed();await reopen('drafts')},
  drop:async id=>{if(!confirm('Delete this draft?'))return;await XDB.rest('posts?id=eq.'+id,'DELETE',undefined,'return=minimal');await reopen('drafts')},
  apply:async kind=>{const t=$('xtwhy').value.trim();if(t.length<10)return toast('Write at least 10 characters');
    await XDB.rest('role_applications','POST',{user_id:me(),kind,details:t},'return=minimal');toast('Application sent');await reopen(kind)},
  yes:async id=>{await XDB.rest('rpc/review_application','POST',{p_id:id,p_approve:true});toast('Approved');await reopen('admin')},
  no:async id=>{await XDB.rest('rpc/review_application','POST',{p_id:id,p_approve:false});toast('Rejected');await reopen('admin')},
  draft:async()=>{
    let saved=false;const real=XDB.rest,b=$('cpb');if(b&&b.disabled)return;
    XDB.rest=function(p,m,body,pref){if(m==='PATCH'&&p.startsWith('posts?id=')&&body&&body.status==='published'){body={status:'draft'};saved=true}return real.call(XDB,p,m,body,pref)};
    try{await cpPub()}finally{XDB.rest=real}
    if(saved){toast('Saved to drafts');openS('MyActivity',0,'drafts')}
  },
  repost:async id=>{
    const q='post_reposts?post_id=eq.'+id+'&user_id=eq.'+me();
    const had=(await get(q+'&select=post_id')).length>0;
    if(had)await XDB.rest(q,'DELETE',undefined,'return=minimal');else await XDB.rest('post_reposts','POST',{post_id:id,user_id:me()},'return=minimal');
    const p=P(id);if(p){p.rpd=!had;p.rp=Math.max(0,(p.rp||0))}
    toast(had?'Repost removed':'Reposted');if(CUR==='HomeFeed')feedR();
  }
};
const busy=new Set();
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-hub]');if(!t)return;
  e.stopPropagation();
  const k=t.dataset.hub+t.dataset.arg;if(busy.has(k))return;busy.add(k);
  try{await ACT[t.dataset.hub](t.dataset.arg)}catch(x){say(x)}finally{busy.delete(k)}
},true);

/* Save as draft button on both composers */
['CreatePost','CreateReel'].forEach(n=>{const f=S[n];S[n]=a=>f(a)+"<button class='fol' style='width:100%;margin-top:8px' data-hub='draft' data-arg=''>Save as draft</button>"});

/* ---- verification badge ---- */
const load=XDB.loadFeed;
XDB.loadFeed=window.xtLoadFeed=async()=>{
  await load();
  try{const v=new Set((await get('profiles?select=username&verified_at=not.is.null&limit=1000')).map(p=>p.username));
    POSTS.forEach(p=>{p.vf=!p.anonymous&&v.has(p.username)?1:0})}catch(e){console.warn(e)}
};

/* ---- views: home posts and text reels too; reel watch time order ---- */
const last={};
const eye=new IntersectionObserver(es=>es.forEach(x=>{
  const id=x.target.xtid;
  if(!x.isIntersecting||x.intersectionRatio<.6||!id||!XDB.live()||Date.now()-(last[id]||0)<60000)return;
  last[id]=Date.now();
  XDB.rest('post_views?on_conflict=post_id,user_id','POST',{post_id:id,user_id:me(),viewed_at:new Date().toISOString()},'resolution=merge-duplicates,return=minimal').catch(e=>{last[id]=0;console.warn(e)});
}),{threshold:.6});
setInterval(()=>{
  if(!XDB.live())return;
  document.querySelectorAll('#rfx .rl[data-i]').forEach(c=>{const r=RLS[c.dataset.i];if(r){c.xtid=r.pid;eye.observe(c)}});
  document.querySelectorAll('[onclick^="likeP("]').forEach(like=>{
    if(like.closest('.fsv,.rl'))return;
    const m=like.getAttribute('onclick').match(/[0-9a-f-]{36}/),p=m&&P(m[0]),row=like.closest('.acts')||like.parentElement;
    if(!p||!row)return;
    const card=row.parentElement;card.xtid=p.id;eye.observe(card);
    let s=row.nextElementSibling;
    if(!s||!s.classList.contains('xtstat')){s=document.createElement('small');s.className='xtstat';s.style.cssText='display:block;color:var(--mut);padding:4px 0';row.after(s)}
    const n=(p.rp||0)+(p.rpd?1:0),has=card.querySelector('[onclick*="repost" i],[onclick*="rpd"]');
    const html=fnum(p.views||0)+' views, '+fnum(n)+' reposts'+(has?'':" <span class='sc' data-hub='repost' data-arg='"+p.id+"'>"+(p.rpd?'Undo repost':'Repost')+'</span>');
    if(s.dataset.h!==html){s.dataset.h=html;s.innerHTML=html}
  });
},1500);

if(XDB.live())XDB.loadFeed().then(()=>{if(CUR==='HomeFeed')feedR()}).catch(()=>{});
})();
