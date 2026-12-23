/* Xtrendz repost and quote. Loaded after profile-counts.js. */
(()=>{
const me=()=>AUTH.uid(),say=e=>toast((e&&e.message)||'Something went wrong');
const get=p=>XDB.rest(p),inn=a=>'in.('+a.join(',')+')';
const css=document.createElement('style');
css.textContent=`.xtov{position:fixed;inset:0;z-index:9999;background:#0008;display:flex;align-items:flex-end;justify-content:center}
.xtsheet{width:100%;max-width:600px;max-height:90vh;overflow:auto;box-sizing:border-box;padding:16px;border-radius:20px 20px 0 0;background:#fff;color:#111}
.xtsheet button,.xtsheet textarea,.xtsheet select{font:inherit;width:100%;box-sizing:border-box;margin-top:8px;padding:13px;border-radius:14px;border:1px solid #8886;background:#fff;color:#111}
.xtsheet button.main{background:#1b2438;color:#fff}
.xtq{display:block;border:1px solid #8886;border-radius:14px;padding:10px;margin:8px 0;cursor:pointer;text-align:left;overflow-wrap:anywhere}
.xtq i{display:inline-block;width:22px;height:22px;border-radius:50%;background:#687d9c center/cover no-repeat;vertical-align:middle;margin-right:6px}
.xtq p{margin:6px 0 0;white-space:pre-wrap}.xtq img,.xtq video{display:block;width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin-top:8px}
.xtrp{display:block;color:var(--mut);font-size:13px;margin-bottom:6px}`;
document.head.appendChild(css);

/* ---- the original post, shown inside a quote ---- */
const originals={};
function original(id){
  return originals[id]||(originals[id]=get('feed_posts?select=id,body,author_username,author_display_name,author_avatar_url,anonymous_mode,media&status=eq.published&id=eq.'+id).then(r=>r[0]||null).catch(e=>{delete originals[id];throw e}));
}
function embed(id){
  const box=document.createElement('div');box.className='xtq';box.textContent='Loading quoted post...';
  original(id).then(async o=>{
    if(!o){box.textContent='This post is not available';return}
    const anon=o.anonymous_mode&&o.anonymous_mode!=='none',url=o.author_avatar_url;
    const pic=document.createElement('i'),name=document.createElement('b'),text=document.createElement('p');
    if(!anon&&url&&!/["\\\s]/.test(url))pic.style.backgroundImage='url("'+url+'")';
    name.textContent=anon?'Anonymous':(o.author_display_name||o.author_username||'Someone')+' @'+(o.author_username||'');
    text.textContent=o.body||'';box.replaceChildren(pic,name,text);
    const list=Array.isArray(o.media)?o.media:[],m=list.find(x=>/^image/.test(x.mime_type))||list.find(x=>/^video/.test(x.mime_type));
    if(!m)return;
    const video=/^video/.test(m.mime_type),n=document.createElement(video?'video':'img'),src=await XDB.mediaUrl(m);
    if(video){n.muted=true;n.playsInline=true;n.preload='metadata';n.src=src+'#t=0.1'}else{n.src=src;n.alt='Quoted post photo'}
    box.appendChild(n);
  }).catch(()=>{box.textContent='Could not load the quoted post'});
  box.onclick=e=>{e.stopPropagation();close();openS('Comments',0,id)};
  return box;
}

/* ---- the menu and the quote composer ---- */
let over=null;
const close=()=>{if(over)over.remove();over=null};
function sheet(){
  close();
  over=document.createElement('div');over.className='xtov';
  over.onclick=e=>{e.stopPropagation();if(e.target===over)close()};
  const s=document.createElement('div');s.className='xtsheet';over.appendChild(s);document.body.appendChild(over);
  return s;
}
const button=(box,label,run,cls)=>{const b=document.createElement('button');b.textContent=label;if(cls)b.className=cls;
  b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await run(b)}catch(e){say(e)}b.disabled=false};box.appendChild(b);return b};
async function menu(id){
  if(!XDB.live())return toast('Sign in to repost');
  const q='post_reposts?post_id=eq.'+id+'&user_id=eq.'+me();
  const had=(await get(q+'&select=post_id')).length>0;
  const s=sheet();
  button(s,had?'Undo repost':'Repost',async()=>{
    if(had)await XDB.rest(q,'DELETE',undefined,'return=minimal');
    else await XDB.rest('post_reposts','POST',{post_id:id,user_id:me()},'return=minimal');
    const p=P(id);if(p){p.rpd=!had;p.rp=p.rp||0}
    asked=0;close();toast(had?'Repost removed':'Reposted');
  },'main');
  button(s,'Quote',()=>composer(id));
  button(s,'Cancel',close);
}
function composer(id){
  const s=sheet();
  const text=document.createElement('textarea');text.rows=4;text.maxLength=10000;text.placeholder='Add your thoughts...';
  const aud=document.createElement('select');
  [['public','Public'],['followers','Followers'],['friends','Friends']].forEach(([v,l])=>aud.add(new Option(l,v)));
  s.append(text,embed(id),aud);
  button(s,'Post quote',async()=>{
    const body=text.value.trim();if(!body)return toast('Write something first');
    const [row]=await XDB.createPost(body,aud.value,{status:'processing',anonymous_mode:'none',is_reel:false,quoted_post_id:id});
    if(!row)throw new Error('The quote could not be created');
    try{await XDB.rest('posts?id=eq.'+row.id,'PATCH',{status:'published'},'return=minimal')}
    catch(e){await XDB.rest('posts?id=eq.'+row.id,'DELETE',undefined,'return=minimal').catch(()=>{});throw e}
    close();toast('Quote posted');
    await XDB.loadFeed();openS('HomeFeed');
  },'main');
  button(s,'Cancel',close);
}

/* take over the repost icon: on posts it sits just before the like icon, on reels it is third down */
window.addEventListener('click',e=>{
  if(!XDB.live()||!e.target.closest||e.target.closest('.xtov,.fsv'))return;
  let id=null;
  const reel=e.target.closest('#rfx .rl[data-i]');
  if(reel){
    const items=[...reel.querySelectorAll('.rside .ra:not(.xteye)')];
    if(items[2]&&items[2].contains(e.target))id=RLS[reel.dataset.i].pid;
  }else{
    for(let row=e.target.parentElement;row&&!id;row=row.parentElement){
      const like=row.querySelector(':scope > [onclick^="likeP("], :scope > * > [onclick^="likeP("]');
      if(!like)continue;
      const icons=[...row.querySelectorAll('svg')],h=icons.findIndex(s=>like.contains(s));
      if(h>0){let item=icons[h-1];while(item.parentElement!==row)item=item.parentElement;
        const m=like.getAttribute('onclick').match(/[0-9a-f-]{36}/);
        if(m&&!item.contains(like)&&item.contains(e.target))id=m[0]}
      break;
    }
  }
  if(!id)return;
  e.stopPropagation();e.preventDefault();menu(id).catch(say);
},true);

/* ---- show quotes and "reposted by" on the cards ---- */
const info={};let asked=0,busy=false;
async function load(ids){
  if(busy||(Date.now()-asked<15000&&ids.every(id=>info[id])))return;
  if(Date.now()-asked<3000)return;
  busy=true;asked=Date.now();
  try{
    const [posts,reposts]=await Promise.all([
      get('posts?select=id,quoted_post_id&id='+inn(ids)),
      get('post_reposts?select=post_id,user_id&post_id='+inn(ids)+'&order=created_at.desc&limit=1000')]);
    const users=[...new Set(reposts.map(r=>r.user_id))].filter(u=>u!==me()).slice(0,100);
    const people=users.length?await get('profiles?select=id,username&id='+inn(users)):[];
    ids.forEach(id=>{
      const r=reposts.filter(x=>x.post_id===id),mine=r.some(x=>x.user_id===me());
      const other=people.find(p=>r.some(x=>x.user_id===p.id)),rest=r.length-1;
      const who=mine?'You':other?'@'+other.username:'';
      info[id]={quote:(posts.find(p=>p.id===id)||{}).quoted_post_id||null,by:who?'\u21bb '+who+(rest>0?' and '+rest+' more':'')+' reposted':''};
    });
  }catch(e){console.warn(e)}
  busy=false;
}
function paint(){
  if(!XDB.live())return;
  const ids=[];
  document.querySelectorAll('[onclick^="likeP("]').forEach(like=>{
    if(like.closest('.fsv,.rl,.xtov'))return;
    const m=like.getAttribute('onclick').match(/[0-9a-f-]{36}/),row=like.closest('.acts')||like.parentElement;
    if(!m||!row||!row.parentElement)return;
    const id=m[0],card=row.parentElement,i=info[id];ids.push(id);
    if(!i)return;
    if(i.quote&&!card.querySelector(':scope > .xtq'))row.before(embed(i.quote));
    let label=card.querySelector(':scope > .xtrp');
    if(i.by){
      if(!label){label=document.createElement('small');label.className='xtrp';card.prepend(label)}
      if(label.textContent!==i.by)label.textContent=i.by;
    }else if(label)label.remove();
  });
  if(ids.length)load([...new Set(ids)]);
}
setInterval(paint,1000);
})();
