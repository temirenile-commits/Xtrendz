/* Verification: the profile's creator page. Progress, applications, review, Xtrend Studio and the music chart.
   Also reports what is really on screen, because verification counts real viewing time. The server decides what counts. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const button=(box,label,run,cls='fol')=>{const b=el('button',cls,label);b.type='button';b.style.margin='6px 6px 0 0';b.style.padding='10px 18px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b);return b};
const card=(box,title)=>{const c=el('div','glass card');if(title)c.append(el('b','',title));box.append(c);return c};
const field=(box,hint,type)=>{const i=el(type==='area'?'textarea':type==='select'?'select':'input');if(type&&type!=='area'&&type!=='select')i.type=type;if(hint){i.placeholder=hint;i.setAttribute('aria-label',hint)}i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border-radius:12px';box.append(i);return i};
const head=(box,text)=>{const d=el('div','mh2');d.append(el('b','',text));box.append(d)};
const failed=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '))};

let touched=Date.now();
['pointerdown','scroll','keydown','touchstart'].forEach(t=>addEventListener(t,()=>touched=Date.now(),{capture:true,passive:true}));
function current(){
  if(CUR==='ReelsFeed'){
    const c=document.querySelector('#rfx .rl.cur'),v=c&&c.querySelector('video');
    if(!c||(v&&v.paused))return null;
    const r=RLS[Number(c.dataset.i)];return r&&r.pid;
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

const KINDS={creator:'Verified creator',news:'Verified news channel',podcast:'Verified podcast',movies:'Verified movie publisher',music:'Verified musician',studio:'Join Xtrend Studio (musicians)'};
const NAMES={creator:'Content creator',news:'News channel',group:'Verified group (members)',podcast:'Podcast',movies:'Movie publisher',music:'Musician'};
const media=async(headers,body)=>{
  const r=await fetch(SB.url+'/functions/v1/media',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),...headers},body});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not reach the file store');return d;
};
const duration=file=>new Promise((ok,no)=>{const a=new Audio(),u=URL.createObjectURL(file);a.onloadedmetadata=()=>{URL.revokeObjectURL(u);ok(Math.round(a.duration*1000))};a.onerror=()=>no(new Error('Could not read this audio'));a.src=u});

function review(box,pending,redraw){
  head(box,'Applications to review');
  if(!pending.length)card(box).append(el('p','','None waiting.'));
  pending.forEach(a=>{
    const c=card(box,'@'+a.name+' \u00b7 '+KINDS[a.kind]);const t=el('p','',a.details);t.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';c.append(t,el('small','','Current engagement: '+a.score),el('br'));
    const run=ok=>async()=>{const note=prompt(ok?'Note (optional)':'Why are you rejecting it?','');if(note===null)return;await rpc('application_review',{p_id:a.id,p_approve:ok,p_note:note});await redraw()};
    button(c,'Approve',run(true));button(c,'Reject',run(false));
  });
}
async function page(box,redraw){
  const [p,s,chart]=await Promise.all([rpc('verification_progress'),rpc('studio_overview'),rpc('music_leaderboard',{p_days:14})]);
  head(box,'Your progress');
  const prog=card(box);
  p.rules.forEach(r=>{
    const mine=p[r.badge],target=r.threshold?r.threshold.toLocaleString():'not set';
    const row=el('div','sum');row.append(el('span','',NAMES[r.badge]),el('b','',(mine!=null?mine+' of '+target:'Target: '+target)+(r.auto?'':' \u00b7 admin check')));prog.append(row);
    if(p.super)button(prog,'Change '+NAMES[r.badge],async()=>{
      const v=prompt('Target for '+NAMES[r.badge],r.threshold||'');if(v===null)return;
      const n=v.trim()?Number(v):null;if(n!==null&&!(Number.isInteger(n)&&n>0))return toast('Enter a whole number');
      await rpc('verification_set',{p_badge:r.badge,p_threshold:n,p_auto:confirm('Verify automatically when the target is reached?')});await redraw();
    });
  });
  prog.append(el('small','','Likes, comments and real viewing time count. Your own activity does not.'));
  head(box,'Apply');
  const form=card(box);
  s.mine.forEach(m=>form.append(el('p','',KINDS[m.kind]+': '+m.status+(m.note?' \u00b7 '+m.note:''))));
  const kind=field(form,'','select');kind.setAttribute('aria-label','What to apply for');Object.entries(KINDS).forEach(([v,t])=>kind.add(new Option(t,v)));
  const details=field(form,'Who you are, links to your work and proof that it is yours','area');details.rows=4;details.maxLength=3000;
  const rights=el('input');rights.type='checkbox';const label=el('label');label.append(rights,' I own or am licensed to use my content');form.append(label,el('br'));
  button(form,'Send application',async()=>{await rpc('application_send',{p_kind:kind.value,p_details:details.value,p_rights:rights.checked});toast('Application sent');await redraw()},'btn');
  if(s.approved&&s.artist){
    head(box,'Your studio: '+s.artist.name+(s.artist.verified?' (verified)':''));
    const up=card(box),title=field(up,'Song title'),file=field(up,'','file');file.accept='audio/*';
    button(up,'Upload song',async()=>{
      const f=file.files[0];if(!f||!title.value.trim())throw new Error('Add a title and an audio file');
      if(!/^audio\//.test(f.type)||f.size>25*1024*1024)throw new Error('Choose an audio file under 25 MB');
      const ms=await duration(f),path=(await media({'x-feature':'post','Content-Type':f.type},f)).path;
      await XDB.rest('music_tracks','POST',{artist_id:s.artist.id,title:title.value.trim(),duration_ms:ms,audio_path:path,status:'published'},'return=minimal');
      toast('Song published');await redraw();
    },'btn');
    s.tracks.forEach(t=>{
      const c=card(box);c.append(el('p','',t.title+' \u00b7 '+t.streams+' streams'));
      if(String(t.path).startsWith('b2/'))button(c,'Play',async()=>{const a=el('audio');a.controls=true;a.autoplay=true;a.src=(await media({'Content-Type':'application/json'},JSON.stringify({path:t.path}))).url;a.style.width='100%';c.append(a)});
    });
  }
  head(box,'Top artists, last 14 days');
  const top=card(box);
  if(!chart.length)top.append(el('p','','No streams counted yet.'));
  chart.forEach((c,i)=>top.append(el('p','',(i+1)+'. '+c.artist+' \u00b7 '+c.streams+' streams, '+c.listeners+' listeners')));
  if(s.super)review(box,s.pending,redraw);
}
/* used by the profile's creator page and by Review applications */
window.xtVerify={
  async page(box){const redraw=async()=>{const next=el('div');await page(next,redraw);box.textContent='';box.append(...next.childNodes)};const next=el('div');await page(next,redraw);box.append(...next.childNodes)},
  async review(box){const s=await rpc('studio_overview');if(!s.super)return;const part=el('div');box.append(part);
    const redraw=async()=>{const n=await rpc('studio_overview');part.textContent='';review(part,n.pending,redraw)};review(part,s.pending,redraw)}
};
/* Account settings: the "Account verification" row opens the verification page */
document.addEventListener('click',e=>{
  if(CUR!=='AccountSettings')return;
  const t=e.target.closest&&e.target.closest('button,.sc,.set,.row,span');if(!t)return;
  const row=t.closest('.set,.row')||t.parentElement;
  if(!row||!/Account verification/.test(row.textContent)||row.textContent.length>80)return;
  e.stopPropagation();e.preventDefault();openS('MyActivity',0,'creator');
},true);
})();
