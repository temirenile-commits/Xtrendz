/* Media on Backblaze B2 + ImageKit for chat, story, post and reel files, for everyone.
   If B2 fails or the file is over 25 MB, the upload goes to Supabase Storage as before.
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
XDB.mediaUrl=async m=>{
  if(!m||!String(m.object_path).startsWith('b2/'))return sign(m);
  const old=links[m.object_path];
  if(old&&Date.now()-old.at<3000000)return old.url;
  const {url}=await call({'Content-Type':'application/json'},JSON.stringify({path:m.object_path}));
  links[m.object_path]={url,at:Date.now()};
  return url;
};

const upload=XDB.uploadFile.bind(XDB);
XDB.uploadFile=async(...args)=>{
  const [bucket,file,feature,relatedId,visibility]=args;
  if(!localStorage.getItem('xt-b2-off')&&['message','story','post'].includes(feature)&&visibility==='private'
     &&/^(image|video|audio)\//.test(file.type)&&file.size<=25*1024*1024){
    try{
      const {path}=await call({'x-feature':feature,'Content-Type':file.type},file);
      const [row]=await XDB.rest('user_media','POST',{owner_id:AUTH.uid(),bucket_id:bucket,object_path:path,feature,related_id:relatedId||null,visibility,mime_type:file.type,byte_size:file.size},'return=representation');
      return row;
    }catch(e){console.warn('B2 upload failed, using Supabase',e)}
  }
  return upload(...args);
};
})();
