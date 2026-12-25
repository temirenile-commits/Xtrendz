/* Podcast buttons drawn on the Live screens themselves, so they do not depend on the menu's section names. */
setInterval(()=>{
  const m=$('main');if(!m||$('xtpodbar'))return;
  const onLive=/live/i.test(CUR)&&!/news|viewer/i.test(CUR);
  if(CUR==='HomeFeed'||!(onLive||/^XtPod|^XtShow$|^XtStudio$/.test(CUR)||m.querySelector('[onclick*="StartLive"]')))return;
  const bar=document.createElement('div');bar.id='xtpodbar';bar.className='glass card';bar.style.textAlign='center';
  [['Go Live','StartLive'],['Podcasts','XtPods'],['My podcasts','XtPodLibrary']].forEach(([label,screen])=>{
    const b=document.createElement('button');b.className='fol';b.style.margin='4px';b.textContent=label;b.onclick=()=>openS(screen);bar.appendChild(b)});
  m.prepend(bar);
},800);
