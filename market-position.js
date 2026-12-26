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
