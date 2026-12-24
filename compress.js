/* Xtrendz: shrink big photos and videos as they are picked, before any screen uploads them. Small files are left alone. */
(()=>{
const MB=1048576,IMG_MIN=1*MB,VID_MIN=10*MB,IMG_EDGE=1920,VID_EDGE=1280;
const LIB=window.XT_BUNNY||'https://cdn.jsdelivr.net/npm/mediabunny@1.66.6/dist/bundles/mediabunny.min.mjs';
const rename=(name,type)=>String(name||'file').replace(/\.[^.]*$/,'')+'.'+type.split('/')[1].replace('jpeg','jpg');
const isBig=f=>(/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type)&&f.size>IMG_MIN)||(/^video\//.test(f.type)&&f.size>VID_MIN);

async function image(f){
  if(f.type==='image/webp'&&(await f.slice(0,64).text()).includes('ANIM'))return f;
  const bmp=await createImageBitmap(f,{imageOrientation:'from-image'});
  const s=Math.min(1,IMG_EDGE/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
  c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();
  /* PNG and WebP can be see-through, so they must not become JPEG */
  const want=/png|webp/.test(f.type)?'image/webp':'image/jpeg';
  const b=await new Promise(ok=>c.toBlob(ok,want,.82));
  return b?new File([b],rename(f.name,b.type),{type:b.type}):f;
}

async function video(f,job){
  const M=await import(LIB),input=new M.Input({formats:M.ALL_FORMATS,source:new M.BlobSource(f)});
  const track=await input.getPrimaryVideoTrack();if(!track)return f;
  const w=await track.getDisplayWidth(),h=await track.getDisplayHeight(),secs=await input.computeDuration();
  /* 2 Mbps is clear on a phone; longer clips get less so that they can still fit the 50 MB limit */
  const bitrate=Math.round(Math.max(5e5,Math.min(2e6,46*MB*8/(secs||1)-128e3)));
  const size=Math.max(w,h)<=VID_EDGE?{}:w>=h?{width:VID_EDGE}:{height:VID_EDGE};
  /* AAC sound plays everywhere: copy it as it is. Convert other sound to AAC, or keep the whole original if this device cannot. */
  const sound=await input.getPrimaryAudioTrack(),codec=sound&&await sound.getCodec(),opts={};
  if(sound&&codec!=='aac'){if(!await M.canEncodeAudio('aac'))return f;opts.codec='aac';opts.bitrate=128e3}
  const output=new M.Output({format:new M.Mp4OutputFormat(),target:new M.BufferTarget()});
  const conv=await M.Conversion.init({input,output,video:Object.assign({codec:window.XT_CODEC||'avc',bitrate,forceTranscode:true},size),audio:opts,showWarnings:false});
  /* never drop the sound or the picture: if a track cannot be carried over, keep the original */
  if(!conv.isValid||conv.discardedTracks.some(d=>d.track.type==='video'||d.track.type==='audio'))return f;
  job.cancel=()=>conv.cancel();
  conv.onProgress=p=>job.show(Math.round(p*100));
  if(job.skipped)return f;
  await conv.execute();
  return new File([output.target.buffer],rename(f.name,'video/mp4'),{type:'video/mp4'});
}

async function shrink(f,job){
  try{
    const out=f.type.startsWith('image/')?await image(f):await video(f,job);
    return !job.skipped&&out.size<f.size*.9?out:f;
  }catch(e){if(!job.skipped)console.warn('compress',e);return f}
}

function overlay(job){
  const d=document.createElement('div');
  d.style.cssText='position:fixed;inset:0;z-index:99999;background:#000c;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center';
  const t=document.createElement('b'),b=document.createElement('button');
  b.type='button';b.textContent='Use original';b.style.cssText='font:inherit;padding:10px 18px;border-radius:12px;border:0;cursor:pointer';
  b.onclick=()=>{job.skipped=true;t.textContent='Using the original...';if(job.cancel)job.cancel().catch(()=>{})};
  d.append(t,b);document.body.appendChild(d);
  job.show=p=>{if(!job.skipped)t.textContent='Compressing'+(p==null?'...':' '+p+'%')};job.show();
  return d;
}

const done=new WeakSet();
window.addEventListener('change',async ev=>{
  const input=ev.target;
  if(!input||input.type!=='file'||!input.files)return;
  if(input.id==='xmv')return; /* movies are uploaded as they are */
  if(done.has(ev))return;
  const picked=[...input.files];
  if(!picked.some(isBig))return;
  ev.stopImmediatePropagation();
  const job={},screen=overlay(job);
  try{
    const out=[];
    for(const f of picked)out.push(isBig(f)&&!job.skipped?await shrink(f,job):f);
    const dt=new DataTransfer();out.forEach(f=>dt.items.add(f));input.files=dt.files;
  }catch(e){console.warn('compress',e)}
  screen.remove();
  /* hand the (smaller) files to the screen that asked for them */
  const again=new Event('change',{bubbles:true});done.add(again);input.dispatchEvent(again);
},true);

/* some screens open a file picker that is not on the page; put it there so the listener above sees it */
const click=HTMLInputElement.prototype.click;
HTMLInputElement.prototype.click=function(){
  if(this.type==='file'&&!this.isConnected){this.style.display='none';document.body.appendChild(this)}
  return click.apply(this,arguments);
};
})();
