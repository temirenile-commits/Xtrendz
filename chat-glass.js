/* Chat info and group info: the working shared sections (chat-media.js) in the original compact layout, on glass boards. */
(()=>{
const glass='background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.18)!important;-webkit-backdrop-filter:blur(18px) saturate(150%);backdrop-filter:blur(18px) saturate(150%);box-shadow:0 8px 28px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.12)!important;border-radius:20px';
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`.xt-glass,.xm>.card,#xgp .card{${glass}}
.xm .xm-logo{border-radius:50%}.xm .xm-compact .xm-row{padding:2px 0}`}));
const text=e=>e.textContent.replace(/\s+/g,' ').trim();

/* "Shared links / 2 links" rows, as the page looked before */
function compact(card){
  const head=card.firstElementChild,row=card.querySelector('.xm-row');
  if(!head||head.tagName!=='B'||!row)return;
  const title=row.querySelector('b'),sub=row.querySelector('small');
  sub.textContent=title.textContent;title.textContent=head.textContent;
  head.remove();card.classList.add('xm-compact');
}
/* one-to-one: take out the sample boxes and rows, and put the working ones where they were */
function replaceSample(host){
  if(host.dataset.placed||!host.querySelector('.xm-row'))return;
  const page=host.parentElement;
  const old=['Shared links','Shared files'].map(name=>[...page.querySelectorAll('.card')].find(c=>!host.contains(c)&&text(c).startsWith(name))).filter(Boolean);
  host.dataset.placed=1;
  if(!old.length)return;
  let grid=old[0].previousElementSibling;
  if(grid&&(text(grid)||!grid.children.length))grid=null;
  (grid||old[0]).before(host);
  if(grid)grid.remove();
  old.forEach(c=>c.remove());
  /* the name card above gets the same glass */
  if(host.previousElementSibling)host.previousElementSibling.classList.add('xt-glass');
}
function run(){
  document.querySelectorAll('.xm>.card').forEach(compact);
  const host=document.getElementById('xmchat');
  if(host)replaceSample(host);
}
new MutationObserver(run).observe(document.body,{childList:true,subtree:true});
run();
})();
