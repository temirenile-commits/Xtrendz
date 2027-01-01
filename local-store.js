/* Local-first, step 1: keep an encrypted on-device copy of direct chats and their files (web and Android).
   Nothing is removed from the server by this file. Group chats are not copied. */
(()=>{
let db=null,key=null,owner=null,busy=false;
const done=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const store=(name,mode)=>db.transaction(name,mode||'readonly').objectStore(name);
async function open(){
  const uid=AUTH.uid();if(!uid)throw new Error('Signed out');
  if(db&&owner===uid)return;
  const r=indexedDB.open('xtrend-local-'+uid,1);
  r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('msg',{keyPath:'id'}).createIndex('conv',['conv','at']);d.createObjectStore('files',{keyPath:'id'});d.createObjectStore('meta')};
  db=await done(r);owner=uid;
  key=await done(store('meta').get('key'));
  if(!key){key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await done(store('meta','readwrite').put(key,'key'))}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
}
const seal=async bytes=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes)}};
const unseal=r=>crypto.subtle.decrypt({name:'AES-GCM',iv:r.iv},key,r.data);
const json=async r=>JSON.parse(new TextDecoder().decode(await unseal(r)));
async function saveMessage(m){
  const old=await done(store('msg').get(m.id));
  if(old&&old.hidden)return;  /* deleted for me stays deleted */
  const box=await seal(new TextEncoder().encode(JSON.stringify(m)));
  await done(store('msg','readwrite').put({id:m.id,conv:m.conversation_id,at:m.created_at,...box}));
}
async function saveFiles(ids){
  if(!ids.length)return;
  const rows=await XDB.rest('message_attachments?select=*&message_id=in.('+ids.join(',')+')');
  for(const a of rows){
    const have=await done(store('files').get(a.id));if(have&&have.data)continue;
    const rec={id:a.id,message:a.message_id,path:a.storage_path,name:a.file_name,mime:a.mime_type};
    try{
      /* the Storage page can pause downloads; the record is kept so it is fetched later */
      if(window.xtAutoDownload&&!window.xtAutoDownload()){await done(store('files','readwrite').put(rec));continue}
      const url=await XDB.mediaUrl({bucket_id:'message-attachments',object_path:a.storage_path,visibility:'private'});
      const res=await fetch(url);if(!res.ok)throw new Error(res.status);
      Object.assign(rec,await seal(await res.arrayBuffer()));
    }catch(e){console.warn('[local] file will retry',e)}
    await done(store('files','readwrite').put(rec));
  }
}
async function retryFiles(){
  const all=await done(store('files').getAll()),ids=[...new Set(all.filter(f=>!f.data).map(f=>f.message))];
  await saveFiles(ids.slice(0,50));
}
async function sync(){
  if(busy||!XDB.live()||!navigator.onLine)return;busy=true;
  try{
    await open();
    const chats=await XDB.rest('conversations?select=id&conversation_type=eq.direct');
    for(const c of chats){
      let since=await done(store('meta').get('since:'+c.id))||'1970-01-01T00:00:00Z',newest=since;
      const t=new Date(Math.max(0,Date.parse(since)-5000)).toISOString();
      for(let offset=0;;offset+=200){
        const rows=await XDB.rest('messages?select=*&conversation_id=eq.'+c.id+'&or=(created_at.gt.'+t+',edited_at.gt.'+t+',deleted_at.gt.'+t+')&order=created_at.asc&limit=200&offset='+offset);
        for(const m of rows){
          if(m.deleted_at)m.body=null;
          await saveMessage(m);
          [m.created_at,m.edited_at,m.deleted_at].forEach(x=>{if(x&&Date.parse(x)>Date.parse(newest))newest=x});
        }
        await saveFiles(rows.filter(m=>!m.deleted_at).map(m=>m.id));
        if(rows.length<200)break;
      }
      await done(store('meta','readwrite').put(newest,'since:'+c.id));
    }
    await retryFiles();
  }catch(e){console.warn('[local] sync failed',e)}finally{busy=false}
}
window.XtLocal={
  sync,
  /* newest page first; pass the oldest created_at you have to page back */
  async messages(conv,before='\uffff',limit=50){
    await open();const found=[];
    await new Promise((ok,no)=>{const r=store('msg').index('conv').openCursor(IDBKeyRange.bound([conv,''],[conv,before],false,true),'prev');
      r.onsuccess=()=>{const c=r.result;if(!c||found.length>=limit)return ok();if(!c.value.hidden)found.push(c.value);c.continue()};r.onerror=()=>no(r.error)});
    return Promise.all(found.reverse().map(json));
  },
  async file(id){await open();const f=await done(store('files').get(id));return f&&f.data?new Blob([await unseal(f)],{type:f.mime}):null},
  async deleteForMe(id){
    await open();const old=await done(store('msg').get(id));if(!old)return;
    await done(store('msg','readwrite').put({id,conv:old.conv,at:old.at,hidden:true}));
    const files=await done(store('files').getAll());
    for(const f of files.filter(f=>f.message===id))await done(store('files','readwrite').delete(f.id));
  }
};
setTimeout(sync,3000);setInterval(()=>{if(!document.hidden)sync()},60000);addEventListener('online',sync);
})();
