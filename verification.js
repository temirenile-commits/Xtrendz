/* Engagement timing and verification progress. The server decides what counts. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};

/* every 10s, report the post or Reel that is really on screen, only while the person is active */
let touched=Date.now();
['pointerdown','scroll','keydown','touchstart'].forEach(t=>addEventListener(t,()=>touched=Date.now(),{capture:true,passive:true}));
function current(){
  if(CUR==='ReelsFeed'){
    const card=document.querySelector('#rfx .rl.cur'),v=card&&card.querySelector('video');
    if(!card||(v&&v.paused))return null;
    const r=RLS[Number(card.dataset.i)];return r&&r.pid;
  }
  const idle=Date.now()-touched>60000;
  let best=null,most=0;
  document.querySelectorAll('#main [data-p]').forEach(n=>{
    const b=n.getBoundingClientRect(),seen=Math.min(b.bottom,innerHeight)-Math.max(b.top,0);
    const playing=n.tagName==='VIDEO'&&!n.paused;
    if(seen>most&&seen>b.height*.6&&(playing||!idle)){most=seen;best=n.dataset.p}
  });
  return best;
}
setInterval(()=>{
  if(document.hidden||!XDB.live())return;
  const id=current();
  if(/^[0-9a-f-]{36}$/i.test(id||''))rpc('engage_ping',{p_id:id}).catch(()=>{});
},10000);

async function open(){
  const over=el('div'),card=el('div','glass card');
  over.style.cssText='position:fixed;inset:0;z-index:9980;background:#000c;display:flex;align-items:center;justify-content:center;padding:16px';
  card.style.cssText='width:100%;max-width:440px;max-height:92vh;overflow:auto;background:#10131b;color:#fff';
  over.append(card);document.body.append(over);
  const names={creator:'Content creator',news:'News channel',group:'Verified group (members)',podcast:'Podcast',movies:'Movie publisher',music:'Musician'};
  const draw=async()=>{
    card.textContent='Loading...';
    const d=await rpc('verification_progress');card.textContent='';
    card.append(el('h3','','Verification'));
    d.rules.forEach(r=>{
      const mine=d[r.badge],target=r.threshold?r.threshold.toLocaleString():'not set';
      card.append(el('b','',names[r.badge]),el('p','',(mine!=null?'Your engagement: '+mine+' of '+target:'Target: '+target)+(r.auto?'':' \u00b7 checked by an admin')));
      if(d.super){
        const b=el('button','fol','Change');b.onclick=async()=>{
          const v=prompt('Target for '+names[r.badge],r.threshold||'');if(v===null)return;
          const n=v.trim()?Number(v):null;if(n!==null&&!(Number.isInteger(n)&&n>0))return toast('Enter a whole number');
          try{await rpc('verification_set',{p_badge:r.badge,p_threshold:n,p_auto:confirm('Verify automatically when the target is reached?')});await draw()}catch(e){toast(e.message)}
        };card.append(b);
      }
    });
    card.append(el('small','','Likes, comments and real viewing time count. Your own activity does not.'),el('br'));
    const close=el('button','fol','Close');close.onclick=()=>over.remove();card.append(close);
  };
  await draw().catch(e=>{toast(e.message||'Could not load');over.remove()});
}
const go=el('button','fol','Verification');
go.style.cssText='position:fixed;right:12px;bottom:calc(190px + env(safe-area-inset-bottom));z-index:690;padding:10px 14px;display:none';
go.onclick=open;document.body.append(go);
setInterval(()=>{go.style.display=XDB.live()&&/^(Settings|MyProfile)$/.test(String(CUR))?'block':'none'},800);
})();
