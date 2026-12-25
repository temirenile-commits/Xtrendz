/* Podcasts tile under News, and the discovery header: search box always shown, sliders icon for settings. */
(()=>{
let term='';
const search=window.xtPodSearch;
if(search)window.xtPodSearch=v=>{term=v.trim();search(v)};
const sliders="<svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round'><path d='M4 6h9M17 6h3M15 4v4M4 12h3M11 12h9M9 10v4M4 18h11M19 18h1M17 16v4'/></svg>";
const page=S.XtPods;
if(page)S.XtPods=a=>{
  const box="<div class='fld'><input id='puq' type='search' placeholder='Search shows and episodes' value='"+esc(term).replace(/'/g,'&#39;')+"' onchange='xtPodSearch(this.value)'></div>";
  return page(a)
    .replace(/<span data-pu='search'[\s\S]*?<\/span>/,'')
    .replace("<span data-pu='settings'>Settings</span>",()=>"<span data-pu='settings' role='button' aria-label='Podcast settings'>"+sliders+'</span>')
    .replace("<div class='pu-tabs'>",()=>box+"<div class='pu-tabs'>");
};
setInterval(()=>{
  const m=$('main');if(!m||!/^XtNews/.test(CUR)||$('xtpodtile'))return;
  const tiles=m.querySelector('.xp-tiles');if(!tiles)return;
  const t=document.createElement('button');t.id='xtpodtile';t.className='xp-tile';t.innerHTML=ic('mic',22)+'<span>Podcasts</span>';t.onclick=()=>openS('XtPods');tiles.appendChild(t);
},800);
})();
