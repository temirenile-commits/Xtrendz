/* Reels header: Discover looks like the other tabs and comes first; Reels always opens on For you. */
(()=>{
let last='',pick=false;
function fix(){
  if(typeof CUR==='undefined')return;
  if(CUR!==last){pick=CUR==='ReelsFeed'&&last!=='ReelComments';last=CUR}
  if(CUR!=='ReelsFeed')return;
  const row=document.querySelector('.rtop .rtabs');if(!row)return;
  const found=document.querySelector('.rtop [onclick="xtDiscover()"]');
  if(found&&row.firstElementChild!==found){
    found.className='sc';found.removeAttribute('style');
    row.prepend(found);row.scrollLeft=0;
  }
  if(!pick)return;
  const first=[...row.children].find(s=>s.textContent.trim().toLowerCase()==='for you');if(!first)return;
  pick=false;
  if(!first.classList.contains('on'))first.click();
  setTimeout(()=>{const r=document.querySelector('.rtop .rtabs');if(r)r.scrollLeft=0},80);
}
new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});
setInterval(fix,500);
})();
