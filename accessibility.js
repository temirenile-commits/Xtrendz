/* Accessibility (general settings): every switch here changes the whole app and is remembered on this device. */
(()=>{
const KEY='xt-a11y';
let set={};
try{set=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
if(!('motion' in set)&&matchMedia('(prefers-reduced-motion: reduce)').matches)set.motion=true;

const css=document.createElement('style');
css.textContent=`
html.xa-large #main{zoom:1.15}
html.xa-xlarge #main{zoom:1.3}
html.xa-bold body,html.xa-bold body *{font-weight:600!important}
html.xa-bold body :is(b,strong,h1,h2,h3){font-weight:800!important}
html.xa-contrast{--mut:currentColor}
html.xa-contrast body{background:#000!important;color:#fff!important}
html.xa-contrast :is(.glass,.card,.row,.set,.sc,input,textarea,select){background:#000!important;color:#fff!important;border:1.5px solid #fff!important;backdrop-filter:none!important;text-shadow:none!important}
html.xa-contrast :is(.btn,.fol){background:#ffe600!important;color:#000!important;border:1.5px solid #ffe600!important}
html.xa-contrast #main small{color:#fff!important;opacity:1!important}
/* near-instant rather than removed, so code waiting for an animation to end still hears it */
html.xa-motion *,html.xa-motion *::before,html.xa-motion *::after{animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.01ms!important;transition-delay:0s!important;scroll-behavior:auto!important}
html.xa-touch #main :is(button,.sc,.btn,.fol,.set,.row,input,select){min-height:52px}
html.xa-underline #main :is(a,.sc,[role=button]){text-decoration:underline!important;text-underline-offset:3px}
:where(button,a,input,select,textarea,[tabindex]):focus-visible{outline:3px solid #4da3ff;outline-offset:2px}
.xa-row{display:flex;gap:14px;align-items:center;justify-content:space-between;width:100%;box-sizing:border-box;text-align:left;font:inherit;color:inherit;background:none;border:0;padding:12px 0;cursor:pointer}
.xa-row small{display:block;opacity:.75}
.xa-sw{flex:none;width:52px;height:30px;border-radius:99px;background:#8886;position:relative}
.xa-sw::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0006}
[aria-checked=true]>.xa-sw{background:#1ed760}[aria-checked=true]>.xa-sw::after{left:25px}
.xa-sizes{display:flex;gap:8px;margin-top:8px}.xa-sizes button{flex:1;font:inherit;color:inherit;padding:12px;border-radius:14px;border:1.5px solid #8886;background:none;cursor:pointer}
.xa-sizes button[aria-pressed=true]{border-color:#1ed760;background:#1ed76033;font-weight:800}`;
document.head.appendChild(css);

const OPTIONS=[
  ['reader','Screen reader support','Labels tappable items so a screen reader can announce them'],
  ['motion','Reduced motion','Stops animations and moving transitions'],
  ['contrast','High contrast','Black backgrounds, white text and strong borders'],
  ['captions','Captions','Turns captions on for videos that have them'],
  ['bold','Bold text','Heavier letters that are easier to read'],
  ['touch','Bigger buttons','Larger areas to tap'],
  ['underline','Underline links','Shows clearly what can be tapped']];
const SIZES=[['','Default'],['large','Large'],['xlarge','Extra large']];
/* reduced motion waits until the start screen is done */
let started=false;
function apply(){
  const h=document.documentElement;
  OPTIONS.forEach(([k])=>h.classList.toggle('xa-'+k,!!set[k]&&(k!=='motion'||started)));
  SIZES.forEach(([k])=>k&&h.classList.toggle('xa-'+k,set.size===k));
}
const save=()=>{started=true;apply();try{localStorage.setItem(KEY,JSON.stringify(set))}catch(e){}};
const start=()=>setTimeout(()=>{started=true;apply()},5000);
if(document.readyState==='complete')start();else addEventListener('load',start);
apply();

function draw(){
  const box=document.getElementById('xtaccess');if(!box)return;
  box.innerHTML="<div class='glass card'><b>Text size</b><div class='xa-sizes'>"+SIZES.map(([k,l])=>"<button type='button' data-size='"+k+"' aria-pressed='"+((set.size||'')===k)+"'>"+l+"</button>").join('')+"</div></div><div class='glass card'>"+
    OPTIONS.map(([k,l,note])=>"<button type='button' class='xa-row' role='switch' data-a11y='"+k+"' aria-checked='"+!!set[k]+"'><span><b>"+l+"</b><small>"+note+"</small></span><span class='xa-sw'></span></button>").join('')+"</div>"+
    "<button type='button' class='fol' data-a11y-reset style='width:100%;padding:13px'>Reset to default</button>";
}
/* take over the Accessibility page that is on screen, whichever part of the app drew it */
function textEl(root,text){
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let n=walk.nextNode();n;n=walk.nextNode())if(n.nodeValue.trim()===text)return n.parentElement;
  return null;
}
function attach(){
  const main=document.getElementById('main');
  if(!main||document.getElementById('xtaccess'))return;
  const first=textEl(main,'Screen reader support'),last=textEl(main,'Captions');
  if(!first||!last)return;
  let list=first.parentElement;
  while(list&&!list.contains(last))list=list.parentElement;
  if(!list)return;
  const kids=[...list.children],from=kids.findIndex(k=>k.contains(first)),to=kids.findIndex(k=>k.contains(last));
  if(from<0||to<from)return;
  const box=document.createElement('div');box.id='xtaccess';
  list.insertBefore(box,kids[from]);
  kids.slice(from,to+1).forEach(k=>k.style.display='none');
  draw();
}
/* the two options that need to touch page content */
function content(){
  if(set.captions)document.querySelectorAll('video').forEach(v=>[...v.textTracks].forEach(t=>{if(t.kind==='captions'||t.kind==='subtitles')t.mode='showing'}));
  if(set.reader)document.querySelectorAll('[onclick]:not(button,a,input,select,textarea,[role])').forEach(e=>{
    e.setAttribute('role','button');e.tabIndex=0;
    if(!e.textContent.trim()&&!e.hasAttribute('aria-label'))e.setAttribute('aria-label',e.title||'Button');
  });
}
document.addEventListener('keydown',e=>{
  if(set.reader&&(e.key==='Enter'||e.key===' ')&&e.target.matches('[onclick][role=button]:not(button)')){e.preventDefault();e.target.click()}
});
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('#xtaccess button');if(!t)return;
  e.stopPropagation();
  if(t.dataset.a11y){set[t.dataset.a11y]=!set[t.dataset.a11y];t.setAttribute('aria-checked',!!set[t.dataset.a11y])}
  else if('size' in t.dataset){set.size=t.dataset.size;t.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===t))}
  else{set={};save();draw();return}
  save();content();
},true);
setInterval(()=>{attach();content()},300);
})();
