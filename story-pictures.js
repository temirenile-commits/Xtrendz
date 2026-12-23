/* Xtrendz story pictures: profile photo in the viewer header, latest active story in the "Your story" circle. */
(()=>{
let photos={},asked={},fetched=0;
const ready={},thumbs={};

/* profile photos are looked up by user id, never by display name */
async function lookup(ids){
  if(Date.now()-fetched>60000){asked={};fetched=Date.now()}
  const need=[...new Set(ids)].filter(id=>id&&!asked[id]);
  if(!need.length)return;
  need.forEach(id=>asked[id]=1);
  try{
    const rows=await XDB.rest('profiles?select=id,avatar_url&id=in.('+need.join(',')+')');
    rows.forEach(p=>photos[p.id]=p.avatar_url||'');paint();
  }catch(e){need.forEach(id=>delete asked[id]);console.warn(e)}
}

/* show a picture only once it has loaded, so a broken link keeps the normal placeholder */
function show(node,url){
  if(!url)return;
  if(ready[url]===true){
    if(node.dataset.av!==url||!node.style.backgroundImage.startsWith('url')){node.dataset.av=url;node.style.background='center/cover no-repeat url("'+url+'")'}
  }else if(ready[url]===undefined){
    ready[url]=false;
    const i=new Image();i.onload=()=>{ready[url]=true;paint()};i.onerror=()=>setTimeout(()=>delete ready[url],15000);i.src=url;
  }
}

function textThumb(text){
  const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d');
  x.fillStyle='#3a2f12';x.fillRect(0,0,160,160);x.fillStyle='#fff';x.font='bold 22px sans-serif';x.textAlign='center';
  const lines=[''];
  String(text).split(/\s+/).forEach(word=>{const last=lines[lines.length-1],next=last?last+' '+word:word;if(x.measureText(next).width>124&&last)lines.push(word);else lines[lines.length-1]=next});
  const shown=lines.slice(0,4);
  shown.forEach((line,i)=>x.fillText(line,80,88+(i-(shown.length-1)/2)*26,132));
  return c.toDataURL('image/png');
}

/* one frame from a video story, made once per story and kept in memory */
function videoThumb(item){
  thumbs[item.id]='';
  const v=document.createElement('video');v.crossOrigin='anonymous';v.muted=true;v.playsInline=true;v.preload='auto';
  v.onloadeddata=()=>{v.currentTime=Math.min(.5,(v.duration||1)/2)};
  v.onseeked=()=>{
    try{const c=document.createElement('canvas'),s=Math.min(v.videoWidth,v.videoHeight);c.width=c.height=160;
      c.getContext('2d').drawImage(v,(v.videoWidth-s)/2,(v.videoHeight-s)/2,s,s,0,0,160,160);
      thumbs[item.id]=c.toDataURL('image/jpeg',.8);paint()}catch(e){console.warn(e)}
    v.removeAttribute('src');v.load();
  };
  v.src=item.url;
}
function thumb(item){
  if(item.type==='img')return item.url;
  if(item.type==='text')return thumbs[item.id]||(thumbs[item.id]=textThumb(item.cap));
  if(thumbs[item.id]===undefined&&item.url)videoThumb(item);
  return thumbs[item.id];
}

function paint(){
  if(!XDB.live())return;
  const uid=AUTH.uid(),mine=STORIES[0]&&STORIES[0].items;
  lookup([uid,...STORIES.map(s=>s.items[0]&&s.items[0].owner)]);

  const head=document.querySelector('#svx .fsh .av'),open=typeof SV!=='undefined'&&STORIES[SV.u];
  if(head&&open)show(head,photos[open.own?uid:open.items[0]&&open.items[0].owner]);

  const circle=document.querySelector('.stories .add');
  if(!circle||!mine)return;
  const ring=circle.parentElement,tile=ring.parentElement,face=ring.querySelector('i'),latest=mine[mine.length-1];
  show(face,latest?thumb(latest)||photos[uid]:photos[uid]);
  ring.classList.toggle('new',!!latest);ring.classList.toggle('me',!latest);
  tile.onclick=e=>{if(e.target.closest('.add'))return;latest?openStory(0):openS('CreateStory')};
  if(tile.hasAttribute('onclick'))tile.removeAttribute('onclick');
}
new MutationObserver(paint).observe(document.body,{childList:true,subtree:true});
setInterval(paint,800);
})();
