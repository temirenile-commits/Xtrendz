/* Xtrendz Reels: a centred message when a tab has no reels. Discover itself is in explore.js. */
(()=>{
const css=document.createElement('style');
css.textContent=`
#rfx .xd-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;color:#fff}
#rfx .xd-empty b{font-size:19px}#rfx .xd-empty p{margin:0;opacity:.75;max-width:280px}`;
document.head.appendChild(css);

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};

function empty(box){
  const wrap=el('div','xd-empty'),button=el('span','sc on','Create a reel');
  const text={Following:'People you follow haven\u2019t posted a reel.',Friends:'Your friends haven\u2019t posted a reel.',Trending:'No reels are trending yet.'}[RT2]||'Publish the first one.';
  button.onclick=()=>openS('CreateReel');
  wrap.append(el('b','','No reels here yet'),el('p','',text),button);
  box.replaceChildren(wrap);
}

function update(){
  if(CUR!=='ReelsFeed')return;
  const box=$('rfx');
  if(!box||box.querySelector('.xd-empty'))return;
  if(!box.querySelector('.rl[data-i]')&&box.textContent.includes('No reels here yet'))empty(box);
}
new MutationObserver(update).observe(document.body,{childList:true,subtree:true});
update();
})();

/* load the shared media, links and files screens */
document.head.appendChild(Object.assign(document.createElement('script'),{src:'chat-media.js'}));
