/* Android only: over-the-air updates. A downloaded update is applied at the next app start,
   never while someone is uploading, live or on a call. */
(async()=>{
  const U=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.CapacitorUpdater;
  if(!U)return;
  const build=window.XT_BUILD,log=(...a)=>console.log('[ota]',...a);
  try{
    const pending=JSON.parse(localStorage.getItem('xt_ota_pending')||'null');
    if(pending){
      localStorage.removeItem('xt_ota_pending');
      if(pending.build>build){localStorage.setItem('xt_ota_tried',pending.build);await U.set({id:pending.id});return}
    }
  }catch(e){log('apply failed',e)}
  /* confirm this version works; without this the plugin rolls back to the previous one */
  const ready=()=>{if(typeof XDB!=='undefined'&&document.getElementById('main'))U.notifyAppReady().then(()=>log('ready',build));else log('app did not start')};
  if(document.readyState==='complete')ready();else addEventListener('load',ready);
  let busy=false;
  async function check(){
    if(busy||!navigator.onLine||localStorage.getItem('xt_ota_pending'))return;
    busy=true;
    try{
      const r=await fetch(window.XT_OTA+'/'+window.XT_CHANNEL+'/manifest.json?t='+Date.now(),{cache:'no-store'});
      if(!r.ok)return;
      const m=await r.json(),now=await U.current();
      if(m.native!==now.native)return log('this update needs a new APK',m.native);
      if(m.build<=build||String(m.build)===localStorage.getItem('xt_ota_tried'))return;
      const b=await U.download({url:m.url,version:'1.0.'+m.build,checksum:m.sha256});
      localStorage.setItem('xt_ota_pending',JSON.stringify({id:b.id,build:m.build}));
      log('downloaded',m.build);
    }catch(e){log('check failed',e)}
    finally{busy=false}
  }
  check();
  addEventListener('online',check);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
})();
