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
html.xa-contrast :is(.btn,.fol,.sc.on){background:#ffe600!important;color:#000!important;border:1.5px solid #ffe600!important}
html.xa-contrast #main small{color:#fff!important;opacity:1!important}
html.xa-motion *,html.xa-motion *::before,html.xa-motion *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}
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
  ['bold','Bold text','Heavier letters that are easier to read'],
  ['contrast','High contrast','Solid black backgrounds, white text and strong borders'],
  ['motion','Reduce motion','Stops animations and moving transitions'],
  ['touch','Bigger buttons','Larger areas to tap'],
  ['underline','Underline links','Shows clearly what can be tapped']];
const SIZES=[['','Default'],['large','Large'],['xlarge','Extra large']];
function apply(){
  const h=document.documentElement;
  OPTIONS.forEach(([k])=>h.classList.toggle('xa-'+k,!!set[k]));
  SIZES.forEach(([k])=>k&&h.classList.toggle('xa-'+k,set.size===k));
}
const save=()=>{apply();try{localStorage.setItem(KEY,JSON.stringify(set))}catch(e){}};
apply();

function screen(){
  setTimeout(draw);
  return "<div id='xtaccess'></div>";
}
function draw(){
  const box=document.getElementById('xtaccess');if(!box)return;
  const readOk='speechSynthesis' in window;
  box.innerHTML="<div class='glass card'><b>Text size</b><div class='xa-sizes'>"+SIZES.map(([k,l])=>"<button type='button' data-size='"+k+"' aria-pressed='"+((set.size||'')===k)+"'>"+l+"</button>").join('')+"</div></div><div class='glass card'>"+
    OPTIONS.map(([k,l,note])=>"<button type='button' class='xa-row' role='switch' data-a11y='"+k+"' aria-checked='"+!!set[k]+"'><span><b>"+l+"</b><small>"+note+"</small></span><span class='xa-sw'></span></button>").join('')+"</div>"+
    (readOk?"<div class='glass card'><b>Read aloud</b><small style='display:block;margin:4px 0 10px'>Hear what is on this screen or the one you were on.</small><button type='button' class='fol' data-read='screen' style='padding:12px 18px;margin-right:8px'>Read this screen</button><button type='button' class='fol' data-read='stop' style='padding:12px 18px'>Stop</button></div>":'')+
    "<button type='button' class='fol' data-a11y-reset style='width:100%;padding:13px'>Reset to default</button>";
}
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('#xtaccess button');if(!t)return;
  e.stopPropagation();
  if(t.dataset.read){
    speechSynthesis.cancel();
    if(t.dataset.read==='screen')speechSynthesis.speak(new SpeechSynthesisUtterance(document.getElementById('xtaccess').innerText.replace(/Read this screen|Stop/g,'')));
    return;
  }
  if(t.dataset.a11y){set[t.dataset.a11y]=!set[t.dataset.a11y];t.setAttribute('aria-checked',!!set[t.dataset.a11y])}
  else if('size' in t.dataset){set.size=t.dataset.size;t.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===t))}
  else{set={};save();draw();return}
  save();
},true);

/* wire the existing Accessibility page; add a settings row only if there is none */
if(typeof S!=='undefined'){
  const found=Object.keys(S).filter(k=>/^accessib/i.test(k));
  found.forEach(k=>S[k]=screen);
  if(!found.length){
    S.Accessibility=screen;
    const home=typeof SEC!=='undefined'&&SEC.find(x=>/setting/i.test(x.id));
    if(home)home.t.push(['Accessibility','Accessibility']);
  }
}
})();
