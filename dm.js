/* Xtrendz immersive chats: the app header gives up its space while a conversation is open. */
(()=>{
const css=document.createElement('style');
css.textContent=`
body.xt-dm #app>header{display:none!important}
body.xt-dm #main{display:flex;flex-direction:column;min-height:0}
body.xt-dm .chd{flex:none;padding-top:max(8px,env(safe-area-inset-top,0px))}
.xe [hidden]{display:none!important}
/* reel buttons: like, comment, save, share, repost, more (the avatar is the first item in the rail) */
#rfx .rside .ra:nth-of-type(2){order:1}#rfx .rside .ra:nth-of-type(3){order:2}#rfx .rside .ra:nth-of-type(6){order:3}
#rfx .rside .ra:nth-of-type(5){order:4}#rfx .rside .ra:nth-of-type(4){order:5}#rfx .rside .ra:nth-of-type(7){order:6}`;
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
})();

/* load stories, their pictures and replies, and the reels layout */
['stories.js','story-pictures.js','story-replies.js','reels-ui.js'].forEach(src=>document.head.appendChild(Object.assign(document.createElement('script'),{src})));
