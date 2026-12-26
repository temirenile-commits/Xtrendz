/* Reels header: Discover looks like the other tabs and comes first; Reels always opens on For you. */
(()=>{
const label=e=>e.textContent.trim().toLowerCase();
/* the outermost element that holds only this word, inside the Reels screen */
function find(word){
  for(const e of document.querySelectorAll('body *')){
    if(e.children.length||label(e)!==word||!e.getClientRects().length)continue;
    let n=e;while(n.parentElement&&label(n.parentElement)===word)n=n.parentElement;
    return n;
  }
}
const LOOK=['font','letterSpacing','color','backgroundColor','border','borderRadius','padding','height','lineHeight','boxSizing','textAlign','boxShadow'];
let last='',pick=false;
function fix(){
  if(typeof CUR==='undefined')return;
  if(CUR!==last){pick=CUR==='ReelsFeed'&&last!=='ReelComments';last=CUR}
  if(CUR!=='ReelsFeed')return;
  const first=find('for you');if(!first)return;
  const row=first.parentElement,found=find('discover');
  if(found&&found.parentElement!==row){
    const plain=find('trending')||find('friends');
    if(plain&&plain.parentElement===row){
      const s=getComputedStyle(plain);
      plain.classList.forEach(c=>{if(c!=='on')found.classList.add(c)});
      LOOK.forEach(k=>found.style[k]=s[k]);
      Object.assign(found.style,{position:'static',margin:s.margin,flex:'0 0 auto',cursor:'pointer'});
      row.insertBefore(found,first);
    }
  }
  if(pick){pick=false;first.click();row.scrollLeft=0;setTimeout(()=>{const f=find('for you');if(f)f.parentElement.scrollLeft=0},60)}
}
new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});
setInterval(fix,500);
})();
