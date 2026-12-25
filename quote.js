/* Xtrendz quote repost UI. Loaded after the existing app, without replacing its components. */
(()=>{
'use strict';
const esc=v=>typeof window.esc==='function'?window.esc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cache=new Map();
const css=document.createElement('style');
css.textContent=`.xtquoted{display:block;border:1px solid var(--bd,#444);border-radius:14px;padding:12px;margin:10px 0;overflow:hidden;overflow-wrap:anywhere;cursor:pointer;color:inherit;text-align:left}.xtquoted:hover{border-color:#71809a}.xtquoted-head{display:flex;align-items:center;gap:9px;min-width:0}.xtquoted-avatar{width:36px;height:36px;border-radius:50%;background:#343943 center/cover no-repeat;flex:none}.xtquoted-author{min-width:0}.xtquoted-author b,.xtquoted-author small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.xtquoted-author small,.xtquoted-time{color:var(--mut,#999);font-size:12px}.xtquoted-text{margin:9px 0 0;white-space:pre-wrap;line-height:1.45}.xtquoted-media{display:grid;gap:6px;margin-top:9px}.xtquoted-media img,.xtquoted-media video{display:block;width:100%;max-height:320px;object-fit:cover;border-radius:10px;background:#17191d}.xtquoted-unavailable{color:var(--mut,#999);font-size:13px}.xtquote-commentary{margin-bottom:8px}`;
document.head.appendChild(css);
const get=path=>XDB.rest(path);
function original(id){
  const key=String(id);
  if(!cache.has(key))cache.set(key,get('feed_posts?select=id,body,created_at,author_username,author_display_name,author_avatar_url,anonymous_mode,media&status=eq.published&id=eq.'+encodeURIComponent(key)).then(rows=>rows[0]||null).catch(e=>{cache.delete(key);throw e}));
  return cache.get(key);
}
function cardHTML(id){return `<div class="xtquoted" data-quoted-id="${esc(id)}" role="link" tabindex="0" aria-label="Open quoted post" onclick="event.stopPropagation();window.xtOpenQuotedPost(this.dataset.quotedId)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();window.xtOpenQuotedPost(this.dataset.quotedId)}"><span class="xtquoted-unavailable">Loading original post…</span></div>`}
async function hydrate(box){
  const id=box.dataset.quotedId;if(!id||box.dataset.loading)return;
  box.dataset.loading='1';
  try{
    const post=await original(id);
    if(!box.isConnected)return;
    if(!post){box.replaceChildren(Object.assign(document.createElement('span'),{className:'xtquoted-unavailable',textContent:'Original post is unavailable.'}));return}
    const anonymous=post.anonymous_mode&&post.anonymous_mode!=='none';
    const head=document.createElement('div');head.className='xtquoted-head';
    const avatar=document.createElement('span');avatar.className='xtquoted-avatar';
    if(!anonymous&&post.author_avatar_url&&!/["\\\s]/.test(post.author_avatar_url))avatar.style.backgroundImage='url("'+post.author_avatar_url.replace(/[()]/g,'')+'")';
    const byline=document.createElement('span');byline.className='xtquoted-author';
    const name=document.createElement('b');name.textContent=anonymous?'Anonymous':(post.author_display_name||post.author_username||'Original author');
    const handle=document.createElement('small');handle.textContent=(anonymous?'':post.author_username?'@'+post.author_username+' · ':'')+(typeof timeAgo==='function'?timeAgo(post.created_at):'Original post');
    byline.append(name,handle);head.append(avatar,byline);
    const contents=[head];
    if(post.body){const text=document.createElement('p');text.className='xtquoted-text';text.textContent=post.body;contents.push(text)}
    const media=Array.isArray(post.media)?post.media:[];
    if(media.length){const grid=document.createElement('div');grid.className='xtquoted-media';
      for(const item of media.slice(0,4)){
        try{
          const url=await XDB.mediaUrl(item);if(!url)continue;
          const video=/^video\//i.test(item.mime_type||'');const node=document.createElement(video?'video':'img');node.src=url;
          if(video){node.muted=true;node.playsInline=true;node.preload='metadata';node.setAttribute('aria-label','Quoted video')}
          else{node.alt='Original post image';node.loading='lazy'}
          grid.appendChild(node);
        }catch(e){/* Keep the original text and show remaining media if an item is unavailable. */}
      }
      if(grid.childNodes.length)contents.push(grid);
    }
    box.replaceChildren(...contents);
  }catch(e){if(box.isConnected){box.replaceChildren(Object.assign(document.createElement('span'),{className:'xtquoted-unavailable',textContent:'Original post is unavailable.'}))}}
}
function paint(root=document){root.querySelectorAll('.xtquoted[data-quoted-id]:not([data-loading])').forEach(hydrate)}
const obs=new MutationObserver(()=>paint());
obs.observe(document.documentElement,{childList:true,subtree:true});
window.xtQuoteCardHTML=cardHTML;
window.xtOpenQuotedPost=async id=>{
  const key=String(id||'');if(!key)return;
  try{
    let post=POSTS.find(p=>String(p.dbid||'')===key);
    if(!post){
      const rows=await XDB.rest('feed_posts?select=id,author_id,body,audience,created_at,author_username,author_display_name,author_avatar_url,anonymous_mode,is_reel,media&status=eq.published&id=eq.'+encodeURIComponent(key)+'&limit=1');
      const row=rows[0];if(!row)return toast('Original post is unavailable.');
      const first=Array.isArray(row.media)?row.media[0]:null;if(first){try{first.url=await XDB.mediaUrl(first)}catch(e){first.url=''}}
      const numeric=POSTS.map(p=>Number(p.id)).filter(Number.isFinite),nextId=Math.max(0,...numeric)+1;
      const video=first&&String(first.mime_type||'').startsWith('video/');
      post={id:nextId,dbid:row.id,by:row.author_display_name||'Anonymous',username:row.author_username||'anonymous',avatar:row.author_avatar_url||'',own:row.author_id===AUTH.uid(),vf:0,tm:typeof timeAgo==='function'?timeAgo(row.created_at):'',aud:String(row.audience||'public').replace(/^./,x=>x.toUpperCase()),tx:row.body||'',anonymous:row.anonymous_mode&&row.anonymous_mode!=='none',isReel:!!row.is_reel,quoted:null,media:first,m:first?{t:video?'vid':'img',r:video?'16/9':'4/5',g:0,url:first.url,d:'',media_id:first.media_id,bucket_id:first.bucket_id,object_path:first.object_path}:null,lk:0,liked:false,cm:0,rp:0,rpd:false};
      POSTS.unshift(post);
    }
    openS('Comments',0,post.id);
  }catch(e){toast(e.message||'Could not open original post')}
};
window.xtOpenQuoteComposer=id=>{
  if(!XDB.live())return toast('Sign in to quote a post');
  const post=P(id);if(!post||!post.dbid)return toast('This post is not available to quote');
  openS('CreatePost',0,String(post.dbid));
};
const create=S.CreatePost;
if(typeof create==='function')S.CreatePost=function(id){
  const html=create.call(this);
  if(!id)return html;
  const quoteId=String(id);
  let out=html.replace("<div class='fld'><label>Post</label>","<div class='fld xtquote-commentary'><label>Your thoughts</label>");
  out=out.replace("</div><div class='fld'><label>Audience</label>","</div>"+cardHTML(quoteId)+`<input type='hidden' id='xtQuoteId' value='${esc(quoteId)}'><div class='fld'><label>Audience</label>`);
  out=out.replace("onclick='cpPub()'>Publish</button>","onclick='cpPub()'>Publish Quote</button>");
  return out;
};
paint();
})();
