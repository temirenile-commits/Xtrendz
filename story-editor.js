/* Xtrendz story studio: full-screen canvas, tool rail, one contextual panel at a time.
   The result keeps the original photo and edit state (file.xt), so it can be re-edited without stacking. */
window.xtEdit=async function(file,done){
  const source=file.xt?file.xt.file:file;
  let img;try{img=await createImageBitmap(source,{imageOrientation:'from-image'})}catch(e){return toast('This picture cannot be edited')}
  let st=file.xt?structuredCopy(file.xt.state):{crop:{ratio:0,zoom:1,dx:0,dy:0,turn:0,flip:false},layers:[],strokes:[],filter:'none'};
  function structuredCopy(s){return {crop:{...s.crop},layers:s.layers.map(l=>({...l})),strokes:s.strokes.slice(),filter:s.filter}}
  const past=[],future=[],pointers=new Map();
  let tool='',sel=null,stroke=null,gesture=null,dirty=false;
  const brush={kind:'Pen',color:'#ffffff',size:.012,alpha:1};
  const el=(tag,cls,text,fn)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(fn)e.onclick=fn;return e};
  const css=el('style','',`
.xe{position:fixed;left:0;right:0;top:0;z-index:99999;background:#000;color:#fff;display:flex;flex-direction:column;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);box-sizing:border-box}
.xe button{font:inherit;color:#fff;background:#222a;border:0;border-radius:22px;min-height:44px;min-width:44px;padding:0 14px;cursor:pointer;white-space:nowrap}
.xe button.on{background:#fff;color:#000}.xe button:disabled{opacity:.35}
.xe-top{display:flex;gap:8px;padding:6px 10px;align-items:center}.xe-top .sp{flex:1}
.xe-stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center}
.xe-stage canvas{max-width:100%;max-height:100%;border-radius:14px;touch-action:none}
.xe-rail{position:absolute;right:8px;top:8px;bottom:8px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;align-items:flex-end;scrollbar-width:none}
.xe-panel{flex:none;max-height:34vh;overflow-y:auto;padding:6px 10px;background:#111}
.xe-row{display:flex;gap:8px;overflow-x:auto;padding:4px 0;align-items:center;flex:none}
.xe-row label{font-size:12px;color:#bbb;min-width:52px}.xe-row input[type=range]{flex:1;min-width:0}
.xe input[type=text]{width:100%;box-sizing:border-box;background:#222;color:#fff;border:0;border-radius:12px;padding:12px;font-size:16px}`);
  const root=el('div','xe'),top=el('div','xe-top'),stage=el('div','xe-stage'),rail=el('div','xe-rail'),panel=el('div','xe-panel'),view=el('canvas'),ink=el('canvas');
  const x=view.getContext('2d');
  const fit=()=>root.style.height=(window.visualViewport?visualViewport.height:innerHeight)+'px';

  function size(){
    const c=st.crop,w=c.turn%2?img.height:img.width,h=c.turn%2?img.width:img.height,ratio=c.ratio||w/h;
    const long=Math.min(1440,Math.max(w,h));
    view.width=ink.width=Math.round(ratio>=1?long:long*ratio);view.height=ink.height=Math.round(ratio>=1?long/ratio:long);
  }
  function box(l){
    const px=l.s*view.width;
    if(l.img)return [px,px*l.img.height/l.img.width];
    x.font=`${l.italic?'italic ':''}bold ${px}px ${l.font||'sans-serif'}`;
    return [x.measureText(l.text||' ').width+px*.5,px*1.35];
  }
  function paint(clean){
    const c=st.crop,W=view.width,H=view.height,rw=c.turn%2?img.height:img.width,rh=c.turn%2?img.width:img.height;
    const k=Math.max(W/rw,H/rh)*c.zoom;
    x.clearRect(0,0,W,H);x.save();x.filter=st.filter;
    x.translate(W/2+c.dx*W,H/2+c.dy*H);x.scale(c.flip?-k:k,k);x.rotate(c.turn*Math.PI/2);x.drawImage(img,-img.width/2,-img.height/2);x.restore();
    const d=ink.getContext('2d');d.clearRect(0,0,W,H);d.lineCap=d.lineJoin='round';
    st.strokes.concat(stroke||[]).forEach(s=>{
      d.globalCompositeOperation=s.kind==='Eraser'?'destination-out':'source-over';d.globalAlpha=s.alpha;d.strokeStyle=s.color;d.lineWidth=s.size*W;
      d.beginPath();s.pts.forEach(([a,b],i)=>i?d.lineTo(a*W,b*H):d.moveTo(a*W,b*H));if(s.pts.length===1)d.lineTo(s.pts[0][0]*W+.1,s.pts[0][1]*H);d.stroke();
    });
    x.drawImage(ink,0,0);
    st.layers.forEach((l,i)=>{
      const [w,h]=box(l);x.save();x.translate(l.x*W,l.y*H);x.rotate(l.r);
      if(l.img)x.drawImage(l.img,-w/2,-h/2,w,h);
      else{
        if(l.bg){x.fillStyle=l.bg;x.fillRect(-w/2,-h/2,w,h)}
        x.fillStyle=l.color;x.textAlign='center';x.textBaseline='middle';x.fillText(l.text,0,0);
      }
      if(!clean&&i===sel){x.setLineDash([12,8]);x.lineWidth=Math.max(2,W/300);x.strokeStyle='#fff';x.strokeRect(-w/2,-h/2,w,h)}
      x.restore();
    });
  }
  const remember=()=>{past.push(structuredCopy(st));if(past.length>30)past.shift();future.length=0;dirty=true;bar()};
  const travel=(from,to)=>{if(!from.length)return;to.push(structuredCopy(st));st=from.pop();sel=null;size();paint();bar();draw()};

  const at=e=>{const r=view.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
  const hit=([a,b])=>{for(let i=st.layers.length-1;i>=0;i--){const l=st.layers[i],[w,h]=box(l),dx=(a-l.x)*view.width,dy=(b-l.y)*view.height,u=dx*Math.cos(l.r)+dy*Math.sin(l.r),v=dy*Math.cos(l.r)-dx*Math.sin(l.r);if(Math.abs(u)<w/2+20&&Math.abs(v)<h/2+20)return i}return null};
  const pair=()=>{const [a,b]=[...pointers.values()],dx=(b[0]-a[0])*view.width,dy=(b[1]-a[1])*view.height;return {d:Math.hypot(dx,dy),a:Math.atan2(dy,dx)}};
  view.onpointerdown=e=>{
    view.setPointerCapture(e.pointerId);const p=at(e);pointers.set(e.pointerId,p);
    if(tool==='Draw'){if(pointers.size===1){remember();stroke={...brush,pts:[p]};paint()}return}
    if(pointers.size===2&&sel!==null){const l=st.layers[sel];gesture={...pair(),s:l.s,r:l.r};return}
    if(tool!=='Crop'){const was=sel;sel=hit(p);if(sel!==null||was!==null){if(sel!==null)remember();tool=sel===null?'':st.layers[sel].img||st.layers[sel].emoji?'Stickers':'Text';draw()}}
    else remember();
    paint();
  };
  view.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const p=at(e);pointers.set(e.pointerId,p);
    if(stroke)stroke.pts.push(p);
    else if(gesture&&pointers.size===2){const n=pair(),l=st.layers[sel];l.s=Math.max(.03,gesture.s*n.d/gesture.d);l.r=gesture.r+n.a-gesture.a}
    else if(tool==='Crop'){st.crop.dx+=p[0]-old[0];st.crop.dy+=p[1]-old[1]}
    else if(sel!==null){st.layers[sel].x+=p[0]-old[0];st.layers[sel].y+=p[1]-old[1]}
    else return;
    paint();
  };
  view.onpointerup=view.onpointercancel=e=>{pointers.delete(e.pointerId);gesture=null;if(stroke){st.strokes.push(stroke);stroke=null}};

  const row=(...items)=>{const r=el('div','xe-row');r.append(...items);panel.appendChild(r);return r};
  const chips=(list,current,pick)=>row(...list.map(([label,value])=>el('button',value===current?'on':'',label,()=>{pick(value);paint();draw()})));
  const slider=(label,min,max,value,set)=>{const i=el('input');i.type='range';i.min=min;i.max=max;i.step=(max-min)/100;i.value=value;i.onpointerdown=remember;i.oninput=()=>{set(+i.value);paint()};row(el('label','',label),i)};
  const colors=(current,set)=>{const c=chips(['#ffffff','#000000','#ff3b30','#ffcc00','#34c759','#0a84ff','#af52de'].map(v=>['',v]),current,set);[...c.children].forEach((b,i)=>b.style.background=['#fff','#000','#ff3b30','#ffcc00','#34c759','#0a84ff','#af52de'][i]);const own=el('input');own.type='color';own.value=current;own.onchange=()=>{set(own.value);paint()};c.appendChild(own)};
  function add(layer){remember();st.layers.push({x:.5,y:.5,r:0,...layer});sel=st.layers.length-1;paint();draw()}
  function custom(){
    const r=indexedDB.open('xt-stickers',1),target=row();
    r.onupgradeneeded=()=>r.result.createObjectStore('s',{keyPath:'id'});
    r.onsuccess=()=>{const q=r.result.transaction('s').objectStore('s').getAll();q.onsuccess=()=>{
      if(!q.result.length)target.textContent='Stickers you create in chat appear here';
      q.result.sort((a,b)=>b.used-a.used).forEach(s=>{const b=el('button'),i=el('img');i.src=URL.createObjectURL(s.blob);i.style.height='40px';b.appendChild(i);b.onclick=async()=>add({img:await createImageBitmap(s.blob),s:.35});target.appendChild(b)});
    }};
  }
  function layerTools(){
    const l=st.layers[sel];if(!l)return;
    slider('Size',.03,l.img?1:.3,l.s,v=>l.s=v);slider('Rotate',-3.14,3.14,l.r,v=>l.r=v);
    row(el('button','','Duplicate',()=>add({...l,x:l.x+.05,y:l.y+.05})),
      el('button','','To front',()=>{remember();st.layers.push(...st.layers.splice(sel,1));sel=st.layers.length-1;paint()}),
      el('button','','Delete',()=>{remember();st.layers.splice(sel,1);sel=null;paint();draw()}));
  }
  function draw(){
    panel.textContent='';panel.hidden=!tool;rail.hidden=!!tool;
    if(!tool)return;
    row(el('b','',tool),el('span','sp'),el('button','on','Done',()=>{tool='';sel=null;paint();draw()})).firstChild.style.flex='1';
    const l=st.layers[sel];
    if(tool==='Text'){
      const input=el('input');input.type='text';input.maxLength=80;input.placeholder='Type your text';input.value=l&&!l.img&&!l.emoji?l.text:'';
      let fresh=true;
      input.oninput=()=>{
        const now=st.layers[sel];
        if(now&&!now.img&&!now.emoji){if(fresh)remember();fresh=false;st.layers[sel].text=input.value;paint()}
        else if(input.value){remember();fresh=false;st.layers.push({x:.5,y:.4,r:0,s:.08,text:input.value,color:'#ffffff',font:'sans-serif',bg:''});sel=st.layers.length-1;paint()}
      };
      panel.appendChild(input);
      row(el('button','','+ New text',()=>{sel=null;paint();draw()}));
      if(l&&!l.img&&!l.emoji){
        const set=(key,v)=>{remember();st.layers[sel][key]=v};
        chips([['Classic','sans-serif'],['Serif','serif'],['Mono','monospace'],['Script','cursive']],l.font,v=>set('font',v));
        chips([['No box',''],['Dark box','#000a'],['Light box','#fffc'],['Red box','#ff3b30']],l.bg,v=>set('bg',v));
        row(el('button',l.italic?'on':'','Italic',()=>{set('italic',!st.layers[sel].italic);paint();draw()}));
        colors(l.color,v=>set('color',v));layerTools();
      }else input.focus();
    }else if(tool==='Stickers'){
      const now=new Date();
      row(...['😂','😍','🔥','❤️','👍','🎉','😎','🥲','✨','💯','👀','📍'].map(m=>el('button','',m,()=>add({text:m,emoji:true,s:.18,color:'#fff'}))));
      row(...[now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),now.toLocaleDateString([],{day:'numeric',month:'short'})].map(t=>el('button','',t,()=>add({text:t,emoji:true,s:.08,color:'#fff',bg:'#000a'}))));
      custom();layerTools();
    }else if(tool==='Draw'){
      chips(['Pen','Marker','Highlighter','Eraser'].map(k=>[k,k]),brush.kind,k=>{brush.kind=k;brush.alpha=k==='Highlighter'?.4:1;brush.size={Pen:.012,Marker:.03,Highlighter:.05,Eraser:.05}[k]});
      colors(brush.color,v=>brush.color=v);
      slider('Size',.004,.08,brush.size,v=>brush.size=v);slider('Opacity',.1,1,brush.alpha,v=>brush.alpha=v);
    }else if(tool==='Crop'){
      const c=st.crop,change=fn=>{remember();fn();size()};
      chips([['Original',0],['Square',1],['Portrait',9/16],['4:5',4/5],['Landscape',16/9]],c.ratio,v=>change(()=>{st.crop.ratio=v;st.crop.dx=st.crop.dy=0}));
      slider('Zoom',1,3,c.zoom,v=>st.crop.zoom=v);
      row(el('button','','Rotate',()=>{change(()=>st.crop.turn=(st.crop.turn+1)%4);paint()}),el('button','','Flip',()=>{change(()=>st.crop.flip=!st.crop.flip);paint()}));
    }else if(tool==='Effects')chips([['Normal','none'],['Mono','grayscale(1)'],['Warm','sepia(.45)'],['Vivid','saturate(1.7)'],['Bright','brightness(1.2)'],['Contrast','contrast(1.3)']],st.filter,v=>{remember();st.filter=v});
  }
  const close=()=>{root.remove();css.remove();window.visualViewport&&visualViewport.removeEventListener('resize',fit)};
  const leave=()=>{if(!dirty||confirm('Discard your edits?'))close()};
  function bar(){
    top.textContent='';
    const u=el('button','','↶',()=>travel(past,future)),r=el('button','','↷',()=>travel(future,past));u.disabled=!past.length;r.disabled=!future.length;
    top.append(el('button','','✕',leave),el('span','sp'),u,r,el('button','on','Next →',()=>{
      sel=null;paint(true);
      view.toBlob(b=>{if(!b)return toast('Could not save your edits');const out=new File([b],'story.jpg',{type:'image/jpeg'});out.xt={file:source,state:structuredCopy(st)};close();done(out)},'image/jpeg',.92);
    }));
  }
  const tools=[['Text','Aa'],['Stickers','☺'],['Draw','✎'],['Crop','⌗']];
  if('filter' in x)tools.push(['Effects','✨']);
  tools.forEach(([name,icon])=>rail.appendChild(el('button','',name+'  '+icon,()=>{tool=name;sel=null;paint();draw()})));
  /* custom sticker pictures cannot be copied between edits as text, so the same objects are reused */
  stage.append(view,rail);root.append(top,stage,panel);document.head.appendChild(css);document.body.appendChild(root);
  window.visualViewport&&visualViewport.addEventListener('resize',fit);
  fit();size();bar();draw();paint();
};
