/* Xtrendz: grouped alerts and labelled call buttons. Load after the other scripts. */
(()=>{
/* calls belong under Calls; remember whether each one was voice or video */
const video={},load=XDB.loadNotifications.bind(XDB);
XDB.loadNotifications=async()=>{
  const rows=await load();
  NT.forEach(n=>{if(n.type==='call')n.c='Calls'});
  try{
    const ids=[...new Set(NT.filter(n=>/call/.test(n.type||'')&&n.ent&&!(n.ent in video)).map(n=>n.ent))];
    if(ids.length)(await XDB.rest('rtc_sessions?select=id,session_type&id=in.('+ids.join(',')+')')).forEach(s=>video[s.id]=s.session_type==='video_1to1');
  }catch(e){}
  return rows;
};
const key=n=>n.type==='follow'?'follow':/^(like|comment|mention)$/.test(n.type||'')?n.type+n.ent:/^(message|call|missed_call)$/.test(n.type||'')?n.type+n.t:'';
const tag=text=>{const s=document.createElement('small');s.textContent=text;s.style.cssText='margin-left:6px;opacity:.7;white-space:nowrap';return s};
const paint=window.ntR;
window.ntR=()=>{
  paint();const e=$('ntx');if(!e||!XDB.live())return;
  const shown=NT.filter(x=>NF==='All'||x.c===NF),first={};
  e.querySelectorAll(':scope>.row').forEach((row,i)=>{
    const n=shown[i];if(!n)return;
    const box=row.querySelector('.m')||row;
    if(/call/.test(n.type||'')&&n.ent in video)box.appendChild(tag(video[n.ent]?'Video':'Voice'));
    const k=key(n);if(!k)return;
    const g=first[k];
    if(!g){first[k]={row,box,all:[n]};return}
    g.all.push(n);row.style.display='none';
    if(!g.badge){
      g.badge=tag('');g.box.appendChild(g.badge);
      const go=g.row.onclick;
      g.row.onclick=ev=>{g.all.slice(1).forEach(x=>{x.r=true;XDB.markNotification(x.dbid).catch(()=>{})});if(go)go.call(g.row,ev)};
    }
    g.badge.textContent='+'+(g.all.length-1)+' more';
  });
};

/* a word under each call button, so accept and decline are unmistakable */
const names=[[/accept/i,'Accept'],[/startRtcCall/,'Call again'],[/endCall|decline/i,'Decline']];
setInterval(()=>{
  document.querySelectorAll('.vw .cb[onclick]').forEach(b=>{
    const hit=names.find(x=>x[0].test(b.getAttribute('onclick')));if(!hit)return;
    let label=hit[1];if(label==='Decline'&&CUR!=='IncomingCall')label='End';
    if(b.getAttribute('aria-label')===label)return;
    b.setAttribute('aria-label',label);b.title=label;b.style.position='relative';
    let s=b.querySelector('.xtl');
    if(!s){s=document.createElement('span');s.className='xtl';s.style.cssText='position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:4px;font-size:11px;white-space:nowrap;color:inherit;pointer-events:none';b.appendChild(s)}
    s.textContent=label;
  });
},500);
})();
