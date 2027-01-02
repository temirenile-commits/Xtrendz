/* The admin API helper sends a Prefer header, which the ai-newsroom function's CORS rules do not allow,
   so the browser blocked every request. Edge Function calls are sent without it. */
(()=>{
const base=window.xtApi;
if(!base)return;
window.xtApi=async(path,method,body)=>{
  if(!String(path).startsWith('/functions/'))return base(path,method,body);
  const key='sb_publishable_AnPu_lAAuWlZOd2BbVWUzg_P5hSFWuk';
  const r=await fetch('https://ucsjrhltxcpqwcyoptfg.supabase.co'+path,{method:method||'GET',headers:{apikey:key,Authorization:'Bearer '+(sessionStorage.xtadm||key),'Content-Type':'application/json'},body:body&&JSON.stringify(body)});
  const j=await r.json().catch(()=>null);
  if(!r.ok)throw new Error(j&&(j.error||j.message)||'The newsroom returned error '+r.status);
  return j;
};
})();
