/* Messaging overhaul, steps 1-3: composer quick tools and drawer layout, View Once card, XDrop card.
   Uses the existing view-once and XDrop back ends. Loaded last. */
(()=>{
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
document.head.appendChild(el('style','',`
button[aria-label="Send view once"],button[aria-label="Send an XDrop"],#xtpollchip,#xtanonchip{display:none!important}
#xtquick{display:flex;gap:8px;overflow-x:auto;flex:none;padding:8px 10px}
#xtquick button{flex:1 0 74px;border:0;border-radius:12px;padding:8px 6px;background:#8882;color:inherit;font:inherit;font-size:12px;cursor:pointer}
#xtquick span{display:block;font-size:19px}
.xs .xs-grid{grid-template-columns:repeat(3,1fr)}
.xs-react{display:flex;gap:8px;overflow-x:auto;flex:none;padding:4px 12px}.xs-react button{flex:1 0 46px;border:0;border-radius:12px;padding:8px;background:#232a30;font-size:22px;cursor:pointer}
.xtm{display:block;width:240px;max-width:100%;border-radius:16px;background:#202b3c;color:#fff;padding:14px;text-align:center;cursor:pointer;margin:4px 0;white-space:normal}
.xtm b,.xtm small{display:block}.xtm small{opacity:.75}.xtm .xtm-eye{font-size:30px;color:#6db3ff}
.xtm img{width:96px;height:96px;object-fit:cover;border-radius:18px;margin:6px auto;display:block}
.xtm em{display:inline-block;font-style:normal;margin-top:10px;padding:8px 18px;border-radius:99px;background:#2f7cf6}
.xtm.off{opacity:.65}`));

/* ---- composer quick tools: these replace the floating buttons and header pills ---- */
const conv=()=>(window.xtChatConv&&xtChatConv())||null;
const fab=label=>{const b=document.querySelector('button[aria-label="'+label+'"]');if(b)b.click();else toast('Still loading. Try again')};
function tool(box,icon,label,run){const b=el('button');b.type='button';b.append(el('span','',icon),label);b.onclick=e=>{e.stopPropagation();run()};box.append(b)}
function composer(){
  const bar=document.querySelector('.cmpz'),old=$('xtquick');
  if(!bar||!XDB.live()){if(old)old.remove();return}
  const group=!!$('xtpollchip'),anon=!!$('xtanonchip'),key=conv()+'|'+group+anon;
  let box=old;
  if(!box||box.dataset.key!==key||bar.nextElementSibling!==box){
    if(box)box.remove();box=el('div');box.id='xtquick';box.dataset.key=key;
    if(group)tool(box,'\ud83d\udcca','Poll',()=>openS('GroupPolls',0,conv()));
    tool(box,'\ud83d\udc41','View once',()=>fab('Send view once'));
    if(anon)tool(box,'\ud83d\udd76','Anonymous',()=>openS('GroupAnon',0,conv()));
    tool(box,'\ud83c\udf81','XDrop',()=>fab('Send an XDrop'));
    bar.after(box);
  }
  const sheet=document.querySelector('.xs');
  if(!sheet)return;
  if(sheet.previousElementSibling===bar)box.after(sheet);
  const top=sheet.querySelector('.xs-top');
  if(top&&!sheet.querySelector('.xs-react')){
    const row=el('div','xs-react');
    ['\ud83d\ude0e','\ud83d\ude02','\u2764\ufe0f','\ud83d\udd25','\ud83e\udd79','\ud83d\udc4f'].forEach(m=>{const b=el('button','',m);b.type='button';b.onclick=()=>{const t=$('cIx');if(t){t.value+=m;t.dispatchEvent(new Event('input'))}};row.append(b)});
    const chips=sheet.querySelector('.xs-row');(chips||top).after(row);
  }
}

/* the create menu and wallet keep a way in now the floating buttons are gone */
function entries(){
  const host=CUR==='CreatePost'?$('cpb'):null;
  if(host&&!$('xtcreate')){const row=el('div');row.id='xtcreate';row.style.cssText='display:flex;gap:8px;margin-top:10px';
    [['\ud83d\udc41 View once','Send view once'],['\ud83c\udf81 XDrop','Send an XDrop']].forEach(([t,l])=>{const b=el('button','fol',t);b.type='button';b.style.flex='1';b.onclick=()=>fab(l);row.append(b)});host.after(row)}
  const m=$('main');
  if(CUR==='XtWallet'&&m&&!$('xtwxd')){const b=el('button','fol','\ud83c\udf81 Send an XDrop');b.id='xtwxd';b.style.cssText='display:block;margin:10px auto';b.onclick=()=>fab('Send an XDrop');m.append(b)}
}

/* ---- cards instead of raw links. The hidden link lets once.js and gift.js open them ---- */
const RE=/#(once)=([0-9a-f-]{36})|#(gift)=([a-f0-9]{32})/;
const seenKey=()=>'xtSeen:'+AUTH.uid();
const seen=()=>{try{return JSON.parse(localStorage.getItem(seenKey()))||[]}catch(e){return []}};
let last=null;
function once(card,id){
  const done=seen().includes(id);card.classList.toggle('off',done);
  card.append(el('span','xtm-eye','\ud83d\udc41'),el('b','','View once'),el('small','',done?'Opened':'Tap to view'));
  card.addEventListener('click',()=>{last={id,card}});
}
document.addEventListener('click',e=>{
  if(!last||e.target.textContent!=='View now')return;
  try{localStorage.setItem(seenKey(),JSON.stringify(seen().concat(last.id).slice(-500)))}catch(x){}
  last.card.classList.add('off');const s=last.card.querySelector('small');if(s)s.textContent='Opened';
},true);
const info={};
async function drop(card,code){
  const img=el('img'),title=el('b','','XDrop'),note=el('small'),state=el('small','','Loading...'),go=el('em','','Open XDrop');
  img.src='/xdrop.png';img.alt='XDrop gift';img.onerror=()=>img.remove();card.append(img,title,note,state,go);
  try{
    let c=info[code];if(!c||Date.now()-c.at>15000)c=info[code]={at:Date.now(),p:XDB.rest('rpc/gift_info','POST',{p_code:code})};
    const g=await c.p;title.textContent='XDrop from '+g.from;note.textContent=g.note||'';
    state.textContent=g.claimed?'You claimed this':g.left<1?'XDrop fully claimed':g.expired?'Expired':g.left+' of '+g.shares+' claims left';
    if(g.claimed||g.left<1||g.expired){card.classList.add('off');go.textContent='View XDrop'}else if(g.mine)go.textContent='View XDrop';
  }catch(e){delete info[code];state.textContent='Could not load. Tap to open'}
}
function cards(){
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>/Tap to open:/.test(n.nodeValue)?1:3}),found=[];
  while(walker.nextNode())found.push(walker.currentNode);
  found.forEach(node=>{
    const host=node.parentElement;if(!host||host.closest('textarea,input,script,style,.xtm'))return;
    const link=node.nextElementSibling,tail=link&&RE.test(link.textContent)?link:null;
    const m=(node.nodeValue+(tail?tail.textContent:'')).match(RE);
    const inChat=host.closest('#tlx'),inFeed=CUR==='HomeFeed'||CUR==='Comments';
    if(!m){node.nodeValue=node.nodeValue.replace(/\.? ?Tap to open:.*$/,'');return}
    if(!inChat&&!inFeed){node.nodeValue=m[1]?'\ud83d\udc41 View once':'\ud83c\udf81 XDrop';if(tail)tail.remove();return}
    const card=el('span','xtm'),raw=el('span','',location.origin+'/#'+(m[1]?'once='+m[2]:'gift='+m[4]));raw.hidden=true;
    if(m[1])once(card,m[2]);else drop(card,m[4]);
    card.append(raw);host.insertBefore(card,node);node.remove();if(tail)tail.remove();
  });
}
setInterval(()=>{try{composer();entries();cards()}catch(e){console.warn(e)}},500);
})();
