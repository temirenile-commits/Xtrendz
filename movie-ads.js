/* Xtrendz movie ads: the same card as Reels (market-promos.js), over a playing movie and between movies in the library. */
(()=>{
const EVERY=4;
const css=document.createElement('style');
css.textContent=`.xm-grid>.xm-ad{grid-column:1/-1;cursor:pointer}
.xm-stage{position:relative}.xm-stage video{display:block}
.xm-lane{position:absolute;top:10px;left:10px;right:10px;overflow:hidden;pointer-events:none;display:none}
.xm-stage.playing .xm-lane{display:block}.xm-lane .xt-ad{pointer-events:auto;background:rgba(20,20,24,.72)}`;
document.head.appendChild(css);

function library(grid){
  grid.dataset.ads=1;
  const tiles=[...grid.children];
  tiles.forEach((tile,i)=>{
    if((i+1)%EVERY&&!(tiles.length<EVERY&&i===tiles.length-1))return;
    const ad=document.createElement('div');ad.className='glass card xt-promo xm-ad';
    xtAd.fill(ad,xtAd.offer());tile.after(ad);
  });
}
function player(video){
  video.dataset.ads=1;
  const stage=document.createElement('div'),lane=document.createElement('div'),box=document.createElement('div');
  stage.className='xm-stage';lane.className='xm-lane';box.className='xt-ad';
  video.replaceWith(stage);lane.appendChild(box);stage.append(video,lane);
  xtAd.fill(box,xtAd.offer());
  box.addEventListener('animationiteration',()=>xtAd.fill(box,xtAd.offer()));
  /* tapping the ad pauses the movie before leaving the screen */
  box.addEventListener('click',()=>video.pause(),true);
  video.addEventListener('playing',()=>stage.classList.add('playing'));
  ['pause','ended','waiting'].forEach(n=>video.addEventListener(n,()=>stage.classList.remove('playing')));
}
function place(){
  if(!window.xtAd)return;
  document.querySelectorAll('.xm-grid:not([data-ads])').forEach(library);
  document.querySelectorAll('#xmw video:not([data-ads])').forEach(player);
}
new MutationObserver(place).observe(document.body,{childList:true,subtree:true});
setInterval(place,3000);
})();
