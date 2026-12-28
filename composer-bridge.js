/* Connects the new message composer (message-composer.html, used unchanged) to the app's chat.
   Once it has loaded, the old bar is removed; only a hidden text holder stays, because the app sends text through it. */
(()=>{
let frame=null,w=null,broken=false;
const conv=()=>(window.xtChatConv&&xtChatConv())||null;
const group=()=>typeof GR!=='undefined'&&GR&&conv();
const say=t=>{const b=$('cIx');if(!b)return;b.value=t;cSend()};
const attach=(blob,name)=>attachMsgFile(new File([blob],name||'upload',{type:blob.type.split(';')[0]}));
const openFeature=(label,note)=>{const b=document.querySelector('button[aria-label="'+label+'"]');if(!b)return toast('Still loading. Try again');toast(note);b.click()};
const extension=t=>(t.split('/')[1]||'bin').split(/[;+]/)[0];
function meme([top,face,bottom,color]){
  const c=document.createElement('canvas');c.width=c.height=600;
  const x=c.getContext('2d');x.fillStyle=color||'#333';x.fillRect(0,0,600,600);
  x.textAlign='center';x.fillStyle='#fff';x.strokeStyle='#000';x.lineWidth=6;
  const line=(t,y,size)=>{x.font='700 '+size+'px Impact,sans-serif';x.strokeText(t||'',300,y,560);x.fillText(t||'',300,y,560)};
  line(top,80,56);line(face,360,200);line(bottom,560,56);
  return new Promise(r=>c.toBlob(r,'image/png'));
}
/* a sticker with sound travels as the picture plus a matching sound file */
async function sticker(s){
  const get=async u=>(await fetch(u)).blob();
  const sound=s.audio||(s.audioUrl?get(s.audioUrl):null);
  if(sound&&!(sound instanceof Promise))new Audio(URL.createObjectURL(sound)).play().catch(()=>{});
  const picture=s.blob||(s.url&&await get(s.url));
  if(!picture)return toast('That sticker could not be sent');
  const id=Date.now();
  await attach(picture,'sticker-'+id+'.'+extension(picture.type));
  if(sound){const a=await sound;await attach(a,'sticksound-'+id+'.'+extension(a.type))}
}
async function poll(m){
  if(!group())return toast('Polls work in group chats');
  const o=await xtGroupOpts(conv());
  await XDB.rest('rpc/group_poll_create','POST',{c:o.id,p_question:m.q,p_options:m.options,p_multi:!!m.multi});
  say('📊 New poll: '+m.q+'\nTap Polls at the top to vote.');
}
async function deliver(m){
  switch(m.type){
    case 'text':case 'big':return say(m.text);
    case 'link':return say(m.url);
    case 'contact':return say('👤 '+m.name+'\n'+m.phone);
    case 'word':return say(m.face+' '+m.words);
    case 'location':return say('📍 '+m.label+'\nhttps://maps.google.com/?q='+Number(m.lat)+','+Number(m.lng));
    case 'media':
      /* never send a view-once item as an ordinary one */
      if(m.once)return openFeature('Send view once','Choose the file again to send it as view once');
      return attach(m.file,m.name);
    case 'file':case 'music':return attach(m.file,m.name);
    case 'voice':if(m.blob)return attach(m.blob,'voice-'+Date.now()+(/mp4/.test(m.blob.type)?'.m4a':'.webm'));return;
    case 'meme':return attach(await meme(m.meme),'meme.png');
    case 'sticker':return sticker(m.s||{});
    case 'poll':return poll(m);
    case 'xdrop':return openFeature('Send an XDrop','Finish your XDrop here so your wallet is checked');
    default:toast('This cannot be sent yet');
  }
}
/* stickers published on the server appear in the composer under their pack names */
async function serverStickers(win){
  const rows=await XDB.rest('stickers?select=id,pack,name,image&order=created_at.desc&limit=300');
  const mine=win.eval('mine');
  rows.forEach(s=>{
    if(!mine.cols.includes(s.pack))mine.cols.push(s.pack);
    if(!mine.items.some(i=>i.id===s.id))mine.items.push({id:s.id,name:s.name,col:s.pack,url:s.image});
  });
}
/* @ suggestions: group members in a group, otherwise anyone by name */
function mentions(input,win){
  let list=null,turn=0;
  const clear=()=>{if(list)list.remove();list=null};
  input.addEventListener('input',async()=>{
    const hit=input.value.slice(0,input.selectionStart).match(/(^|\s)@(\w{0,30})$/),mine=++turn;
    if(!hit)return clear();
    try{
      let only='';
      if(group()){
        const o=await xtGroupOpts(conv());
        const members=await XDB.rest('community_members?select=user_id&community_id=eq.'+o.id+'&limit=200');
        only='&id=in.('+members.map(x=>x.user_id).join(',')+')';
      }
      const q=hit[2]?'&or=(username.ilike.'+hit[2]+'*,display_name.ilike.'+hit[2]+'*)':'';
      const people=await XDB.rest('profiles?select=username,display_name&username=not.is.null'+only+q+'&limit=6');
      if(mine!==turn||!frame)return;
      clear();if(!people.length)return;
      list=document.createElement('div');list.style.cssText='display:flex;gap:6px;overflow-x:auto;padding:6px 8px;flex:none';
      people.forEach(p=>{
        const b=document.createElement('span');b.className='sc';b.style.flex='none';b.textContent='@'+p.username;
        b.onpointerdown=e=>e.preventDefault();
        b.onclick=()=>{
          const end=input.selectionStart,start=end-hit[2].length-1;
          input.setRangeText('@'+p.username+' ',start,end,'end');input.dispatchEvent(new win.Event('input',{bubbles:true}));input.focus();clear();
        };
        list.appendChild(b);
      });
      frame.before(list);
    }catch(e){console.warn('mentions',e)}
  });
  return clear;
}
let clearMentions=()=>{};
function ready(f){
  const win=f.contentWindow,doc=f.contentDocument;
  if(!doc||typeof win.send!=='function'){broken=true;f.remove();frame=null;return}
  /* the composer's own chat area and test backgrounds are taken out: the Xtrendz chat is the chat */
  ['chat','bgs'].forEach(id=>{const n=doc.getElementById(id);if(n)n.remove()});
  const css=doc.createElement('style');
  css.textContent=`html,body{background:transparent!important}
#app{background:transparent!important;justify-content:flex-end}.panel,#panel:has(section){max-height:calc(100% - 84px)!important;min-height:0}`;
  doc.head.appendChild(css);
  const own=win.send;
  /* the composer's documented integration point: every outgoing item passes through send() */
  win.send=m=>{own(m);clearMentions();deliver(m).catch(e=>toast(e.message||'Could not send'))};
  w=win;
  serverStickers(win).catch(e=>console.warn('stickers',e));
  const input=doc.getElementById('text');if(input)clearMentions=mentions(input,win);
}
/* in the chat, join each sticker to its sound: hide the sound bubble and play it from the sticker */
function sounds(){
  const rows=[...document.querySelectorAll('#tlx .mw')],items=(CV[CN]||[]);
  rows.forEach((row,i)=>{
    const m=items[i],hit=m&&m.a&&/^sticksound-(\d+)\./.exec(m.a[1]);
    if(!hit)return;
    const k=items.findIndex(x=>x.a&&String(x.a[1]).startsWith('sticker-'+hit[1]+'.')),img=k>=0&&rows[k]&&rows[k].querySelector('.bub img'),audio=row.querySelector('audio');
    if(!img||!audio)return;
    row.style.display='none';
    if(img.dataset.sound)return;
    img.dataset.sound=1;
    const play=e=>{e.preventDefault();e.stopPropagation();new Audio(audio.src).play().catch(()=>toast('Could not play the sound'))};
    const badge=document.createElement('span');badge.className='sc';badge.textContent='🔊';badge.onclick=play;
    img.onclick=play;(img.closest('a')||img).after(badge);
  });
}
setInterval(()=>{
  if(CUR==='PrivateChat')sounds();
  const bar=document.querySelector('.cmpz');
  if(!bar||!XDB.live()||broken){if(frame){clearMentions();frame.remove();frame=w=null}return}
  if(!frame||frame.nextElementSibling!==bar){
    if(frame){clearMentions();frame.remove()}w=null;
    const f=frame=document.createElement('iframe');
    f.src='/message-composer.html';f.title='Message composer';f.allow='microphone; camera; geolocation';
    f.style.cssText='display:block;width:100%;height:0;border:0;flex:none;background:transparent';
    f.onload=()=>ready(f);bar.before(f);
  }
  if(!w)return;
  const doc=frame.contentDocument,inner=doc.getElementById('bar'),panel=doc.getElementById('panel');
  if(!bar.dataset.gone){
    const holder=document.createElement('input');holder.id='cIx';holder.type='text';
    const old=$('cIx');if(old)holder.value=old.value;
    bar.replaceChildren(holder);bar.dataset.gone=1;
    bar.style.setProperty('display','none','important');
  }
  const open=!panel.hidden||!!doc.getElementById('studio');
  frame.style.height=open?'65vh':inner.offsetHeight+'px';
  /* editing a message or picking a reaction fills the hidden holder: move that text across */
  const from=$('cIx'),to=doc.getElementById('text');
  if(from&&from.value&&to){to.value=from.value;from.value='';to.dispatchEvent(new w.Event('input',{bubbles:true}));to.focus()}
},400);
})();
