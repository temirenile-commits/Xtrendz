/* Podcasts tile under News, and the discovery header: search box, favourite categories, sliders icon for the podcast dashboard. */
(()=>{
let term='';
const search=window.xtPodSearch;
if(search)window.xtPodSearch=v=>{term=v.trim();search(v)};
const sliders="<svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'><path d='M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h11M19 18h1M17 16v4'/></svg>";
const att=s=>esc(String(s)).replace(/'/g,'&#39;').replace(/"/g,'&quot;');
const DEF=['Technology','Entertainment','Business','Education'];
const favs=()=>{try{return JSON.parse(localStorage.getItem('xtPodFavs'))||DEF}catch(e){return DEF}};
const chips=on=>favs().map(c=>"<button class='pu-chip"+(c===on?' on':'')+"' style='"+(c===on?'':'background:#8882')+"' data-pu='cat' data-id='"+att(c===on?'':c)+"'>"+esc(c)+'</button>').join('')+"<button class='pu-chip' data-pu='favs'>Edit</button>";
const page=S.XtPods;
if(page)S.XtPods=a=>{
  const box="<div class='fld'><input id='puq' type='search' placeholder='Search shows and episodes' value='"+att(term)+"' onchange='xtPodSearch(this.value)'></div>";
  return page(a)
    .replace(/<span data-pu='search'[\s\S]*?<\/span>/,'')
    .replace("<span data-pu='settings'>Settings</span>",()=>"<span data-pu='settings' role='button' aria-label='Podcast dashboard'>"+sliders+'</span>')
    .replace(/<div class='pu-tabs'>[\s\S]*?<\/div>/,()=>box+"<div class='pu-tabs' id='xtfavs'></div>");
};

/* Favourite categories live at the top, so take the lower copy (and the Studio button) off the page. */
new MutationObserver(()=>{
  const body=$('pud'),top=$('xtfavs');if(!body||!top)return;
  const edit=body.querySelector("span[data-pu='favs']");
  if(edit){const head=edit.parentElement,before=head.previousElementSibling,after=head.nextElementSibling;
    if(before&&before.tagName==='HR')before.remove();if(after)after.remove();head.remove()}
  const studio=body.querySelector("[data-pod='studio']");if(studio)studio.parentElement.remove();
  const picked=body.querySelector(".pu-chip.on[data-pu='cat']"),on=picked?picked.textContent.replace(/ \u2715$/,''):'';
  const key=JSON.stringify([favs(),on]);
  if(top.dataset.key!==key){top.dataset.key=key;top.innerHTML=chips(on)}
}).observe(document.body,{childList:true,subtree:true});

/* One dashboard behind the sliders icon: the listener's library and the creator studio together. */
const library=S.XtPodLibrary,studio=S.XtStudio;
if(library&&studio)S.XtPodLibrary=S.XtStudio=a=>"<h2>My podcasts</h2>"+library(a)+"<h2>Creator studio</h2>"+studio(a);
const live=SEC.find(x=>x.id==='live');
if(live){live.t=live.t.filter(t=>t[0]!=='XtPodLibrary');buildNav();setAct(secOf(CUR));badges()}

setInterval(()=>{
  const m=$('main');if(!m||!/^XtNews/.test(CUR)||$('xtpodtile'))return;
  const tiles=m.querySelector('.xp-tiles');if(!tiles)return;
  const t=document.createElement('button');t.id='xtpodtile';t.className='xp-tile';t.innerHTML=ic('mic',22)+'<span>Podcasts</span>';t.onclick=()=>openS('XtPods');tiles.appendChild(t);
},800);
})();
