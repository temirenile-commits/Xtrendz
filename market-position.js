/* Keeps "New from sellers" below the featured campaign, just above "Trending near you". */
(()=>{
function move(){
  const box=$('xmk'),main=$('main');if(!box||!main)return;
  let node=[...main.querySelectorAll('h2,h3,h4,b,strong,div,span')].find(e=>!box.contains(e)&&!e.children.length&&/^trending near you$/i.test(e.textContent.trim()));
  if(!node){if(box!==main.lastElementChild)main.append(box);return}
  while(node.parentElement!==main&&/^\s*trending near you/i.test(node.parentElement.textContent))node=node.parentElement;
  if(box.nextElementSibling!==node)node.before(box);
}
new MutationObserver(move).observe(document.body,{childList:true,subtree:true});
move();
})();

/* Screen map is not offered in Settings or the menu */
(()=>{
const isMap=t=>/^screen ?map$/i.test(String(t).trim());
try{SEC.forEach(s=>{s.t=s.t.filter(t=>!isMap(t[1])&&!isMap(t[0]))})}catch(e){console.warn(e)}
function hide(){
  document.querySelectorAll('[onclick],button,a,.row,span,b').forEach(e=>{
    if(e.dataset.nomap||!isMap(e.textContent))return;
    const row=e.closest('[onclick],button,a,.row')||e;
    row.dataset.nomap=e.dataset.nomap=1;row.style.setProperty('display','none','important');
  });
}
new MutationObserver(hide).observe(document.body,{childList:true,subtree:true});
hide();
})();

/* follow buttons and the Following feed */
document.body.appendChild(Object.assign(document.createElement('script'),{src:'follow.js'}));
