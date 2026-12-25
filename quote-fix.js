/* Quote posts: make sure the link to the original is saved, then show the original inside the quoting post. Loaded after quote.js. */
(()=>{
const make=XDB.createPost;
XDB.createPost=async function(text,audience,extra){
  const rows=await make.apply(XDB,arguments),q=extra&&extra.quoted_post_id;
  if(q&&rows&&rows[0]){
    try{await XDB.rest('posts?id=eq.'+rows[0].id,'PATCH',{quoted_post_id:q},'return=minimal')}
    catch(e){await XDB.rest('posts?id=eq.'+rows[0].id,'DELETE').catch(()=>{});throw e}
  }
  return rows;
};

/* the feed view has no quoted_post_id column, so read it from posts */
const done=new WeakSet();
async function links(){
  const todo=POSTS.filter(p=>!done.has(p)&&/^[0-9a-f-]{36}$/.test(String(p.id))).slice(0,100);
  if(!todo.length)return;
  todo.forEach(p=>done.add(p));
  try{
    const rows=await XDB.rest('posts?select=id,quoted_post_id&quoted_post_id=not.is.null&id=in.('+todo.map(p=>p.id).join(',')+')');
    todo.forEach(p=>{const r=rows.find(x=>x.id===p.id);p.quotedId=r?r.quoted_post_id:null});
  }catch(e){todo.forEach(p=>done.delete(p));console.warn(e)}
}
function show(){
  document.querySelectorAll('[onclick^="likeP("]').forEach(like=>{
    if(like.closest('.fsv,.rl'))return;
    const m=like.getAttribute('onclick').match(/[0-9a-f-]{36}/),p=m&&P(m[0]),row=like.closest('.acts')||like.parentElement;
    if(!p||!p.quotedId||!row||row.parentElement.querySelector('.xtquoted'))return;
    row.insertAdjacentHTML('beforebegin',xtQuoteCardHTML(p.quotedId));
  });
}
setInterval(()=>{if(XDB.live()&&window.xtQuoteCardHTML)links().then(show)},1200);
})();
