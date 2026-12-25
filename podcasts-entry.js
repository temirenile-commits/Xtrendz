/* Where Podcasts is reached from: a tile under News, and buttons on the Live screens. */
setInterval(()=>{
  const m=$('main');if(!m)return;
  const tiles=/^XtNews/.test(CUR)&&m.querySelector('.xp-tiles');
  if(tiles){
    if(!$('xtpodtile')){const t=document.createElement('button');t.id='xtpodtile';t.className='xp-tile';t.innerHTML=ic('mic',22)+'<span>Podcasts</span>';t.onclick=()=>openS('XtPods');tiles.appendChild(t)}
    return;
  }
  if($('xtpodbar')||CUR==='HomeFeed'||/^Xt/.test(CUR))return;
  if(!((/live/i.test(CUR)&&!/viewer/i.test(CUR))||m.querySelector('[onclick*="StartLive"]')))return;
  const bar=document.createElement('div');bar.id='xtpodbar';bar.className='glass card';bar.style.textAlign='center';
  [['Go Live','StartLive'],['Podcasts','XtPods']].forEach(([label,screen])=>{
    const b=document.createElement('button');b.className='fol';b.style.margin='4px';b.textContent=label;b.onclick=()=>openS(screen);bar.appendChild(b)});
  m.prepend(bar);
},800);
