/* Xtrendz story studio. Crop, rotation, effects and layers are kept as state and applied to the untouched
   original photo, so the result (file.xt) can be re-edited without stacking. */
window.xtEdit=async function(file,done){
  let source=file.xt?file.xt.file:file,img;
  const open=f=>createImageBitmap(f,{imageOrientation:'from-image'});
  try{img=await open(source)}catch(e){return toast('This picture cannot be edited')}
  const fresh=()=>({crop:{ratio:'Original',turn:0,angle:0,fx:false,fy:false,x:0,y:0,w:1,h:1},layers:[],strokes:[],effect:'Normal',amount:.75});
  const copy=s=>({...s,crop:{...s.crop},layers:s.layers.map(l=>({...l})),strokes:s.strokes.slice()});
  let st=file.xt?copy(file.xt.state):fresh(),tool='',sel=null,stroke=null,gesture=null,cropStart=null,dirty=false,tab='Yours',query='';
  const past=[],future=[],pointers=new Map(),brush={kind:'Pen',color:'#ffffff',size:.012,alpha:1};
  const FX={Normal:['Original',()=>'none'],Mono:['Black & white',t=>`grayscale(${t})`],Warm:['Warm tones',t=>`sepia(${t*.6}) saturate(${1+t*.3})`],Vivid:['Rich colours',t=>`saturate(${1+t})`],Bright:['Increased light',t=>`brightness(${1+t*.4})`],Contrast:['Deep contrast',t=>`contrast(${1+t*.6})`],Vintage:['Old film',t=>`sepia(${t*.8}) contrast(${1-t*.15})`],Cool:['Cool tones',t=>`hue-rotate(${t*25}deg) saturate(${1-t*.15})`],Fade:['Soft and pale',t=>`contrast(${1-t*.3}) brightness(${1+t*.15})`]};
  const RATIOS={Free:0,Original:-1,'1:1':1,'4:5':.8,'3:4':.75,'4:3':4/3,'16:9':16/9,'9:16':9/16};
  const COLORS=['#ffffff','#000000','#ff3b30','#ffcc00','#34c759','#0a84ff','#af52de'];
  const svg=d=>`<svg width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>`;
  const TOOLS={Text:"<path d='M4 7V4h16v3M9 20h6M12 4v16'/>",Stickers:"<path d='M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9zM15 3v6h6M8 14q4 3 8 0M8 10h.01'/>",Draw:"<path d='M17 3a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5z'/>",Crop:"<path d='M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14'/>",Emoji:"<circle cx='12' cy='12' r='9'/><path d='M8 14q4 4 8 0M9 9h.01M15 9h.01'/>",Gallery:"<rect x='3' y='3' width='18' height='18' rx='2'/><circle cx='9' cy='9' r='2'/><path d='M21 15l-5-5L5 21'/>",Effects:"<path d='M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4'/>"};
  const el=(tag,cls,text,fn)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(fn)e.onclick=fn;return e};
  const css=el('style','',`
.xe{position:fixed;left:0;right:0;top:0;z-index:99999;background:#000;color:#fff;display:flex;flex-direction:column;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);box-sizing:border-box}
.xe [hidden]{display:none!important}.xe *{box-sizing:border-box}
.xe button{font:inherit;color:#fff;background:#242424;border:2px solid transparent;border-radius:22px;min-height:44px;min-width:44px;padding:0 14px;cursor:pointer}
.xe button.go{background:#fff;color:#000;font-weight:700}.xe button.on{border-color:#fff}.xe button:disabled{opacity:.35}
.xe-top,.xe-head,.xe-row{display:flex;gap:8px;align-items:center}.xe-top{padding:6px 10px}.sp{flex:1}
.xe-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:4px 12px}
.xe-stage canvas{max-width:100%;max-height:100%;touch-action:none}
.xe-panel{flex:none;max-height:48vh;overflow-y:auto;overscroll-behavior:contain;background:#101010;border-radius:22px 22px 0 0;padding:12px 16px}
.xe-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:8px 0}.xe-grid.four{grid-template-columns:repeat(4,1fr)}
.xe-grid button{border-radius:16px;padding:8px 4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-width:0;font-size:14px;overflow-wrap:anywhere}
.xe-grid img{width:100%;height:46px;object-fit:cover;border-radius:10px}.xe-grid small{color:#aaa;font-size:11px}
.xe-row{overflow-x:auto;padding:4px 0;flex:none}.xe-row button{flex:none;white-space:nowrap}
.xe-row input[type=range]{flex:1;min-width:0;accent-color:#fff}.xe-row span{font-size:13px;color:#bbb}
.xe input[type=text]{width:100%;background:#222;color:#fff;border:0;border-radius:12px;padding:12px;font-size:16px}
@media(max-width:330px){.xe-grid{grid-template-columns:repeat(2,1fr)}}`);
  const root=el('div','xe'),top=el('div','xe-top'),stage=el('div','xe-stage'),panel=el('div','xe-panel'),view=el('canvas'),ink=el('canvas'),base=el('canvas'),x=view.getContext('2d'),canFilter='filter' in x;
  const fit=()=>root.style.height=(window.visualViewport?visualViewport.height:innerHeight)+'px';

  /* oriented, straightened and flipped copy of the original; scaled up so no empty corners show */
  function renderBase(){
    const c=st.crop,k=Math.min(1,1600/Math.max(img.width,img.height)),w=img.width*k,h=img.height*k,W=c.turn%2?h:w,H=c.turn%2?w:h;
    base.width=Math.round(W);base.height=Math.round(H);
    const a=c.angle*Math.PI/180,s=Math.cos(Math.abs(a))+Math.sin(Math.abs(a))*Math.max(W/H,H/W),b=base.getContext('2d');
    b.translate(W/2,H/2);b.rotate(a);b.scale(c.fx?-s:s,c.fy?-s:s);b.rotate(c.turn*Math.PI/2);b.drawImage(img,-w/2,-h/2,w,h);
  }
  function box(l){
    const px=l.s*view.width;
    if(l.img)return [px,px*l.img.height/l.img.width];
    x.font=`bold ${px}px ${l.font||'sans-serif'}`;return [x.measureText(l.text||' ').width+px*.5,px*1.35];
  }
  /* crop screen: whole picture, dimmed outside the frame, with grid and handles */
  function paintCrop(){
    const c=st.crop,W=view.width=base.width,H=view.height=base.height,X=c.x*W,Y=c.y*H,w=c.w*W,h=c.h*H,u=Math.max(W,H)/300;
    x.drawImage(base,0,0);x.fillStyle='#000a';x.beginPath();x.rect(0,0,W,H);x.rect(X,Y,w,h);x.fill('evenodd');
    x.strokeStyle='#fff';x.lineWidth=u;x.strokeRect(X,Y,w,h);
    x.lineWidth=u/2;x.beginPath();[1,2].forEach(i=>{x.moveTo(X+w*i/3,Y);x.lineTo(X+w*i/3,Y+h);x.moveTo(X,Y+h*i/3);x.lineTo(X+w,Y+h*i/3)});x.stroke();
    x.fillStyle='#fff';[[0,0],[.5,0],[1,0],[0,.5],[1,.5],[0,1],[.5,1],[1,1]].forEach(([i,j])=>x.fillRect(X+w*i-u*3,Y+h*j-u*3,u*6,u*6));
  }
  function paint(clean){
    if(tool==='Crop'&&!clean)return paintCrop();
    const c=st.crop,W=view.width=Math.max(1,Math.round(c.w*base.width)),H=view.height=Math.max(1,Math.round(c.h*base.height));
    ink.width=W;ink.height=H;
    x.save();if(canFilter)x.filter=FX[st.effect][1](st.amount);x.drawImage(base,c.x*base.width,c.y*base.height,c.w*base.width,c.h*base.height,0,0,W,H);x.restore();
    const d=ink.getContext('2d');d.lineCap=d.lineJoin='round';
    st.strokes.concat(stroke||[]).forEach(s=>{
      d.globalCompositeOperation=s.kind==='Eraser'?'destination-out':'source-over';d.globalAlpha=s.alpha;d.strokeStyle=s.color;d.lineWidth=s.size*W;
      d.beginPath();s.pts.forEach(([a,b],i)=>i?d.lineTo(a*W,b*H):d.moveTo(a*W,b*H));if(s.pts.length===1)d.lineTo(s.pts[0][0]*W+.1,s.pts[0][1]*H);d.stroke();
    });
    x.drawImage(ink,0,0);
    st.layers.forEach((l,i)=>{
      const [w,h]=box(l);x.save();x.translate(l.x*W,l.y*H);x.rotate(l.r);
      if(l.img)x.drawImage(l.img,-w/2,-h/2,w,h);
      else{if(l.bg){x.fillStyle=l.bg;x.fillRect(-w/2,-h/2,w,h)}x.fillStyle=l.color;x.textAlign='center';x.textBaseline='middle';x.fillText(l.text,0,0)}
      if(!clean&&i===sel){x.setLineDash([12,8]);x.lineWidth=Math.max(2,W/300);x.strokeStyle='#fff';x.strokeRect(-w/2,-h/2,w,h)}
      x.restore();
    });
  }
  function ratioRect(name){
    const c=st.crop;c.ratio=name;
    if(name==='Free')return;
    const image=base.width/base.height,r=name==='Original'?image:RATIOS[name];
    c.w=Math.min(1,r/image);c.h=Math.min(1,image/r);c.x=(1-c.w)/2;c.y=(1-c.h)/2;
  }
  const remember=()=>{past.push(copy(st));if(past.length>30)past.shift();future.length=0;dirty=true;bar()};
  const travel=(from,to)=>{if(!from.length)return;to.push(copy(st));st=from.pop();sel=null;renderBase();refresh()};
  const refresh=()=>{bar();draw();paint()};
  const select=name=>{if(name==='Crop'&&tool!=='Crop')cropStart=copy(st);tool=name;sel=null;query='';refresh()};

  const at=e=>{const r=view.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
  const hit=([a,b])=>{for(let i=st.layers.length-1;i>=0;i--){const l=st.layers[i],[w,h]=box(l),dx=(a-l.x)*view.width,dy=(b-l.y)*view.height,u=dx*Math.cos(l.r)+dy*Math.sin(l.r),v=dy*Math.cos(l.r)-dx*Math.sin(l.r);if(Math.abs(u)<w/2+20&&Math.abs(v)<h/2+20)return i}return null};
  const pair=()=>{const [a,b]=[...pointers.values()],dx=(b[0]-a[0])*view.width,dy=(b[1]-a[1])*view.height;return {d:Math.hypot(dx,dy)||1,a:Math.atan2(dy,dx)}};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  view.onpointerdown=e=>{
    view.setPointerCapture(e.pointerId);const p=at(e);pointers.set(e.pointerId,p);
    const two=pointers.size===2,c=st.crop;
    if(tool==='Crop'){
      if(two){gesture={...pair(),crop:{...c}};return}
      remember();const r=view.getBoundingClientRect(),tx=30/r.width,ty=30/r.height;
      const hx=Math.abs(p[0]-c.x)<tx?-1:Math.abs(p[0]-c.x-c.w)<tx?1:0,hy=Math.abs(p[1]-c.y)<ty?-1:Math.abs(p[1]-c.y-c.h)<ty?1:0;
      gesture={hx,hy,from:p,crop:{...c}};return;
    }
    if(tool==='Draw'){if(!two){remember();stroke={...brush,pts:[p]};paint()}return}
    if(two&&sel!==null){const l=st.layers[sel];gesture={...pair(),s:l.s,r:l.r};return}
    const was=sel;sel=hit(p);
    if(sel!==null){remember();const l=st.layers[sel];tool=l.img?'Stickers':l.emoji?'Emoji':'Text';draw()}else if(was!==null)draw();
    paint();
  };
  view.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const p=at(e);pointers.set(e.pointerId,p);
    if(tool==='Crop'){
      if(!gesture)return;
      const g=gesture.crop,c=st.crop;
      if(gesture.d&&pointers.size===2){
        /* spreading fingers zooms in, which makes the frame smaller around its centre */
        const k=clamp(gesture.d/pair().d,.15/Math.min(g.w,g.h),1/Math.max(g.w,g.h));
        c.w=g.w*k;c.h=g.h*k;c.x=clamp(g.x+(g.w-c.w)/2,0,1-c.w);c.y=clamp(g.y+(g.h-c.h)/2,0,1-c.h);
      }else if(gesture.from){
        const dx=p[0]-gesture.from[0],dy=p[1]-gesture.from[1],{hx,hy}=gesture;
        if(!hx&&!hy){c.x=clamp(g.x+dx,0,1-c.w);c.y=clamp(g.y+dy,0,1-c.h)}
        else{
          const maxW=hx<0?g.x+g.w:1-g.x,maxH=hy<0?g.y+g.h:1-g.y;
          let w=clamp(g.w+dx*hx,.1,maxW),h=clamp(g.h+dy*hy,.1,maxH);
          if(c.ratio!=='Free'){const k=g.w/g.h;if(hx)h=w/k;else w=h*k;const s=Math.min(1,maxW/w,maxH/h);w*=s;h*=s}
          c.w=w;c.h=h;c.x=hx<0?g.x+g.w-w:Math.min(g.x,1-w);c.y=hy<0?g.y+g.h-h:Math.min(g.y,1-h);
        }
      }
    }else if(stroke)stroke.pts.push(p);
    else if(gesture&&pointers.size===2){const n=pair(),l=st.layers[sel];l.s=Math.max(.03,gesture.s*n.d/gesture.d);l.r=gesture.r+n.a-gesture.a}
    else if(sel!==null&&tool!=='Draw'){st.layers[sel].x+=p[0]-old[0];st.layers[sel].y+=p[1]-old[1]}
    else return;
    paint();
  };
  view.onpointerup=view.onpointercancel=e=>{pointers.delete(e.pointerId);gesture=null;if(stroke){st.strokes.push(stroke);stroke=null}};

  const add=el2=>panel.appendChild(el2);
  const row=(...items)=>{const r=el('div','xe-row');r.append(...items);return add(r)};
  const grid=(cls)=>add(el('div','xe-grid'+(cls?' '+cls:'')));
  const chips=(names,current,pick)=>row(...names.map(n=>el('button',n===current?'on':'',n,()=>{pick(n);refresh()})));
  const slider=(label,min,max,value,set,format)=>{const i=el('input'),out=el('span','',format?format(value):'');i.type='range';i.min=min;i.max=max;i.step=(max-min)/200;i.value=value;i.onpointerdown=remember;i.oninput=()=>{set(+i.value);if(format)out.textContent=format(+i.value);paint()};row(el('span','',label),i,out)};
  const colors=(current,set)=>{const r=row(...COLORS.map(v=>{const b=el('button',v===current?'on':'','',()=>{set(v);refresh()});b.style.background=v;return b}));const own=el('input');own.type='color';own.value=current;own.onchange=()=>{set(own.value);refresh()};r.appendChild(own)};
  function place(layer){remember();st.layers.push({x:.5,y:.5,r:0,...layer});sel=st.layers.length-1;refresh()}
  function layerTools(){
    const l=st.layers[sel];if(!l)return;
    slider('Size',.03,l.img?1:.4,l.s,v=>l.s=v);slider('Rotate',-3.14,3.14,l.r,v=>l.r=v);
    row(el('button','','Duplicate',()=>place({...l,x:l.x+.05,y:l.y+.05})),el('button','','To front',()=>{remember();st.layers.push(...st.layers.splice(sel,1));sel=st.layers.length-1;paint()}),el('button','','Delete',()=>{remember();st.layers.splice(sel,1);sel=null;refresh()}));
  }
  function myStickers(target){
    const r=indexedDB.open('xt-stickers',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('s',{keyPath:'id'});
    r.onsuccess=()=>{const q=r.result.transaction('s').objectStore('s').getAll();q.onsuccess=()=>{
      const list=q.result.filter(s=>(s.name||'').toLowerCase().includes(query)).sort((a,b)=>b.used-a.used);
      target.textContent=list.length?'':query?'No matching stickers':'Stickers you create in chat appear here';
      list.forEach(s=>{const b=el('button'),i=el('img');i.src=URL.createObjectURL(s.blob);i.style.objectFit='contain';b.append(i,el('small','',s.name));b.onclick=async()=>place({img:await createImageBitmap(s.blob),s:.35});target.appendChild(b)});
    }};
  }
  function replace(){
    const input=el('input');input.type='file';input.accept='image/*';
    input.onchange=async()=>{const f=input.files[0];if(!f)return;try{const next=await open(f);img=next;source=f;st.crop=fresh().crop;past.length=future.length=0;dirty=true;renderBase();refresh()}catch(e){toast('That picture cannot be opened')}};
    input.click();
  }
  function draw(){
    panel.textContent='';
    if(!tool){const g=grid('four');Object.keys(TOOLS).filter(n=>n!=='Effects'||canFilter).forEach(n=>{const b=el('button','','',()=>n==='Gallery'?replace():select(n));b.innerHTML=svg(TOOLS[n])+'<span>'+n+'</span>';g.appendChild(b)});return}
    if(tool!=='Crop'){const head=el('div','xe-head');head.append(el('b','',tool),el('span','sp'));if(tool==='Effects')head.append(el('span','','Selected: '+st.effect));add(head)}
    const l=st.layers[sel];
    if(tool==='Text'){
      const input=el('input');input.type='text';input.maxLength=80;input.placeholder='Type your text';input.value=l&&!l.img&&!l.emoji?l.text:'';
      let first=true;
      input.oninput=()=>{const now=st.layers[sel];
        if(now&&!now.img&&!now.emoji){if(first)remember();first=false;st.layers[sel].text=input.value;paint()}
        else if(input.value){remember();first=false;st.layers.push({x:.5,y:.4,r:0,s:.08,text:input.value,color:'#ffffff',font:'sans-serif',bg:''});sel=st.layers.length-1;paint()}};
      add(input);
      if(l&&!l.img&&!l.emoji){
        const set=(k,v)=>{remember();st.layers[sel][k]=v};
        const fonts=grid();[['Classic','sans-serif'],['Serif','serif'],['Mono','monospace']].forEach(([n,f])=>{const b=el('button',l.font===f?'on':'',n,()=>{set('font',f);refresh()});b.style.fontFamily=f;fonts.appendChild(b)});
        chips(['No box','Dark box','Light box'],{'':'No box','#000a':'Dark box','#fffc':'Light box'}[l.bg],n=>set('bg',{'No box':'','Dark box':'#000a','Light box':'#fffc'}[n]));
        colors(l.color,v=>set('color',v));layerTools();
        row(el('button','','+ New text',()=>{sel=null;refresh()}));
      }
    }else if(tool==='Stickers'){
      const search=el('input');search.type='text';search.placeholder='Search your stickers';search.value=query;add(search);
      chips(['Yours','Time & date'],tab,n=>tab=n);
      const g=grid();
      if(tab==='Yours'){myStickers(g);search.oninput=()=>{query=search.value.toLowerCase();myStickers(g)}}
      else{search.hidden=true;const now=new Date();[now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),now.toLocaleDateString([],{day:'numeric',month:'short'}),now.toLocaleDateString([],{weekday:'long'})].forEach(t=>g.appendChild(el('button','',t,()=>place({text:t,emoji:true,s:.08,color:'#fff',bg:'#000a'}))))}
      layerTools();
    }else if(tool==='Emoji'){
      const g=grid('four');['😂','😍','🔥','❤️','👍','🎉','😎','🥲','✨','💯','👀','📍'].forEach(m=>g.appendChild(el('button','',m,()=>place({text:m,emoji:true,s:.18,color:'#fff'}))));
      layerTools();
    }else if(tool==='Draw'){
      const g=grid('four');['Pen','Marker','Highlighter','Eraser'].forEach(k=>g.appendChild(el('button',brush.kind===k?'on':'',k,()=>{brush.kind=k;brush.alpha=k==='Highlighter'?.4:1;brush.size={Pen:.012,Marker:.03,Highlighter:.05,Eraser:.05}[k];draw()})));
      colors(brush.color,v=>brush.color=v);
      slider('Size',.004,.08,brush.size,v=>brush.size=v);slider('Opacity',.1,1,brush.alpha,v=>brush.alpha=v,v=>Math.round(v*100)+'%');
    }else if(tool==='Effects'){
      add(el('small','','Choose an effect · Preview before applying'));
      const small=el('canvas');small.width=120;small.height=Math.max(1,Math.round(120*base.height/base.width));
      const g=grid();Object.entries(FX).forEach(([name,[about,filter]])=>{
        const s=small.getContext('2d');s.filter=filter(.75);s.drawImage(base,0,0,small.width,small.height);
        const b=el('button',st.effect===name?'on':'','',()=>{remember();st.effect=name;refresh()}),i=el('img');i.src=small.toDataURL('image/jpeg',.7);b.append(i,el('b','',name),el('small','',about));g.appendChild(b)});
      if(st.effect!=='Normal')slider('Intensity',.05,1,st.amount,v=>st.amount=v,v=>Math.round(v*100)+'%');
    }else if(tool==='Crop'){
      const c=st.crop,change=fn=>{remember();fn();renderBase();ratioRect(c.ratio==='Free'?'Original':c.ratio);if(c.ratio==='Original'&&wasFree)c.ratio='Free';refresh()};
      const wasFree=c.ratio==='Free';
      chips(Object.keys(RATIOS),c.ratio,n=>{remember();ratioRect(n)});
      const angle=el('input'),label=el('span','',c.angle+'°');angle.type='range';angle.min=-45;angle.max=45;angle.step=1;angle.value=c.angle;angle.onpointerdown=remember;
      angle.oninput=()=>{st.crop.angle=+angle.value;label.textContent=angle.value+'°';renderBase();paint()};
      row(el('span','','Straighten'),angle,label);
      row(el('button','','⟲ Left',()=>change(()=>st.crop.turn=(st.crop.turn+3)%4)),el('button','','⟳ Right',()=>change(()=>st.crop.turn=(st.crop.turn+1)%4)),el('button','','⇋ Flip',()=>change(()=>st.crop.fx=!st.crop.fx)),el('button','','⇵ Flip',()=>change(()=>st.crop.fy=!st.crop.fy)));
      row(el('button','on','Crop'),...(canFilter?[el('button','','Filters',()=>select('Effects'))]:[]),el('button','','Draw',()=>select('Draw')));
      return;
    }
    const end=el('div','xe-head');end.append(el('span','sp'),el('button','go','Done',()=>select('')));add(end);
  }
  const close=()=>{root.remove();css.remove();window.visualViewport&&visualViewport.removeEventListener('resize',fit)};
  function bar(){
    top.textContent='';
    if(tool==='Crop'){
      top.append(el('button','','✕',()=>{st=cropStart;tool='';renderBase();refresh()}),el('span','sp'),el('button','go','✓ Apply',()=>select('')));
      return;
    }
    const u=el('button','','↶',()=>travel(past,future)),r=el('button','','↷',()=>travel(future,past));u.disabled=!past.length;r.disabled=!future.length;
    top.append(el('button','','✕',()=>{if(!dirty||confirm('Discard your edits?'))close()}),el('span','sp'),u,r,el('button','go','Next →',()=>{
      sel=null;paint(true);
      view.toBlob(b=>{if(!b)return toast('Could not save your edits');const out=new File([b],'story.jpg',{type:'image/jpeg'});out.xt={file:source,state:copy(st)};close();done(out)},'image/jpeg',.92);
    }));
  }
  stage.append(view);root.append(top,stage,panel);document.head.appendChild(css);document.body.appendChild(root);
  window.visualViewport&&visualViewport.addEventListener('resize',fit);
  fit();renderBase();refresh();
};
