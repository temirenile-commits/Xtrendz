/* Xtrendz story photo editor: crop, draw, text and stickers, flattened into one picture. */
window.xtEdit=async function(file,done){
  let img;try{img=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){return toast('This picture cannot be edited')}
  const k=Math.min(1,1280/Math.max(img.width,img.height)),c=document.createElement('canvas'),x=c.getContext('2d');
  c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);x.drawImage(img,0,0,c.width,c.height);
  const el=(tag,text,fn)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(fn){e.onclick=fn;e.className='sc'}return e};
  const root=el('div'),stage=el('div'),tray=el('div'),bar=el('div'),past=[];
  root.style.cssText='position:fixed;inset:0;z-index:99999;background:#000;color:#fff;display:flex;flex-direction:column;padding:env(safe-area-inset-top,0px) 8px env(safe-area-inset-bottom,0px)';
  stage.style.cssText='flex:1;min-height:0;display:flex;align-items:center;justify-content:center';
  c.style.cssText='max-width:100%;max-height:100%;touch-action:none';
  tray.style.cssText='display:flex;gap:8px;overflow-x:auto;align-items:center;min-height:56px';
  bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap;justify-content:center;padding:8px 0';
  let tool='',color='#ffffff',place=null,drawing=false;
  const keep=()=>{const s=document.createElement('canvas');s.width=c.width;s.height=c.height;s.getContext('2d').drawImage(c,0,0);past.push(s);if(past.length>12)past.shift()};
  const restore=s=>{c.width=s.width;c.height=s.height;x.drawImage(s,0,0)};
  const at=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
  c.onpointerdown=e=>{
    const [px,py]=at(e);
    if(place){keep();place(px,py);return}
    if(tool!=='draw')return;
    keep();drawing=true;c.setPointerCapture(e.pointerId);
    x.strokeStyle=color;x.lineWidth=Math.max(4,c.width/90);x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(px,py);
  };
  c.onpointermove=e=>{if(!drawing)return;x.lineTo(...at(e));x.stroke()};
  c.onpointerup=c.onpointercancel=()=>drawing=false;
  const colors=()=>['#ffffff','#000000','#ff3b30','#ffcc00','#34c759','#0a84ff'].forEach(v=>{
    const d=el('span',' ',()=>color=v);d.style.cssText='flex:none;width:32px;height:32px;border-radius:50%;border:2px solid #888;background:'+v;tray.appendChild(d)});
  function use(name){tool=name;place=null;tray.textContent='';}
  function draw(){use('draw');colors()}
  function text(){
    use('text');const value=prompt('Write your text');if(!value)return;
    colors();toast('Tap the picture to place your text');
    place=(px,py)=>{const size=Math.max(24,c.width/14);x.font='bold '+size+'px sans-serif';x.textAlign='center';x.fillStyle=color;x.shadowColor='#0009';x.shadowBlur=8;x.fillText(value,px,py,c.width*.94);x.shadowBlur=0};
  }
  function stickers(){
    use('sticker');toast('Pick a sticker, then tap the picture');
    ['😂','😍','🔥','❤️','👍','🎉','😎','🥲'].forEach(m=>{const s=el('span',m,()=>place=(px,py)=>{x.font=c.width/6+'px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.fillText(m,px,py);x.textBaseline='alphabetic'});tray.appendChild(s)});
    const r=indexedDB.open('xt-stickers',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('s',{keyPath:'id'});
    r.onsuccess=()=>{const q=r.result.transaction('s').objectStore('s').getAll();q.onsuccess=()=>{if(tool==='sticker')q.result.forEach(s=>{
      const i=el('img');i.src=URL.createObjectURL(s.blob);i.style.cssText='flex:none;width:48px;height:48px;object-fit:contain';
      i.onclick=()=>place=(px,py)=>{const w=c.width/3,h=w*i.naturalHeight/i.naturalWidth;x.drawImage(i,px-w/2,py-h/2,w,h)};tray.appendChild(i)})}};
  }
  function crop(){
    use('crop');
    [['9:16',9/16],['4:5',4/5],['1:1',1],['16:9',16/9]].forEach(([label,ratio])=>tray.appendChild(el('span',label,()=>{
      keep();const w=Math.round(Math.min(c.width,c.height*ratio)),h=Math.round(w/ratio),copy=past[past.length-1];
      c.width=w;c.height=h;x.drawImage(copy,(copy.width-w)/2,(copy.height-h)/2,w,h,0,0,w,h);
    })));
  }
  bar.append(el('span','✕ Cancel',()=>root.remove()),el('span','Crop',crop),el('span','Draw',draw),el('span','Text',text),el('span','Sticker',stickers),
    el('span','Undo',()=>past.length&&restore(past.pop())),
    el('span','Done ✓',()=>c.toBlob(b=>{root.remove();done(new File([b],'story.jpg',{type:'image/jpeg'}))},'image/jpeg',.9)));
  stage.appendChild(c);root.append(stage,tray,bar);document.body.appendChild(root);
};
