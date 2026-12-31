/* Xtrendz: other people's profiles (posts, reels, reposts, followers, mutuals) and karma. Load last. */
(()=>{
const enc=encodeURIComponent,uid=()=>AUTH.uid(),get=p=>XDB.rest(p),rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const say=e=>toast((e&&e.message)||'Something went wrong');
const h=s=>esc(String(s==null?'':s)).replace(/'/g,'&#39;').replace(/"/g,'&quot;');
const PAGE=10,views={};
const css=document.createElement('style');
css.textContent=`#xtpp{max-width:600px;margin:0 auto;overflow-wrap:anywhere}
#xtpp button,.xtkarma button{font:inherit;color:inherit;cursor:pointer;background:none;border:0}
#xtpp .xpp-av{width:92px;height:92px;border-radius:50%;margin:0 auto 10px;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700;color:#fff;background:#687d9c center/cover}
#xtpp .xpp-stats{display:grid;grid-template-columns:repeat(4,1fr);margin:12px 0}
#xtpp .xpp-stats button{padding:4px 0;font-size:12px;color:var(--mut)}#xtpp .xpp-stats b{display:block;font-size:19px;color:var(--tx)}
#xtpp .xpp-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
#xtpp .xpp-acts button{border:1px solid var(--bd);border-radius:12px;padding:10px 14px}
#xtpp .xpp-acts button.main{background:var(--chrome);color:var(--on);font-weight:700;border:0}
#xtpp .xpp-acts button:disabled{opacity:.55;cursor:default}
#xtpp .xpp-tabs{display:grid;grid-template-columns:repeat(3,1fr);margin-bottom:10px}
#xtpp .xpp-tabs button{padding:11px 0;border-bottom:2px solid transparent;color:var(--mut)}
#xtpp .xpp-tabs button[aria-selected=true]{color:var(--tx);border-color:var(--tx);font-weight:700}
#xtpp .xpp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#xtpp .xpp-grid button{aspect-ratio:3/4;border-radius:10px;background:#55708a44 center/cover;position:relative;overflow:hidden;padding:0;font-size:12px}
.xpp-grid video,.xpp-grid img{width:100%;height:100%;object-fit:cover;display:block}
.xpp-note{text-align:center;color:var(--mut)}
.xtkarma{text-align:center;border:1px solid var(--bd);border-radius:14px;padding:10px;margin:10px 0}
.xtkarma small{display:block;color:var(--mut)}.xtkarma b{display:block;font-size:17px;margin:2px 0}
.xtkarma p{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
.xpp-over{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center}
.xpp-sheet{width:100%;max-width:520px;max-height:75vh;overflow:auto;background:#161a24;color:#fff;border-radius:18px 18px 0 0;padding:16px}
.xpp-sheet button{font:inherit;color:#fff;background:none;border:1px solid #3b4050;border-radius:12px;padding:10px 14px;margin:8px 8px 0 0;cursor:pointer}
.xpp-sheet .who{display:block;width:100%;text-align:left;margin:6px 0 0}.xpp-sheet .who small{display:block;opacity:.65}
.xpp-sheet textarea{width:100%;box-sizing:border-box;font:inherit;border-radius:12px;padding:10px;margin-top:8px}`;
document.head.appendChild(css);

const initials=n=>String(n||'?').split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
const karmaHTML=(item,text,who,own)=>`<div class='xtkarma'><small>${who} karma</small><b>${h(item)}</b>${text?`<p>${h(text)}</p>`:own?"<small>Add a few words about what it means to you</small>":''}${own?"<button data-pp='karma' style='text-decoration:underline;margin-top:6px'>"+(text?'Edit description':'Add description')+"</button>":''}</div>`;

function sheet(html){
  const o=document.createElement('div');o.className='xpp-over';o.innerHTML="<div class='xpp-sheet'>"+html+"</div>";
  o.addEventListener('click',e=>{if(e.target===o||e.target.dataset.x!=null)o.remove()});
  document.body.appendChild(o);return o;
}

/* ---- karma description (own) ---- */
function editKarma(text,done){
  const o=sheet("<b>Describe your karma</b><textarea rows='3' maxlength='200' placeholder='What does it say about you?'></textarea><button data-save>Save</button><button data-x>Cancel</button>");
  const t=o.querySelector('textarea'),b=o.querySelector('[data-save]');t.value=text||'';
  b.onclick=async()=>{b.disabled=true;try{await rpc('karma_describe',{p_text:t.value});o.remove();toast('Karma saved');done()}catch(e){b.disabled=false;say(e)}};
}

/* ---- the profile screen ---- */
const state=name=>views[name]||(views[name]={tab:'posts',shown:PAGE});
S.PersonProfile=n=>{
  const name=String(n||'').trim();
  if(!name)return "<div class='glass card xpp-note'>Profile unavailable.</div>";
  if(!XDB.live())return "<div class='glass card xpp-note'>Sign in to see profiles.</div>";
  setTimeout(()=>load(name).catch(e=>{const b=box(name);if(b)b.innerHTML=`<div class='glass card xpp-note'>${h(e.message||'Could not load this profile')}<br><button data-pp='retry'>Try again</button></div>`}));
  const v=state(name);
  return "<div id='xtpp' data-n='"+h(name)+"'>"+(v.d?page(v):"<div class='glass card xpp-note'>Loading profile...</div>")+"</div>";
};
const box=name=>{const b=$('xtpp');return b&&b.dataset.n===name?b:null};
const current=()=>{const b=$('xtpp');return b&&views[b.dataset.n]};

async function load(name){
  const v=state(name);if(box(name)&&v.d)content(v);
  const d=await rpc('profile_page',{p_name:name});
  const b=box(name);if(!d){v.d=null;if(b)b.innerHTML="<div class='glass card xpp-note'>This profile is not available.</div>";return}
  const mine='&author_id=eq.'+d.id+'&status=eq.published&anonymous_mode=eq.none';
  const [posts,reposts]=await Promise.all([
    get('feed_posts?select=id,is_reel,created_at'+mine+'&order=created_at.desc&limit=200'),
    get('post_reposts?select=post_id,created_at&user_id=eq.'+d.id+'&order=created_at.desc&limit=100')]);
  Object.assign(v,{name,d,posts:posts.filter(p=>!p.is_reel),reels:posts.filter(p=>p.is_reel),reposts:reposts.map(r=>({id:r.post_id}))});
  const now=box(name);if(!now)return;
  now.innerHTML=page(v);content(v);
}

function actions(v){
  const d=v.d,m=d.message,r=d.request;
  if(d.me)return "<button class='main' data-pp='edit'>Edit profile</button>";
  const b=(label,act,cls)=>`<button ${act?"data-pp='"+act+"'":'disabled'} class='${cls||''}'>${label}</button>`;
  let out='';
  if(d.friend){
    out+=b('Message','chat','main')+`<button onclick='CN=${h(qid(d.username))};openS("VoiceCall")'>Voice call</button><button onclick='CN=${h(qid(d.username))};openS("VideoCall")'>Video call</button>`;
  }else{
    if(!m||m.status==='cancelled'||(!m.mine&&m.status!=='pending'&&m.status!=='accepted'))out+=b('Message','ask','main');
    else if(m.status==='accepted')out+=b('Message','chat','main');
    else if(!m.mine)out+=b('Reply to their request','requests','main');
    else out+=b(m.status==='pending'?'Message request sent':'Message request used');
    if(r&&r.mine)out+=b('Friend request sent')+b('Cancel request','fr_cancel');
    else if(r)out+=b('Accept friend','fr_accept')+b('Decline','fr_decline');
    else out+="<button data-pp='add' data-fit='1'>Add friend</button>";
  }
  out+=b(d.i_follow?'Following':'Follow','follow');
  out+=b('Report','report');
  if(typeof CRE!=='undefined'&&(CRE[v.name]||CRE[d.name]))out+=`<button onclick='openS("GiftShop",0,${h(qid(d.name))})'>Send a gift</button>`;
  if(d.friend)out+=b('Friends ✓ · Remove','unfriend');
  return out;
}

function page(v){
  const d=v.d,stat=(n,label,kind)=>`<button ${kind?"data-pp='people' data-k='"+kind+"'":"data-pp='tab' data-k='posts'"}><b>${fnum(n)}</b>${label}</button>`;
  const photo=d.avatar&&!/["'\\\s()]/.test(d.avatar)?` style='background-image:url("${d.avatar}")'`:'';
  return `<div class='glass card' style='text-align:center'><div class='xpp-av'${photo}>${photo?'':h(initials(d.name))}</div>
  <b style='font-size:19px'>${h(d.name)}${d.verified?" <span style='color:#3b8cf0' title='Verified'>✓</span>":''}</b>
  <small style='display:block;color:var(--mut)'>@${h(d.username)}${d.friend?' · Friend':''}</small>${d.bio?`<p style='white-space:pre-wrap'>${h(d.bio)}</p>`:''}
  ${karmaHTML(d.karma,d.karma_text,d.me?'Your':'Their',d.me)}
  <div class='xpp-stats'>${stat(v.posts.length+v.reels.length,'Posts')}${stat(d.followers,'Followers','followers')}${stat(d.following,'Following','following')}${d.me?'':stat(d.mutuals,'Mutuals','mutuals')}</div>
  <div class='xpp-acts'>${actions(v)}</div></div>
  <div class='xpp-tabs' role='tablist'>${['posts','reels','reposts'].map(k=>`<button role='tab' data-pp='tab' data-k='${k}' aria-selected='${k===v.tab}'>${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</div>
  <div id='xtppc'></div>`;
}

/* feed posts are loaded through the same loader as the feed, so every post type draws the same way */
async function ensure(ids){
  const missing=ids.filter(id=>!P(id));
  await Promise.all(missing.map(id=>window.xtReload(id)));
  const fresh=ids.filter(id=>missing.includes(id)&&P(id));
  if(!fresh.length)return;
  const list='in.('+fresh.join(',')+')';
  const [saved,reposts,seen]=await Promise.all([
    get('saved_posts?select=post_id&user_id=eq.'+uid()+'&post_id='+list),
    get('post_reposts?select=post_id,user_id&post_id='+list+'&limit=1000'),
    rpc('post_view_counts',{p_ids:fresh})]).catch(()=>[[],[],[]]);
  fresh.forEach(id=>{const p=P(id),r=reposts.filter(x=>x.post_id===id);
    p.sv=saved.some(x=>x.post_id===id);p.rpd=r.some(x=>x.user_id===uid());p.rp=r.length-(p.rpd?1:0);
    p.views=Number((seen.find(x=>x.post_id===id)||{}).views||0)});
}

const empty={posts:'No posts to show yet',reels:'No reels to show yet',reposts:'No reposts yet'};
let turn=0;
async function content(v){
  const c=$('xtppc');if(!c||!box(v.name))return;
  const mine=++turn,tab=v.tab,all=v[tab];
  if(!all.length){c.innerHTML=`<div class='glass card xpp-note'>${empty[tab]}</div>`;return}
  const shown=all.slice(0,tab==='reels'?v.shown*2:v.shown),ids=shown.map(x=>x.id);
  if(ids.some(id=>!P(id)))c.innerHTML="<div class='glass card xpp-note'>Loading...</div>";
  await ensure(ids);
  if(mine!==turn||!c.isConnected)return;
  const posts=ids.map(id=>P(id)).filter(Boolean);
  const more=all.length>shown.length?"<div style='text-align:center'><button data-pp='more' class='sc'>Show more</button></div>":'';
  if(!posts.length){c.innerHTML="<div class='glass card xpp-note'>These posts could not be loaded.<br><button data-pp='retry'>Try again</button></div>";return}
  if(tab==='reels'){
    c.innerHTML="<div class='xpp-grid'>"+posts.map(p=>{const it=p.items&&p.items[0];
      return `<button onclick='openPostReel(${qid(p.id)})' aria-label='Open reel'>${!it||!it.url?h(p.tx.slice(0,60))||'▶':it.poster?`<img src='${h(it.poster)}' alt=''>`:`<video src='${h(it.url)}#t=0.1' muted playsinline preload='metadata'></video>`}</button>`}).join('')+"</div>"+more;
    return;
  }
  c.innerHTML=posts.map(p=>(tab==='reposts'?`<small class='xpp-note' style='display:block;text-align:left;margin:0 0 4px 6px'>${ic('repost',13)} ${h(v.d.me?'You':v.d.name)} reposted</small>`:'')+postH(p)).join('')+more;
}

async function people(v,kind){
  const title={followers:'Followers',following:'Following',mutuals:'Mutual friends'}[kind];
  const o=sheet(`<b>${title}</b><div data-l>Loading...</div><button data-x>Close</button>`),l=o.querySelector('[data-l]');
  try{
    const rows=await rpc('profile_people',{p_user:v.d.id,p_kind:kind});
    l.innerHTML=rows.length?rows.map((r,i)=>`<button class='who' data-i='${i}'>${h(r.name)}<small>@${h(r.username)}</small></button>`).join(''):`<p>${kind==='mutuals'?'No mutual friends yet':kind==='followers'?'No followers yet':'Not following anyone yet'}</p>`;
    l.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{o.remove();person(rows[b.dataset.i].username)});
  }catch(e){l.textContent=e.message||'Could not load'}
}

function ask(v){
  const o=sheet(`<b>Message ${h(v.d.name)}</b><p>You are not friends yet, so you can send one message request. You cannot send another if it is declined.</p><textarea rows='3' maxlength='500'></textarea><button data-send>Send request</button><button data-x>Cancel</button>`);
  const t=o.querySelector('textarea'),go=o.querySelector('[data-send]');
  go.onclick=async()=>{const text=t.value.trim();if(!text)return toast('Write a message first');go.disabled=true;
    try{await XDB.rest('message_requests','POST',{sender_id:uid(),recipient_id:v.d.id,initial_message:text},'return=minimal');toast('Message request sent')}
    catch(e){toast(/duplicate|23505/i.test(e.message)?'You have already used your message request':/row-level/i.test(e.message)?'This person is not accepting message requests':e.message||'Could not send')}
    o.remove();load(v.name).catch(say)};
}

const answer=(v,status)=>XDB.rest('friend_requests?id=eq.'+enc(v.d.request.id),'PATCH',{status,responded_at:new Date().toISOString()},'return=minimal');
const relationsChanged=()=>XDB.loadRelationships&&XDB.loadRelationships().catch(()=>{});
const ACT={
  retry:v=>load(v.name),
  edit:()=>openS('EditProfile'),
  karma:v=>editKarma(v.d.karma_text,()=>load(v.name).catch(say)),
  people:(v,t)=>people(v,t.dataset.k),
  tab:(v,t)=>{v.tab=t.dataset.k;v.shown=PAGE;$('xtpp').querySelectorAll('.xpp-tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.k===v.tab));return content(v)},
  more:v=>{v.shown+=PAGE;return content(v)},
  chat:v=>chatOpen(v.d.name),
  ask,
  requests:()=>openS('MessageRequests'),
  report:v=>window.xtReport&&xtReport('user','@'+v.d.username),
  add:async v=>{try{await XDB.rest('friend_requests','POST',{sender_id:uid(),recipient_id:v.d.id},'return=minimal');toast('Friend request sent')}
    catch(e){throw new Error(/duplicate|23505/i.test(e.message)?'You have already sent this person a request':e.message)}await load(v.name)},
  fr_cancel:async v=>{await answer(v,'cancelled');await relationsChanged();await load(v.name)},
  fr_accept:async v=>{await answer(v,'accepted');await relationsChanged();await load(v.name)},
  fr_decline:async v=>{await answer(v,'declined');await relationsChanged();await load(v.name)},
  unfriend:async v=>{if(!confirm('Remove this friend?'))return;await rpc('remove_friend',{p_other:v.d.id});await relationsChanged();await load(v.name)},
  follow:async v=>{const on=!v.d.i_follow;
    if(on)await XDB.rest('follows','POST',{follower_id:uid(),following_id:v.d.id},'return=minimal');
    else await XDB.rest('follows?follower_id=eq.'+uid()+'&following_id=eq.'+v.d.id,'DELETE',undefined,'return=minimal');
    if(typeof FOLL!=='undefined')FOLL[v.d.username]=FOLL[v.d.name]=on;
    toast(on?'Following '+v.d.name:'Unfollowed '+v.d.name);await load(v.name)}
};
let busy=false;
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-pp]');if(!t)return;
  const v=current();
  if(t.closest('#xtp')&&t.dataset.pp==='karma'){editKarma(mine&&mine.description,paintMine);return}
  if(!v||!t.closest('#xtpp')||busy)return;
  busy=true;
  try{await ACT[t.dataset.pp](v,t)}catch(x){say(x)}
  busy=false;
});

/* ---- karma on your own profile ---- */
let mine=null,painting=false;
async function paintMine(){
  const root=$('xtp');if(!root||painting)return;
  painting=true;
  try{
    const [me]=await get('profiles?select=username&id=eq.'+uid());
    const d=me&&await rpc('profile_page',{p_name:me.username});
    const at=root.querySelector('.xtstats');
    if(d&&at&&root.isConnected){
      mine={item:d.karma,description:d.karma_text};
      const old=root.querySelector('.xtkarma');if(old)old.remove();
      at.insertAdjacentHTML('beforebegin',karmaHTML(d.karma,d.karma_text,'Your',true));
    }
  }catch(e){console.warn(e)}
  setTimeout(()=>painting=false,1500);
}
setInterval(()=>{const r=$('xtp');if(r&&XDB.live()&&r.querySelector('.xtstats')&&!r.querySelector('.xtkarma'))paintMine()},600);

/* a profile opened before this file arrived */
if(CUR==='PersonProfile'){const b=document.querySelector('#main .acts');const t=document.querySelector('#main .bk b');if(b&&t)openS('PersonProfile',1,t.textContent)}
})();
