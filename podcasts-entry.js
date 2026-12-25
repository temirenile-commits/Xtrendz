/* Podcasts tile under News. The Live screens use their own tabs. */
setInterval(()=>{
  const m=$('main');if(!m||!/^XtNews/.test(CUR)||$('xtpodtile'))return;
  const tiles=m.querySelector('.xp-tiles');if(!tiles)return;
  const t=document.createElement('button');t.id='xtpodtile';t.className='xp-tile';t.innerHTML=ic('mic',22)+'<span>Podcasts</span>';t.onclick=()=>openS('XtPods');tiles.appendChild(t);
},800);
