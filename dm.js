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
/* the composer takes only the height it needs, so the chat keeps the rest of the screen */
iframe[title="Message composer"]{flex:none!important;height:var(--xt-h,76px)!important}
iframe[title="Message composer"].xt-studio{position:fixed;inset:0;z-index:99999;height:100%!important;background:#141a1f!important}`;
document.head.appendChild(css);

/* measure what the composer is showing: the bar alone, a short menu, or a full picker like the original page */
function fitComposer(){
  const frame=document.querySelector('iframe[title="Message composer"]'),doc=frame&&frame.contentDocument;
  const bar=doc&&doc.getElementById('bar'),panel=doc&&doc.getElementById('panel');
  if(!bar||!panel)return;
  if(!doc.getElementById('xt-fit')){
    const style=doc.createElement('style');style.id='xt-fit';
    style.textContent='#app .panel{max-height:calc(100% - 84px)!important}#app #panel:has(.grid),#app #panel:has(section){height:calc(100% - 84px)!important}';
    doc.head.appendChild(style);
  }
  const studio=!!doc.getElementById('studio'),screen=window.visualViewport?visualViewport.height:innerHeight;
  const full=!panel.hidden&&!!panel.querySelector('.grid,section,.chips');
  const height=panel.hidden?bar.offsetHeight:full?Math.round(screen*.66):Math.min(Math.round(screen*.66),bar.offsetHeight+panel.scrollHeight);
  frame.classList.toggle('xt-studio',studio);
  const value=Math.max(60,height)+'px';
  if(frame.style.getPropertyValue('--xt-h')===value)return;
  const log=$('tlx'),atEnd=log&&log.scrollHeight-log.scrollTop-log.clientHeight<80;
  frame.style.setProperty('--xt-h',value);
  if(atEnd)log.scrollTop=log.scrollHeight;
}
setInterval(fitComposer,150);
function sync(){
  const on=(CUR==='PrivateChat'||CUR==='GroupChat')&&!!document.querySelector('#main .chd');
  if(document.body.classList.contains('xt-dm')===on)return;
  document.body.classList.toggle('xt-dm',on);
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

/* load stories, their pictures and replies, the reels layout, feed ranking, Market promotions, Discover and B2 media */
['stories.js','story-pictures.js','story-replies.js','reels-ui.js','feed-ranking.js','market-promos.js','reels-discover.js','b2-media.js'].forEach(src=>document.head.appendChild(Object.assign(document.createElement('script'),{src})));
