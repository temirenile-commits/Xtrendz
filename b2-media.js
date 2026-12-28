/* Media on Backblaze B2 + ImageKit for chat and story files.
   Reading works for everyone. Uploading is a trial: open the site once with ?b2=1 to turn it on for that phone (?b2=0 turns it off).
   If B2 fails, the upload goes to Supabase Storage as before. */
(()=>{
const flag=new URLSearchParams(location.search).get('b2');
if(flag==='1')localStorage.setItem('xt-b2','1');
if(flag==='0')localStorage.removeItem('xt-b2');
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
  if(localStorage.getItem('xt-b2')&&(feature==='message'||feature==='story')&&visibility==='private'
     &&/^(image|video|audio)\//.test(file.type)&&file.size<=25*1024*1024){
    try{
      const {path}=await call({'x-feature':feature,'Content-Type':file.type},file);
      const [row]=await XDB.rest('user_media','POST',{owner_id:AUTH.uid(),bucket_id:bucket,object_path:path,feature,related_id:relatedId||null,visibility,mime_type:file.type,byte_size:file.size},'return=representation');
      toast('Saved to B2');
      return row;
    }catch(e){console.warn('B2 upload failed, using Supabase',e);toast('B2 failed: '+e.message)}
  }
  return upload(...args);
};
})();
