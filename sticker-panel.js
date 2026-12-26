/* One panel for emoji, stickers and GIFs, under the composer. */
(()=>{
const el=(t,c,x,f)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;if(f)n.onclick=f;if(t==='button')n.type='button';return n};
const svg=d=>"<svg width='21' height='21' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>"+d+"</svg>";
const flags='ZW ZM ZA YT YE XK WS WF VU VN VI VG VE VC VA UZ UY US UN UM UG UA TZ TW TV TT TR TO TN TM TL TK TJ TH TG TF TD TC TA SZ SY SX SV ST SS SR SO SN SM SK SJ SI SH SG SE SD SC AD AE AF AG AL AM AQ AO BB BA BL BM BW BT BS BI AX AW BR AU BG BQ AT BO AS BD AR';
const E=[['😀','Smileys','😀😃😄😁😆😅😂🤣😭😉😗😙😚😘🥰😍🤩🥳🫠🙃🙂🥲🥹😊☺️😌😏🤤😋😛😝😜🤪😔🥺😬😑😐😶🫥🤐🫡🤔🤫🫢🤭🥱🤗🫣😱🤨🧐😒🙄😤😠😡🤬😞😓😟😥😢☹️🙁🫤😕😰😨😧😦😮😯😲😳🤯😖😣😩😫😵🫨🥵🥴🥶🤢🤮😴😪🤧🤒🤕😷🤥🤠😇🤑🤓😎🥸🤡💩😈👿👻💀☠️🤖👹👺👽👾😺😸😹😻😼😽🙀😿😾🙈🙉🙊'],
['❤️','Hearts and effects','❤️🧡💛💚🩵💙💜🤎🖤🩶🤍🩷💘💝💖💗💓💞💕💌💟♥️❣️❤️‍🩹💔❤️‍🔥💋💫⭐🌟✨⚡💥💢💨💤🔥💯🎉🎊💦'],
['👋','Hands and body','💪👏👍👎🫶🙌👐🤲🤜🤛✊👊🫳🫴🫱🫲👋🤚🖐️✋🖖🤟🤘✌️🤞🫰🤙🤌🤏👌🫵👉👈☝️👆👇🖕✍️🤳🙏💅🤝🧠🫀🫁🦷🦴👀👁️👄🫦👅👃👂🦻🦶🦵🦿🦾'],
['🧑','People','🫂👥👤🗣️👣🙇🙋💁🙆🙅🤷🤦🙍🙎🧎💆💇🧖🛀🛌🧘🧍🤸🚶🏃⛹️🤾🚴🚵🧗🏋️🤼🤹🏌️🏇🤺⛷️🏂🏄🚣🏊🤽🧜🧚🧞🧝🧙🧛🧟🧌🦸🦹🥷💂🫅🤵👰👷👮🕵️👳🧕👲👼👶🧒🧑🧓👱🧔🕴️💃🕺👯👭👬👫💏💑🫄🤱'],
['🐶','Animals','🐺🐶🐱🐯🦁🐵🐻🐨🐼🐹🐭🐰🦊🐮🐉🦎🐲🐴🦄🐗🐽🐷🦖🦕🐢🐊🐍🐸🐇🐁🐀🐎🐖🐕🐩🐈🐄🐂🐃🦬🐏🐑🐐🦌🦙🐆🦒🦛🦏🐘🦓🦘🦥🐅🐒🦍🐪🐫🐿️🦫🦝🦨🦡🦔🦦🐦🐓🐔🐣🐥🦅🦉🦜🕊️🦆🦢🦩🦚🦃🐧🦭🦈🐬🐋🐳🐟🐠🐡🫧🪸🪼🐙🦑🦀🦞🦐🦂🕷️🕸️🐌🐚🐜🦗🪲🦟🦠🐾🪱🐛🦋🐞🐝🪰🪳'],
['🌻','Nature','💐🌹🥀🌺🌷🪷🌸💮🏵️🌻🌼🍂🍁🍄🌾🌿🌱🌲🌳🌴🌵🪴🍀☘️🍃🪵🪨🛸⛰️🏔️☃️⛄🏖️🏝️🌄🌅🏞️🏜️🌋🌡️🌊🌬️❄️🌀🌪️☔🌈💧🌤️⛅🌥️🌦️⛈️🌩️🌧️🌨️☁️☀️🌞🌝🌚🌜🌛🌙🌌🌠🌫️🌏🌎🌍🪐🕳️☄️🌑🌒🌓🌔🌕🌖🌗'],
['♻️','Symbols','◽🔲▪️◾◼️🔳➗➰➿〰️®️™️🔘➖✖️🎶🎵🎼🆔♾️🕎🔯✡️☦️✝️☪️☯️☮️☸️🕉️🛐⚛️🛅⚕️🛄🛃🛂🚰🚮🛗🚼🔷🔹🏧Ⓜ️🚻🚹🚺♿'],
['🏳️','Flags',flags.split(' ').map(c=>String.fromCodePoint(...[...c].map(l=>127397+l.charCodeAt(0)))).join('')]];
const split=s=>[...new Set([...new Intl.Segmenter().segment(s)].map(x=>x.segment))];
document.head.appendChild(el('style','',`
#xtp{flex:none;height:42vh;min-height:240px;max-height:70vh;display:flex;flex-direction:column;background:#141a22;color:#cfd5da}
#xtp button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;border-radius:8px;padding:6px}
#xtp .on{background:#34404f}
#xtp .h{width:40px;height:4px;border-radius:2px;background:#8a9196;margin:4px auto;flex:none;padding:0;touch-action:none;border-top:8px solid #141a22;box-sizing:content-box}
#xtp .r{display:flex;align-items:center;gap:4px;padding:2px 8px;flex:none;overflow-x:auto}
#xtp .r>button{flex:1 0 auto;min-width:38px}
#xtp .b{flex:1;min-height:0;overflow-y:auto;padding:4px 8px}
#xtp .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(40px,1fr))}
#xtp .g button{font-size:26px;padding:4px 0}
#xtp .s{grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:4px}
#xtp img{width:100%;aspect-ratio:1;object-fit:contain}
#xtp input{margin:2px 10px;padding:8px 10px;border:0;border-radius:8px;background:#222b36;color:#fff;flex:none}`));
const load=(k)=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return []}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const old=window.epT;
let p=null,mode='sticker',pack='recent',q='',searching=false,list=null,gif=null;
function close(back){if(!p)return;p.remove();p=null;if(!back&&history.state&&history.state.xtp)history.back()}
addEventListener('popstate',()=>close(true));addEventListener('hashchange',()=>close(true));
document.addEventListener('focusin',e=>{if(e.target.id==='cIx')close()});
async function send(src,name){const b=await (await fetch(src)).blob();attachMsgFile(new File([b],name+'-'+Date.now()+'.'+b.type.split('/')[1],{type:b.type}));close()}
function emoji(m){const t=$('cIx');if(!t)return;t.setRangeText(m,t.selectionStart,t.selectionEnd,'end');t.dispatchEvent(new Event('input',{bubbles:true}));keep('xtEmo',[m,...load('xtEmo').filter(x=>x!==m)].slice(0,24))}
function stickers(body){
  if(!list){body.textContent='Loading stickers...';XDB.rest('stickers?select=id,pack,name,image&order=created_at.desc&limit=300').then(r=>{list=r;draw()}).catch(()=>{body.textContent='Could not load stickers'});return}
  const fav=load('xtFav'),rec=load('xtRec');
  let rows=q?list.filter(s=>(s.name+' '+s.pack).toLowerCase().includes(q)):pack==='recent'?rec.map(i=>list.find(s=>s.id===i)).filter(Boolean):pack==='fav'?list.filter(s=>fav.includes(s.id)):list.filter(s=>s.pack===pack);
  if(pack==='recent'&&!q&&!rows.length)rows=list;
  const g=el('div','g s');
  rows.forEach(s=>{const b=el('button'),i=el('img');i.src=s.image;i.alt=s.name;b.appendChild(i);
    b.onclick=()=>{keep('xtRec',[s.id,...rec.filter(x=>x!==s.id)].slice(0,30));send(s.image,'sticker').catch(()=>toast('Could not send'))};
    b.oncontextmenu=e=>{e.preventDefault();const on=fav.includes(s.id);keep('xtFav',on?fav.filter(x=>x!==s.id):[...fav,s.id]);toast(on?'Removed from favourites':'Added to favourites');draw()};
    g.appendChild(b)});
  body.textContent=rows.length?'':'No stickers here yet';body.appendChild(g);
}
function draw(){
  if(!p)return;p.textContent='';
  const handle=el('button','h'),top=el('div','r'),body=el('div','b'),foot=el('div','r');
  handle.setAttribute('aria-label','Resize panel');
  handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);handle.onpointermove=m=>{p.style.height=(innerHeight-m.clientY)+'px'};handle.onpointerup=()=>handle.onpointermove=null};
  const icon=(d,on,run,label)=>{const b=el('button',on?'on':'',null,run);b.innerHTML=svg(d);b.setAttribute('aria-label',label);top.appendChild(b)};
  const go=m=>()=>{mode=m;q='';searching=false;draw()};
  icon("<circle cx='11' cy='11' r='7'/><path d='M20 20l-4-4'/>",searching,()=>{if(mode!=='sticker')return toast('Search works for stickers');searching=!searching;q='';draw()},'Search');
  icon("<circle cx='12' cy='12' r='9'/><path d='M8 14q4 4 8 0M9 9h.01M15 9h.01'/>",mode==='emoji',go('emoji'),'Emoji');
  icon("<path d='M14 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9z'/><path d='M14 3v7h7M8 15q3 3 6 0'/>",mode==='sticker',go('sticker'),'Stickers');
  icon("<rect x='3' y='3' width='18' height='18' rx='2'/><circle cx='9' cy='9' r='2'/><path d='M21 15l-5-5L5 21'/>",mode==='gif',go('gif'),'GIFs');
  top.appendChild(el('button','','Manage',()=>{close(true);old()}));
  p.append(handle,top);
  if(searching){const i=el('input');i.placeholder='Search stickers';i.value=q;i.oninput=()=>{q=i.value.toLowerCase();stickers(body)};p.appendChild(i)}
  if(mode==='emoji'){
    const section=(title,items)=>{if(!items.length)return null;const h=el('small','',title),g=el('div','g');items.forEach(m=>g.appendChild(el('button','',m,()=>emoji(m))));body.append(h,g);return h};
    const heads=[section('Recent',load('xtEmo')),...E.map(c=>section(c[1],split(c[2])))];
    ['\u{1F558}',...E.map(c=>c[0])].forEach((ic,n)=>foot.appendChild(el('button','',ic,()=>{if(heads[n])body.scrollTop=heads[n].offsetTop-body.offsetTop})));
  }else if(mode==='sticker'){
    stickers(body);
    [['recent','\u{1F558}'],['fav','\u2606'],...[...new Set((list||[]).map(s=>s.pack))].map(n=>[n,n])].forEach(([k,label])=>foot.appendChild(el('button',pack===k?'on':'',label,()=>{pack=k;q='';draw()})));
    foot.appendChild(el('button','','\uFF0B',()=>{close(true);old()}));
  }else{
    body.appendChild(el('button','on','Choose a GIF from your phone',()=>{const i=el('input');i.type='file';i.accept='image/gif';i.onchange=()=>{gif=i.files[0];draw()};i.click()}));
    if(gif){const i=el('img');i.src=URL.createObjectURL(gif);i.style.cssText='display:block;max-height:160px;margin:8px auto';body.append(i,el('button','on','Send GIF',()=>{attachMsgFile(gif);gif=null;close()}))}
  }
  p.append(body,foot);
}
window.epT=()=>{
  if(p&&p.isConnected){close();const t=$('cIx');if(t)t.focus();return}
  const bar=document.querySelector('.cmpz');if(!bar)return;
  const s=document.querySelector('.xs');if(s)old();
  if(document.activeElement)document.activeElement.blur();
  p=el('div');p.id='xtp';bar.after(p);list=null;history.pushState({xtp:1},'');draw();
};
})();
