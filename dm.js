/* Xtrendz immersive chats: the app header gives up its space while a conversation is open. */
(()=>{
const css=document.createElement('style');
css.textContent=`
body.xt-dm #app>header{display:none!important}
body.xt-dm #main{display:flex;flex-direction:column;min-height:0}
body.xt-dm .chd{flex:none;padding-top:max(8px,env(safe-area-inset-top,0px))}
.xe [hidden]{display:none!important}
/* reel buttons: plain icons, close together */
#rfx .rl .rside{gap:2px}
#rfx .rl .rside .ra{gap:0;margin:0;padding:0}
#rfx .rl .rside .ra>div{width:36px;height:29px;background:none;border:0;border-radius:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;filter:drop-shadow(0 1px 3px rgba(0,0,0,.7))}
#rfx .rl .rside .ra svg{width:25px;height:25px}
#rfx .rl .rside .ra small{font-size:10px;line-height:11px;margin:0}
#rfx .rl .rside .xr-disc{width:32px;height:32px;margin-top:4px}
#rfx .rv{touch-action:manipulation}
/* the composer floats over the chat: no strip, border or board behind it */
*:has(>iframe[title="Message composer"]){position:relative}
iframe[title="Message composer"]{position:absolute!important;left:0;right:0;bottom:var(--xt-b,0px);width:100%;z-index:5;border:0!important;background:transparent!important;height:var(--xt-h,76px)!important}
iframe[title="Message composer"].xt-studio{position:fixed!important;inset:0;z-index:99999;height:100%!important;background:#141a1f!important}`;
document.head.appendChild(css);

/* measure what the composer is showing: the bar alone, a short menu, or a full picker like the original page */
function fitComposer(){
  const frame=document.querySelector('iframe[title="Message composer"]'),doc=frame&&frame.contentDocument;
  const bar=doc&&doc.getElementById('bar'),panel=doc&&doc.getElementById('panel'),log=$('tlx');
  if(!bar||!panel){if(log&&!frame)log.style.removeProperty('padding-bottom');return}
  if(!doc.getElementById('xt-fit')){
    const style=doc.createElement('style');style.id='xt-fit';
    style.textContent='#app .panel{max-height:calc(100% - 84px)!important}#app #panel:has(.grid),#app #panel:has(section){height:calc(100% - 84px)!important}';
    doc.head.appendChild(style);
  }
  const studio=!!doc.getElementById('studio'),screen=window.visualViewport?visualViewport.height:innerHeight;
  const full=!panel.hidden&&!!panel.querySelector('.grid,section,.chips');
  const height=Math.max(60,panel.hidden?bar.offsetHeight:full?Math.round(screen*.66):Math.min(Math.round(screen*.66),bar.offsetHeight+panel.scrollHeight));
  frame.classList.toggle('xt-studio',studio);
  /* keep any buttons the app shows under the composer uncovered */
  let below=0;
  for(let n=frame.nextElementSibling;n;n=n.nextElementSibling)if(getComputedStyle(n).position!=='absolute'&&getComputedStyle(n).position!=='fixed')below+=n.offsetHeight;
  frame.style.setProperty('--xt-b',below+'px');
  frame.style.setProperty('--xt-h',height+'px');
  /* the newest messages rest above the composer, older ones scroll behind it */
  if(!log)return;
  const space=height+8+'px';
  if(log.style.paddingBottom===space)return;
  log.style.setProperty('padding-bottom',space,'important');
  settle();
}
setInterval(fitComposer,150);

/* the chat stays on the newest message unless you scroll up yourself; redraws never jump to the start */
let stick=true,place=0,touched=0,chat='';
function settle(){
  const log=$('tlx');if(!log)return;
  if(chat!==CN){chat=CN;stick=true}
  if(Date.now()-touched<300)return;
  const target=stick?log.scrollHeight-log.clientHeight:place;
  if(Math.abs(log.scrollTop-target)>2)log.scrollTop=target;
}
['touchstart','touchmove','wheel','pointerdown'].forEach(type=>document.addEventListener(type,e=>{if(e.target.closest&&e.target.closest('#tlx'))touched=Date.now()},{capture:true,passive:true}));
document.addEventListener('scroll',e=>{
  const log=e.target;
  if(log.id!=='tlx'||Date.now()-touched>1200)return;
  touched=Date.now();place=log.scrollTop;stick=log.scrollHeight-log.scrollTop-log.clientHeight<80;
},true);
new MutationObserver(settle).observe(document.getElementById('main'),{childList:true,subtree:true});
/* pictures and videos get their size late */
['load','loadedmetadata'].forEach(type=>document.addEventListener(type,e=>{if(e.target.closest&&e.target.closest('#tlx'))settle()},true));
setInterval(settle,500);
const send=window.cSend;
window.cSend=(...a)=>{stick=true;touched=0;return send(...a)};
/* after a file is sent the app opened an old placeholder screen: stay in the chat */
const oldThread=window.thread;
window.thread=(...a)=>{
  if(CUR!=='PrivateChat'&&CUR!=='GroupChat')return oldThread(...a);
  stick=true;touched=0;tl();
};

function sync(){
  const on=(CUR==='PrivateChat'||CUR==='GroupChat')&&!!document.querySelector('#main .chd');
  if(document.body.classList.contains('xt-dm')===on)return;
  document.body.classList.toggle('xt-dm',on);
  if(!on){stick=true;chat=''}
  /* the chat height depends on where it starts, so measure it again */
  window.visualViewport&&visualViewport.dispatchEvent(new Event('resize'));
}
new MutationObserver(sync).observe(document.getElementById('main'),{childList:true,subtree:true});
setInterval(sync,300);
sync();

/* reels: one tap pauses or plays, a double tap turns the sound on */
let wait=0,last=null;
function unmute(card){
  if(RM)xtMute();
  document.querySelectorAll('#rfx video').forEach(v=>v.muted=false);
  const video=card.querySelector('video');
  if(video&&!card.classList.contains('pz'))video.play().catch(()=>{});
  toast('Sound on');
}
document.addEventListener('click',e=>{
  const screen=e.target.closest&&e.target.closest('#rfx .rl .rv');
  if(!screen||e.target.closest('button'))return;
  e.stopPropagation();
  const card=screen.parentElement;
  if(wait&&last===card){clearTimeout(wait);wait=0;return unmute(card)}
  clearTimeout(wait);last=card;
  wait=setTimeout(()=>{wait=0;if(card.isConnected)rTap(Number(card.dataset.i))},260);
},true);
})();

/* load stories, their pictures and replies, the reels layout, feed ranking, Market promotions, Discover, B2 media and sticker collecting */
['stories.js','story-pictures.js','story-replies.js','reels-ui.js','feed-ranking.js','market-promos.js','reels-discover.js','b2-media.js','sticker-collect.js'].forEach(src=>document.head.appendChild(Object.assign(document.createElement('script'),{src})));
