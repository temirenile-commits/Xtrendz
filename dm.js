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
#rfx .rv{touch-action:manipulation}`;
document.head.appendChild(css);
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
