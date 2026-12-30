/* Verification: each engagement score shows where that work lives, as a progress bar. The creator page holds only the creator score.
   Also reports what is really on screen, because verification counts real viewing time. The server decides what counts. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(box,label,run,cls='fol')=>{const b=el('button',cls,label);b.type='button';b.style.margin='8px 6px 0 0';b.style.padding='10px 18px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b);return b};
const card=(box,title)=>{const c=el('div','glass card');if(title)c.append(el('b','',title));box.append(c);return c};
const field=(box,hint,type)=>{const i=el(type==='area'?'textarea':type==='select'?'select':'input');if(type&&type!=='area'&&type!=='select')i.type=type;if(hint){i.placeholder=hint;i.setAttribute('aria-label',hint)}i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:12px;margin:8px 0;border-radius:14px;font:inherit;color:inherit;background:#8882;border:1px solid #8884';box.append(i);return i};
const head=(box,text)=>{const d=el('div','mh2');d.append(el('b','',text));box.append(d)};
document.head.appendChild(Object.assign(el('style'),{textContent:`
.xvm-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.xvm-top strong{font-size:30px;font-weight:800;letter-spacing:-.5px}
.xvm-bar{height:14px;border-radius:99px;background:#8883;overflow:hidden;margin:12px 0 10px}
.xvm-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#3d9bfc,#8b5cf6,#e8b94f);transition:width .6s ease}
.xvm small{display:block;opacity:.75;line-height:1.5}.xtscore select option{color:#111}`}));

/* one professional score card: percentage, bar, then the real numbers */
function meter(box,p,badge,title){
  const r=p.rules.find(x=>x.badge===badge)||{},mine=Number(p[badge]||0),c=card(box);c.classList.add('xvm');
  const pct=r.threshold?Math.min(100,mine/r.threshold*100):0,shown=pct>0&&pct<10?pct.toFixed(1):Math.floor(pct);
  const top=el('div','xvm-top');top.append(el('b','',title),el('strong','',r.threshold?shown+'%':String(mine)));c.append(top);
  if(r.threshold){
    const bar=el('div','xvm-bar'),fill=el('i');fill.style.width=pct+'%';bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuenow',Math.floor(pct));bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.append(fill);c.append(bar);
    c.append(el('small','',mine.toLocaleString()+' of '+r.threshold.toLocaleString()+' engagement score'),el('small','',pct>=100?'Target reached. '+(r.auto?'Your badge is checked automatically.':'The Xtrendz team will review it.'):(r.threshold-mine).toLocaleString()+' more to reach 100%.'));
  }else c.append(el('small','','Engagement score so far. The Xtrendz team reviews this badge.'));
  if(p.super)button(c,'Change target',async()=>{
    const v=prompt('Target for '+title,r.threshold||'');if(v===null)return;
    const n=v.trim()?Number(v):null;if(n!==null&&!(Number.isInteger(n)&&n>0))return toast('Enter a whole number');
    await rpc('verification_set',{p_badge:badge,p_threshold:n,p_auto:confirm('Verify automatically when the target is reached?')});toast('Saved');openS(CUR,1);
  });
  return c;
}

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

/* the creator page: the creator's own score, plus the admin's controls */
async function page(box){
  const [p,s]=await Promise.all([rpc('verification_progress'),rpc('studio_overview')]);
  head(box,'Your creator score');
  meter(box,p,'creator','Content creator').append(el('small','','Likes, comments and real viewing time count. Your own activity does not.'));
  if(p.super){
    const mode=await rpc('admin_subscriber_mode',{p_mode:null});
    head(box,'Subscriber content (admin)');
    const c=card(box),pick=field(c,'','select');pick.setAttribute('aria-label','Who can sell subscriber content');
    [['off','Off'],['verified','On: all verified creators'],['premium','On: verified creators with a premium plan']].forEach(([v,t])=>pick.add(new Option(t,v)));pick.value=mode;pick.style.color='#111';pick.style.background='#fff';
    button(c,'Save',async()=>{await rpc('admin_subscriber_mode',{p_mode:pick.value});toast('Saved')},'btn');
  }
  if(s.super)review(box,s.pending,()=>openS(CUR,1));
}

/* musicians: score, application, studio and chart, all on the Music page */
async function music(box){
  const [p,s,chart]=await Promise.all([rpc('verification_progress'),rpc('studio_overview'),rpc('music_leaderboard',{p_days:14})]);
  const redraw=async()=>{box.textContent='';await music(box)};
  meter(box,p,'music','Musician score');
  const last=kind=>s.mine.find(m=>m.kind===kind);
  const kind=!s.approved?'studio':s.artist&&!s.artist.verified?'music':null;
  if(kind){
    const c=card(box,kind==='studio'?'Join Xtrend Studio':'Apply for musician verification'),m=last(kind);
    c.append(el('p','',kind==='studio'?'Publish your own songs on Xtrendz. Tell us about your music and we will review it.':'Get the Prism Gem badge on your name and songs.'));
    if(m)c.append(el('p','','Last application: '+m.status+(m.note?' \u00b7 '+m.note:'')));
    if(!m||m.status!=='pending'){
      const stage=field(c,'Stage name'),links=field(c,'Links to your music'),about=field(c,'About you, and proof that the songs are yours','area');about.rows=4;about.maxLength=2500;
      const rights=el('input'),label=el('label');rights.type='checkbox';label.append(rights,' I own or am licensed to use this music');c.append(label,el('br'));
      button(c,'Send application',async()=>{
        if(!stage.value.trim()||about.value.trim().length<10)throw new Error('Add your stage name and a few words about you');
        await rpc('application_send',{p_kind:kind,p_details:'Stage name: '+stage.value.trim()+'\nLinks: '+links.value.trim().slice(0,300)+'\n'+about.value.trim(),p_rights:rights.checked});
        toast('Application sent');await redraw();
      },'btn');
    }
  }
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
}

/* put each score on its own page */
const PLACES={XtNewsStudio:['news','News channel score'],XtPodLibrary:['podcast','Podcast score'],XtStudio:['podcast','Podcast score'],XtMyMovies:['movies','Movie publisher score'],MusicHome:['music']};
setInterval(()=>{
  const place=PLACES[CUR],main=$('main');
  if(!place||!main||!XDB.live()||main.querySelector('.xtscore'))return;
  const box=el('div','xtscore');main.append(box);
  if(place[0]==='music')button(box,'For musicians: score and Xtrend Studio',async()=>{box.textContent='';await music(box)},'btn');
  else rpc('verification_progress').then(p=>meter(box,p,place[0],place[1])).catch(e=>console.warn(e));
},700);
/* a group's progress shows on its own info screen */
(function groups(){
  if(!window.xtGroupSections||!window.xtGroupOpts)return setTimeout(groups,500);
  xtGroupSections.push(async(g,conv,sec)=>{
    const box=el('div','xtscore');sec.append(box);
    try{
      const id=(await xtGroupOpts(conv)).id;
      const [p,members]=await Promise.all([rpc('verification_progress'),XDB.rest('community_members?select=user_id&status=eq.active&community_id=eq.'+id)]);
      meter(box,{...p,group:members.length},'group','Group verification (members)');
    }catch(e){console.warn(e)}
  });
})();

/* used by the profile's creator page and by Review applications */
window.xtVerify={
  async page(box){const next=el('div');await page(next);box.append(...next.childNodes)},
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
