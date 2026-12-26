/* Group chat design. Loaded after messaging-ux.js. */
(()=>{
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
const svg=d=>"<svg width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>"+d+"</svg>";
const gift="<rect x='3' y='8' width='18' height='4' rx='1'/><path d='M12 8v13M5 12v9h14v-9M12 8C9 8 7 7 7 5s3-3 5 3c2-6 5-5 5-3s-2 3-5 3'/>";
const giftUrl='url("data:image/svg+xml,'+encodeURIComponent(svg(gift).replace('<svg ',"<svg xmlns='http://www.w3.org/2000/svg' ").replace('currentColor','#6ee7a0'))+'")';
document.head.appendChild(el('style','',`
#xtquick,#xtginfo{display:none!important}
.xtm img{display:none!important}
.xtm b:before{content:'';display:block;width:48px;height:48px;margin:2px auto 8px;background:${giftUrl} center/contain no-repeat}
.xtm .xtm-eye+b:before{display:none}
.xtm em,.btn,.sc,.fol,.xs-row span,.xs-seg{border-radius:10px!important}
.xs .xs-body .xs-grid{grid-template-columns:repeat(2,1fr)}
#xtplus{flex:none;width:40px;height:48px;border:0;background:none;color:#fff;cursor:pointer}
#xtsheet{position:fixed;inset:0;z-index:9000;background:#0008;display:flex;align-items:flex-end}
#xtsheet>div{width:100%;background:#263246;color:#fff;border-radius:18px 18px 0 0;padding:14px 10px calc(18px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
#xtsheet b{grid-column:1/-1;padding-left:6px}
#xtsheet button{border:0;background:none;color:inherit;font:inherit;font-size:13px;cursor:pointer}
#xtsheet i{display:flex;width:52px;height:52px;margin:0 auto 6px;border-radius:50%;background:#40536b;align-items:center;justify-content:center}
#xtgi{display:flex;flex-direction:column}
#xtgi .card,#xtci .card{border-radius:12px!important}
#xtgi [data-h]:before{content:attr(data-h);display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.65;margin-bottom:8px}`));

const conv=()=>(window.xtChatConv&&xtChatConv())||null;
const fab=l=>{const b=document.querySelector('button[aria-label="'+l+'"]');b?b.click():toast('Still loading. Try again')};
function pick(accept,capture){const i=el('input');i.type='file';if(accept)i.accept=accept;if(capture)i.capture=capture;i.onchange=()=>i.files[0]&&attachMsgFile(i.files[0]);i.click()}
function sheet(){
  const c=conv(),o=el('div'),box=el('div');o.id='xtsheet';box.appendChild(el('b','','Create'));
  const items=[
    ['Gallery',"<rect x='3' y='3' width='18' height='18' rx='2'/><circle cx='9' cy='9' r='2'/><path d='M21 15l-5-5L5 21'/>",()=>pick('image/*,video/*')],
    ['Camera',"<path d='M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z'/><circle cx='12' cy='13' r='3'/>",()=>pick('image/*','environment')],
    ['Document',"<path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><path d='M14 2v6h6'/>",()=>pick('')],
    ['Xdrop',gift,()=>fab('Send an XDrop')],
    ['View Once',"<path d='M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z'/><circle cx='12' cy='12' r='3'/>",()=>fab('Send view once')]];
  if(c)items.push(['Poll',"<path d='M6 20v-6M12 20V4M18 20V10'/>",()=>openS('GroupPolls',0,c)],
    ['Anonymous',"<circle cx='10' cy='8' r='4'/><path d='M3 21c0-4 3-6 7-6 2 0 3 .400 4 1M16 15l5 5M21 15l-5 5'/>",()=>openS('GroupAnon',0,c)]);
  items.forEach(([name,d,run])=>{const b=el('button'),i=el('i');b.type='button';i.innerHTML=svg(d);b.append(i,name);b.onclick=()=>{o.remove();run()};box.appendChild(b)});
  o.onclick=e=>{if(e.target===o)o.remove()};addEventListener('hashchange',()=>o.remove(),{once:true});
  o.appendChild(box);document.body.appendChild(o);
}

/* Group info and Chat Info are one page */
const infoKey=Object.keys(S).find(k=>/^chat_?info$/i.test(k)),group=S.GroupInfo;
if(infoKey&&group){
  const chat=S[infoKey],go=window.openS;
  window.openS=function(name,...a){
    if(name===infoKey&&conv())return go.call(this,'GroupInfo',0,conv());
    return go.call(this,name,...a);
  };
  S.GroupInfo=c=>{
    const here=window.xtChatConv&&window.xtGroup&&window.xtGroup.title===CN;
    return group(c)+(here?"<div id='xtci'>"+chat()+"</div>":'');
  };
}

const ORDER={Tagging:['Permissions',2],'Anonymous posts':['Permissions',3],Polls:['Permissions',4],'Group calls':['Communication',5],Stickers:['Communication',6],'View once':['Communication',7],'Media history':['Communication',8],'Group wallet':['Group wallet',9],'Group wallet alerts':['Group wallet',10],'Group status':['Content',11],'Add friends':['Members',12],Members:['Members',13]};
function arrange(){
  const box=$('xtgi');if(!box)return;
  const done={};
  [...box.children].map(n=>{const b=n.querySelector('b'),o=b&&ORDER[b.textContent.trim()];n.style.order=o?o[1]:n.id==='xtgs'?1:0;return [n,o]})
    .filter(x=>x[1]).sort((a,b)=>a[1][1]-b[1][1]).forEach(([n,o])=>{if(done[o[0]])delete n.dataset.h;else{done[o[0]]=1;if(n.dataset.h!==o[0])n.dataset.h=o[0]}});
  const ci=$('xtci');if(!ci)return;
  const top=ci.querySelector('.card');if(top&&top.textContent.trim()===CN)top.style.display='none';
  ci.querySelectorAll('button,.sc').forEach(b=>{if(/^(view profile|block user)$/i.test(b.textContent.trim()))b.style.display='none'});
}

setInterval(()=>{
  const bar=document.querySelector('.cmpz[data-wa]');
  if(bar&&!$('xtplus')){
    const p=el('button');p.id='xtplus';p.type='button';p.setAttribute('aria-label','Create');p.innerHTML=svg("<path d='M12 5v14M5 12h14'/>");p.onclick=sheet;bar.prepend(p);
    const cam=bar.querySelector('.xtpill').children[3];if(cam)cam.style.display='none';
  }
  /* one group picture: the story ring replaces it on the left */
  const ring=$('xtgsh'),head=ring&&ring.closest('.chd'),name=head&&head.querySelector('.m');
  if(name){
    if(ring.nextElementSibling!==name)head.insertBefore(ring,name);
    ring.style.margin='0';name.style.flex='1';
    head.querySelectorAll('.av').forEach(a=>a.style.display='none');
  }
  arrange();
},300);
})();
