/* Xtrendz hashtags: suggests existing #tags while you type a caption, and allows at most 6 on a video. */
(()=>{
const MAX=6,BOXES='#cpt,#epx2',cache=new Map();
const tagsIn=v=>new Set([...String(v).matchAll(/(?<![\p{L}\p{N}_&#])#([\p{L}\p{N}_]{1,50})/gu)].map(m=>m[1].toLowerCase()));
/* the #tag being typed just before the cursor */
const typing=t=>/(?<![\p{L}\p{N}_&#])#([\p{L}\p{N}_]{0,50})$/u.exec(t.value.slice(0,t.selectionStart));
const isVideo=()=>/Reel/.test(($('cpb')||{}).textContent||'')||[...(($('cpf')||{}).files||[])].some(f=>f.type.startsWith('video/'));

const css=document.createElement('style');
css.textContent=`.xtags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.xtags:empty{display:none}
.xtags button{border:1px solid var(--bd);background:var(--glass);color:var(--tx);border-radius:16px;padding:7px 12px;font:600 13px system-ui;cursor:pointer}
.xtags button small{color:var(--mut);margin-left:6px;font-weight:400}
.xtags span{font-size:12px;color:var(--mut)}.xtags span.over{color:#ff4d6d}`;
document.head.appendChild(css);

function panel(t){
  let p=t.parentNode.querySelector(':scope>.xtags');
  if(!p){p=document.createElement('div');p.className='xtags';t.after(p)}
  return p;
}
const note=(p,text,over)=>p.replaceChildren(Object.assign(document.createElement('span'),{className:over?'over':'',textContent:text}));

async function lookup(prefix){
  const hit=cache.get(prefix);
  if(hit&&Date.now()-hit.at<60000)return hit.rows;
  const rows=await XDB.rest('rpc/suggest_hashtags','POST',{prefix});
  cache.set(prefix,{rows,at:Date.now()});
  return rows;
}

let run=0;
async function update(t){
  const mine=++run,p=panel(t),m=typing(t),all=tagsIn(t.value),video=t.id==='cpt'&&isVideo();
  if(video&&all.size>MAX)return note(p,'A video can have at most '+MAX+' hashtags. Remove '+(all.size-MAX)+'.',1);
  if(!m)return p.replaceChildren();
  const word=m[1].toLowerCase();
  /* the other tags, without the one being typed */
  const others=tagsIn(t.value.slice(0,m.index)+' '+t.value.slice(t.selectionStart));
  if(video&&!word&&others.size>=MAX)return note(p,'This video already has '+MAX+' hashtags.',1);
  if(!XDB.live())return p.replaceChildren();
  let rows=[];
  try{rows=await lookup(word)}catch(e){console.warn(e)}
  if(mine!==run||!t.isConnected)return;
  const full=video&&others.size>=MAX;
  rows=rows.filter(r=>!others.has(r.tag)&&r.tag!==word&&!full).slice(0,MAX);
  p.replaceChildren(...rows.map(r=>{
    const b=document.createElement('button');b.type='button';b.textContent='#'+r.tag;
    b.appendChild(Object.assign(document.createElement('small'),{textContent:r.uses}));
    b.onpointerdown=e=>e.preventDefault(); /* keeps the keyboard open */
    b.onclick=()=>pick(t,r.tag);
    return b;
  }));
}
function pick(t,tag){
  const m=typing(t);if(!m)return;
  const after=t.value.slice(t.selectionStart).replace(/^[\p{L}\p{N}_]*[ \t]?/u,'');
  const before=t.value.slice(0,m.index)+'#'+tag+' ';
  t.value=before+after;t.focus();t.setSelectionRange(before.length,before.length);
  t.dispatchEvent(new Event('input',{bubbles:true}));
}

const on=e=>{if(e.target.matches&&e.target.matches(BOXES))update(e.target)};
document.addEventListener('input',on);
document.addEventListener('click',on);
document.addEventListener('keyup',e=>{if(/^(Arrow|Home|End)/.test(e.key))on(e)});
/* choosing or removing a video changes the Publish button's label, and with it whether the limit applies */
let was=false;
new MutationObserver(()=>{const t=$('cpt'),now=!!t&&isVideo();if(now!==was){was=now;if(t)update(t)}}).observe(document.body,{childList:true,subtree:true});

const publish=window.cpPub;
if(publish)window.cpPub=function(){
  const t=$('cpt');
  if(t&&isVideo()&&tagsIn(t.value).size>MAX){update(t);return toast('A video can have at most '+MAX+' hashtags')}
  return publish.apply(this,arguments);
};
})();
