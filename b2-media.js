/* Media on Backblaze B2 + ImageKit for chat, post and reel files. Stories stay in Supabase Storage.
   Chat pictures and videos are shown from an in-app copy (blob:), never from a link that can be passed on.
   If B2 fails or the file is over 25 MB, the upload goes to Supabase Storage.
   ?b2=0 turns B2 uploads off on one phone (?b2=1 turns them back on). */
(()=>{
const flag=new URLSearchParams(location.search).get('b2');
if(flag==='0')localStorage.setItem('xt-b2-off','1');
if(flag==='1')localStorage.removeItem('xt-b2-off');
const headers=extra=>Object.assign({apikey:SB.anonKey,Authorization:'Bearer '+apiTok()},extra);
async function call(extra,body){
  const r=await fetch(SB.url+'/functions/v1/media',{method:'POST',headers:headers(extra),body});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||'Media service is not available');
  return d;
}

const links={},sign=XDB.mediaUrl.bind(XDB);
const b2=path=>String(path).startsWith('b2/');
const MARK='data:,#xtm=',SEEN=/\.(png|jpe?g|gif|webp|mp4|mov)$/i;
XDB.mediaUrl=async m=>{
  if(!m)return sign(m);
  /* a chat picture gets a placeholder; the file is fetched only when it is on screen */
  if(m.bucket_id==='message-attachments'&&SEEN.test(m.object_path))return MARK+encodeURIComponent(m.object_path);
  if(!b2(m.object_path))return sign(m);
  const old=links[m.object_path],chat=m.bucket_id==='message-attachments';
  if(!chat&&old&&Date.now()-old.at<3000000)return old.url;
  const {url}=await call({'Content-Type':'application/json'},JSON.stringify({path:m.object_path}));
  links[m.object_path]={url,at:Date.now()};
  return url;
};

const copies=new Map();
function copy(path){
  if(!copies.has(path)){
    const p=(async()=>{
      const url=b2(path)?(await call({'Content-Type':'application/json'},JSON.stringify({path}))).url
        :await sign({bucket_id:'message-attachments',object_path:path,visibility:'private'});
      const r=await fetch(url);if(!r.ok)throw new Error('Could not load this file');
      return URL.createObjectURL(await r.blob());
    })();
    p.catch(()=>copies.delete(path));
    copies.set(path,p);
  }
  return copies.get(path);
}
function fill(){
  document.querySelectorAll('[src^="data:,#xtm="],[href^="data:,#xtm="]').forEach(e=>{
    const at=e.hasAttribute('src')?'src':'href',path=decodeURIComponent(e.getAttribute(at).slice(MARK.length));
    e.setAttribute(at,'');
    copy(path).then(u=>e.setAttribute(at,u)).catch(x=>{console.warn(x);if(e.tagName==='IMG')e.alt='Could not load. Reopen the chat to retry'});
  });
}
new MutationObserver(fill).observe(document.body,{childList:true,subtree:true});

/* full screen viewer inside the app, so no address is ever opened */
function view(src){
  const over=document.createElement('div'),img=document.createElement('img');
  over.style.cssText='position:fixed;inset:0;z-index:9999;background:#000;display:flex;align-items:center;justify-content:center';
  img.src=src;img.alt='Photo';img.draggable=false;img.style.cssText='max-width:100%;max-height:100%;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none';
  over.oncontextmenu=e=>e.preventDefault();over.onclick=e=>{e.stopPropagation();over.remove()};
  over.append(img);document.body.append(over);
}
window.addEventListener('click',e=>{
  if(!e.target.closest)return;
  const a=e.target.closest('#tlx .bub a');
  const img=a?a.querySelector('img'):e.target.closest('.gpg img');
  if(!img)return;
  e.preventDefault();e.stopPropagation();
  if(img.getAttribute('src'))view(img.src);
},true);
/* no long-press menu with "open" or "copy address" on chat media */
const GUARD='#tlx .bub img,#tlx .bub video,#tlx .bub a,.gpg>*';
document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest(GUARD))e.preventDefault()},true);
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:'#tlx .bub img,#tlx .bub a,.gpg>*{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}'}));

const upload=XDB.uploadFile.bind(XDB);
XDB.uploadFile=async(...args)=>{
  const [bucket,file,feature,relatedId,visibility]=args;
  if(!localStorage.getItem('xt-b2-off')&&['message','post'].includes(feature)&&visibility==='private'
     &&/^(image|video|audio)\//.test(file.type)&&file.size<=25*1024*1024){
    for(let tries=0;tries<2;tries++){
      try{
        const {path}=await call({'x-feature':feature,'Content-Type':file.type},file);
        const [row]=await XDB.rest('user_media','POST',{owner_id:AUTH.uid(),bucket_id:bucket,object_path:path,feature,related_id:relatedId||null,visibility,mime_type:file.type,byte_size:file.size},'return=representation');
        return row;
      }catch(e){console.warn('B2 upload failed',e)}
    }
  }
  return upload(...args);
};
/* chats already on screen were loaded before this file: load them again */
if(XDB.live())XDB.loadConversations().then(()=>{if(CUR==='PrivateChat')tl()}).catch(()=>{});
})();
