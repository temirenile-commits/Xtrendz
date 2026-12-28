/* The phone's Back button or swipe goes to the previous page inside the app
   (closing any pop-up or menu first) instead of leaving. Website and Android app.

   The browser history is kept as deep as the app is: one entry for each page to go
   back through and each thing that is open on top of it. */
(()=>{
const h=history,push=h.pushState.bind(h),replace=h.replaceState.bind(h);
/* Other scripts add and replace entries too. Keep our place number on them. */
const keep=s=>h.state&&'xt' in h.state?Object.assign({xt:h.state.xt},s):s;
h.pushState=(s,t,u)=>push(keep(s),t,u);
h.replaceState=(s,t,u)=>replace(keep(s),t,u);

const el=id=>document.getElementById(id);
const shown=e=>!!e&&getComputedStyle(e).display!=='none';
/* Parts of the page that were there from the start are handled by name, not as pop-ups. */
const fixed=new Set(document.body.children);
const skip=/^(splash|wp|auth|pwreset|xtcall|toast|fs|xd)$/;
const popups=()=>[...document.body.children].filter(e=>{
  if(fixed.has(e)||skip.test(e.id)||/^(SCRIPT|STYLE|INPUT|A)$/.test(e.tagName))return false;
  const s=getComputedStyle(e);
  if(s.position!=='fixed'||s.display==='none'||s.visibility==='hidden'||s.pointerEvents==='none')return false;
  const r=e.getBoundingClientRect();
  return r.width>=innerWidth*.9&&r.height>=innerHeight*.85||e.classList.contains('xe')||e.classList.contains('vo1v');
});
const closer=e=>[...e.querySelectorAll('button,[role=button]')].find(b=>
  b.matches("[data-mk=close],[aria-label=Close],[aria-label=Back]")||/^(✕|×|close|cancel|back|←.*)$/i.test(b.textContent.trim()));

/* What is open on top of the page, topmost first: how to close each one. */
function layers(){
  const list=[],add=(open,close)=>{if(open)list.push(close)};
  popups().reverse().forEach(e=>list.push(()=>(closer(e)||e).click()));
  add(el('cfm')&&shown(el('cfm')),()=>cfmX(0));
  add(document.querySelector('#fs .lvcd button'),()=>document.querySelector('#fs .lvcd button').click());
  add(el('cmp')&&el('cmp').classList.contains('on'),()=>closeC());
  add(el('sht')&&el('sht').classList.contains('on'),()=>hideSheet());
  add(el('side')&&el('side').classList.contains('open'),()=>tog(false));
  const box=el('xd'),ret=box&&box.nextElementSibling;
  /* A video opened from Discover is two steps: back to the grid, then out of it. */
  if(ret&&shown(ret)){list.push(()=>ret.click());list.push(()=>box.querySelector('[data-d=close]').click())}
  else add(box&&shown(box),()=>box.querySelector('[data-d=close]').click());
  return list;
}
const signedOut=()=>{const a=el('auth');return!!a&&shown(a)&&!!a.firstElementChild};
function pages(){
  if(signedOut()||!HIST.length)return 0;
  return HIST.length-1+(HIST[0][0]==='HomeFeed'?0:1);
}
const depth=()=>layers().length+pages();

/* Go back one step: the topmost open thing, or else the previous page. */
function step(){
  const top=layers()[0];
  if(top)return top();
  if(!pages())return;
  if(el('lvr'))return lvClose();
  back();
}

let at=(h.state&&h.state.xt)||0,moving=0;
function sync(){
  if(moving||(h.state&&(h.state.xtp||h.state.xd)))return;
  const d=depth();
  if(d>at)while(at<d)push({xt:++at},'');
  else if(d<at){moving=setTimeout(()=>{moving=0},800);const n=d-at;at=d;h.go(n)}
}
const soon=()=>[0,350,1500].forEach(t=>setTimeout(sync,t));

addEventListener('popstate',e=>{
  if(moving){clearTimeout(moving);moving=0;if(e.state&&'xt' in e.state)at=e.state.xt;return soon()}
  if(!e.state||!('xt' in e.state))return replace({xt:at},'');   /* a #link, not a Back */
  const n=e.state.xt,times=at-n;at=n;
  for(let i=0;i<times;i++){if(depth()<=n)break;step()}
  setTimeout(sync,350);
});
if(!h.state||!('xt' in h.state))replace(Object.assign({},h.state,{xt:at}),'');

/* History entries are added right after a tap: browsers ignore ones added on their own. */
addEventListener('click',soon,true);
addEventListener('keyup',soon,true);
new MutationObserver(()=>setTimeout(sync,0)).observe(document.body,{childList:true});
['side','sht','cmp','cfm'].forEach(id=>el(id)&&new MutationObserver(()=>setTimeout(sync,0)).observe(el(id),{attributes:true,attributeFilter:['class','style']}));
setInterval(sync,1000);

/* The installed Android app hands the Back button to us. */
const native=window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()&&Capacitor.Plugins&&Capacitor.Plugins.App;
if(native)native.addListener('backButton',()=>{
  if(depth()){step();setTimeout(sync,100)}else native.minimizeApp();
});
})();
