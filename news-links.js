/* Links attached to news (the News screens, and news stories with a Sources list) become outlined,
   tappable links that open the source site outside the app. */
(()=>{
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:
'.xt-ext{display:inline-block;max-width:100%;margin:3px 0;padding:5px 12px;border:1px solid currentColor;border-radius:999px;color:inherit;text-decoration:none;font-weight:600;overflow-wrap:anywhere;position:relative;z-index:1;cursor:pointer}'}));
const URL_RE=/https?:\/\/[^\s<>"']+/g;
const isNews=node=>{
  if(String(window.CUR||(typeof CUR!=='undefined'?CUR:'')).startsWith('News'))return true;
  for(let e=node.parentElement,i=0;e&&e!==document.body&&i<4;e=e.parentElement,i++)
    if(/Sources:|Written with AI assistance/.test(e.textContent))return true;
  return false;
};
function link(node){
  const text=node.nodeValue,frag=document.createDocumentFragment();
  let last=0;
  text.replace(URL_RE,(match,at)=>{
    const url=match.replace(/[).,;:!?]+$/,'');
    let host;try{host=new URL(url).hostname.replace(/^www\./,'')}catch(e){return match}
    const a=document.createElement('a');
    a.className='xt-ext';a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    a.textContent=host+' \u2197';a.title=url;
    frag.append(text.slice(last,at),a);last=at+url.length;
    return match;
  });
  if(!last)return;
  frag.append(text.slice(last));node.replaceWith(frag);
}
function scan(){
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>
    n.nodeValue.includes('http')&&!n.parentElement.closest('a,script,style,textarea,input,button,[contenteditable]')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});
  const found=[];while(walker.nextNode())found.push(walker.currentNode);
  found.filter(isNews).forEach(link);
}
let timer;
new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(scan,120)}).observe(document.body,{childList:true,subtree:true,characterData:true});
/* a tap on the link must not also open the card behind it */
window.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('a.xt-ext'))e.stopImmediatePropagation()},true);
scan();
})();
