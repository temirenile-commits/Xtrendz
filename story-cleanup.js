/* Xtrendz: expired stories are deleted by the database. This removes the files they leave behind, once per session. */
(()=>{
let swept='';
async function sweep(){
  if(!XDB.live())return;
  const uid=AUTH.uid();if(!uid||swept===uid)return;swept=uid;
  const before=new Date(Date.now()-25*3600000).toISOString();
  const [files,mine]=await Promise.all([
    XDB.rest('user_media?select=id,object_path&bucket_id=eq.story-media&feature=eq.story&owner_id=eq.'+uid+'&created_at=lt.'+before+'&limit=100'),
    XDB.rest('stories?select=media_id&owner_id=eq.'+uid+'&limit=1000')]);
  const used=new Set(mine.map(r=>r.media_id)),old=files.filter(f=>!used.has(f.id));
  if(!old.length)return;
  const res=await fetch(SB.url+'/storage/v1/object/story-media',{method:'DELETE',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({prefixes:old.map(f=>f.object_path)})});
  if(!res.ok)throw new Error('Could not remove old story files');
  const gone=new Set((await res.json()).map(o=>o.name)),ids=old.filter(f=>gone.has(f.object_path)).map(f=>f.id);
  if(ids.length)await XDB.rest('user_media?id=in.('+ids.join(',')+')','DELETE',null,'return=minimal');
}
const tick=()=>sweep().catch(e=>console.warn(e));
setTimeout(tick,4000);setInterval(tick,60000);
})();
