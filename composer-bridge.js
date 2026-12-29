/* The only message composer: message-composer.html (used unchanged), connected to the app's chat.
   The chat keeps one hidden text box (#cIx), because the app sends text through it. */
(()=>{
let frame=null,w=null,retry=0;
const conv=()=>(window.xtChatConv&&xtChatConv())||null;
const group=()=>typeof GR!=='undefined'&&GR&&conv();
/* the conversation on screen, one-to-one or group */
const chatId=()=>{if(group())return conv();const c=IB.find(c=>c.n===CN&&(GR?c.k==='g':c.k!=='g'));return c&&c.dbid||null};
const anon=()=>!!(window.xtAnonOn&&xtAnonOn());
const post=async body=>{
  await XDB.rest('messages','POST',{conversation_id:chatId(),sender_id:AUTH.uid(),kind:'text',body,client_message_id:crypto.randomUUID()},'return=minimal');
  if(XDB.loadConversations)await XDB.loadConversations();tl();
};
const say=t=>{const b=$('cIx');if(!b)return;b.value=t;cSend()};
const attach=(blob,name)=>attachMsgFile(new File([blob],name||'upload',{type:blob.type.split(';')[0]}));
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
  const id=await XDB.rest('rpc/group_poll_create','POST',{c:o.id,p_question:m.q,p_options:m.options,p_multi:!!m.multi});
  say('📊 Poll: '+m.q+'\n#gpoll='+id);
}
async function viewOnce(file,text){
  if(!window.xtOnce)throw new Error('View once is still loading. Try again');
  if(!chatId())throw new Error('Send a normal message in this chat first, then try again');
  const [kind,content]=file?await xtOnce.pack(file):['text',(text||'').trim()];
  if(!content)throw new Error('Write something or choose a photo or video');
  const id=await XDB.rest('rpc/once_create','POST',{p_kind:kind,p_content:content,p_conversation:chatId()});
  await post('👁 View once. Tap to open: '+location.origin+'/#once='+id);
}
/* anonymous posts are text only: nothing that would carry the sender's name may leave while it is on */
const TEXT=['text','big','link','contact','word','location'];
async function deliver(m){
  if(anon()&&!TEXT.includes(m.type))return toast('Anonymous is text only. Stop anonymous first');
  switch(m.type){
    case 'text':case 'big':return say(m.text);
    case 'link':return say(m.url);
    case 'contact':return say('👤 '+m.name+'\n'+m.phone);
    case 'word':return say(m.face+' '+m.words);
    case 'location':return say('📍 '+m.label+'\nhttps://maps.google.com/?q='+Number(m.lat)+','+Number(m.lng));
    case 'media':
      /* never send a view-once item as an ordinary one */
      return m.once?viewOnce(m.file):attach(m.file,m.name);
    case 'file':case 'music':return attach(m.file,m.name);
    case 'voice':if(m.blob)return attach(m.blob,'voice-'+Date.now()+(/mp4/.test(m.blob.type)?'.m4a':'.webm'));return;
    case 'meme':return attach(await meme(m.meme),'meme.png');
    case 'sticker':return sticker(m.s||{});
    case 'poll':return poll(m);
    default:toast('This cannot be sent yet');
  }
}
/* view once, XDrop and anonymous inside the composer's own panel */
function panelForm(win,title){
  const doc=win.document,panel=doc.getElementById('panel');panel.textContent='';
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
  const form=el('div','form');form.append(el('strong','',title));panel.append(form);
  const err=el('div','small');
  const button=(label,run,cls='go')=>{const b=el('button',cls,label);b.type='button';b.onclick=async()=>{b.disabled=true;err.textContent='';try{await run()}catch(e){err.textContent=String(e.message||'Something went wrong').replace(/gift box|gift/gi,'XDrop')}b.disabled=false};return b};
  const field=(label,tag,props)=>{const i=el(tag||'input');Object.assign(i,{autocomplete:'off'},props);i.setAttribute('aria-label',label);const l=el('label','',label);l.append(i);return l};
  return {el,form,panel,err,button,field,shut:()=>{panel.hidden=true;panel.textContent=''}};
}
function onceForm(win){
  const p=panelForm(win,'View once');
  const text=p.field('Message','textarea',{rows:3,maxLength:4000,placeholder:'Type a view once message'});
  const file=p.el('input');file.type='file';file.accept='image/*,video/*';file.hidden=true;
  const name=p.el('span','','Or choose a photo or short video'),pick=p.el('label','file');pick.append(name,file);
  file.onchange=()=>{name.textContent=file.files[0]?file.files[0].name:'Or choose a photo or short video'};
  p.form.append(text,pick,p.el('div','small','It opens one time only. Screenshots cannot be blocked.'),p.err,
    p.button('Send view once',async()=>{await viewOnce(file.files[0],text.lastElementChild.value);p.shut()}));
}
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(k/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
/* the same fields, confirmation and wallet PIN as the app's XDrop */
function dropForm(win){
  const p=panelForm(win,'XDrop'),key=crypto.randomUUID(),review=p.el('div','form');
  const people=p.field('Number of recipients (1 to 500)','input',{type:'number',min:1,max:500,value:'1'});
  const each=p.field('Amount per recipient (\u20a6)','input',{type:'text',inputMode:'decimal',placeholder:'0.00'});
  const hours=p.field('Return unclaimed money after','select');
  [[1,'1 hour'],[6,'6 hours'],[24,'24 hours'],[72,'3 days'],[168,'7 days'],[720,'30 days']].forEach(([v,l])=>hours.lastElementChild.add(new win.Option(l,v,v===24,v===24)));
  const note=p.field('Message (optional)','input',{type:'text',maxLength:140});
  const pin=p.field('6-digit wallet PIN','input',{type:'password',inputMode:'numeric',maxLength:6,autocomplete:'new-password'});
  const value=l=>l.lastElementChild.value;
  p.form.append(people,each,hours,note,pin,p.err,p.button('Continue',async()=>{
    if(!chatId())throw new Error('Send a normal message in this chat first');
    const n=Number(value(people)),per=kobo(value(each)),secret=value(pin);
    if(!Number.isInteger(n)||n<1||n>500)throw new Error('Choose 1 to 500 people');
    if(!/^\d{6}$/.test(secret))throw new Error('Enter your 6-digit wallet PIN');
    const picked=hours.lastElementChild;
    p.form.hidden=true;review.textContent='';
    review.append(p.el('strong','','Confirm XDrop'),p.el('div','',n+(n===1?' person gets ':' people get ')+ngn(per)+(n===1?'':' each')),p.el('div','','Total reserved: '+ngn(per*n)),p.el('div','small','Unclaimed money returns after '+picked.options[picked.selectedIndex].text),p.err,
      p.button('Send XDrop',async()=>{
        const r=await XDB.rest('rpc/gift_create','POST',{p_shares:n,p_per:per,p_hours:Number(picked.value),p_note:value(note).trim(),p_idempotency_key:key,p_pin:secret});
        if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));
        await post('\ud83c\udf81 XDrop! Tap to open: '+location.origin+'/#gift='+r.code);p.shut();toast('XDrop sent');
      }),
      p.button('Back',async()=>{review.remove();p.form.insertBefore(p.err,p.form.lastElementChild);p.form.hidden=false},'file'));
    p.panel.append(review);
  }));
}
/* the attach menu depends on the chat: polls and XDrop are for group chats, anonymous where the group allows it */
function menu(win){
  const list=win.eval('ATTACH'),icons=win.eval('ICON');
  if(!list.base)list.base=list.slice();
  icons.anon='<path d="M3 11h18M5 11l2-6h10l2 6"/><circle cx="7" cy="16" r="3"/><circle cx="17" cy="16" r="3"/><path d="M10 16h4"/>';
  const items=[];
  list.base.forEach(([icon,label,run])=>{
    if(icon==='once')items.push([icon,label,()=>onceForm(win)]);
    else if(icon==='drop'){if(group())items.push([icon,'XDrop',()=>dropForm(win)])}
    else if(icon==='poll'){if(group())items.push([icon,'Poll',run])}
    else items.push([icon,label,run]);
  });
  if(group()&&$('xtanonchip')&&window.xtAnonToggle)items.push(['anon',anon()?'Stop anonymous':'Anonymous',()=>{const panel=win.document.getElementById('panel');panel.hidden=true;panel.textContent='';xtAnonToggle()}]);
  list.splice(0,list.length,...items);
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
  if(!doc||typeof win.send!=='function'){f.remove();frame=null;retry=Date.now()+3000;return}
  /* the composer's own chat area and test backgrounds are taken out: the Xtrendz chat is the chat */
  ['chat','bgs'].forEach(id=>{const n=doc.getElementById(id);if(n)n.remove()});
  const css=doc.createElement('style');
  css.textContent=`html,body{background:transparent!important}
#app{background:transparent!important;justify-content:flex-end}.panel,#panel:has(section){max-height:calc(100% - 84px)!important;min-height:0}
#panel .form label:not(.file){display:block;font-size:13px}
#panel .form label:not(.file)>*{display:block;width:100%;box-sizing:border-box;margin-top:4px;background:rgba(255,255,255,.12);color:#fff;border:0;border-radius:10px;padding:10px;font:inherit;resize:none}
#panel .form select option{background:#1f262a}
#panel .form ::placeholder{color:#d5dadd}
#bar.anon{flex-wrap:wrap}#bar.anon::before{content:'🕶 Anonymous mode is on · text only';flex:0 0 100%;box-sizing:border-box;text-align:center;font:600 13px system-ui;color:#fff;background:#6d28d9;border-radius:14px;padding:5px 8px}
#bar.anon #pill{border:2px solid #8b5cf6}#bar.anon #main{background:#8b5cf6;color:#fff}`;
  doc.head.appendChild(css);
  const own=win.send;
  /* the composer's documented integration point: every outgoing item passes through send() */
  win.send=m=>{own(m);clearMentions();deliver(m).catch(e=>toast(e.message||'Could not send'))};
  w=win;
  const clip=doc.getElementById('clip'),openMenu=clip.onclick;
  clip.onclick=e=>{menu(win);openMenu.call(clip,e)};
  /* a voice note carries your name, so it cannot even be started while anonymous */
  doc.addEventListener('click',e=>{
    const t=doc.getElementById('text');
    if(anon()&&!t.readOnly&&!t.value.trim()&&e.target.closest('#main')){e.stopPropagation();toast('Anonymous is text only. Stop anonymous to record')}
  },true);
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
function mount(){
  const bar=document.querySelector('.cmpz');
  if(!bar||!XDB.live()){if(frame){clearMentions();frame.remove();frame=w=null}return}
  if(!frame||frame.parentElement!==bar.parentElement){
    if(Date.now()<retry)return;
    if(frame){clearMentions();frame.remove()}w=null;
    const f=frame=document.createElement('iframe');
    f.src='/message-composer.html';f.title='Message composer';f.allow='microphone; camera; geolocation';
    f.style.cssText='display:block;width:100%;height:0;border:0;flex:none;background:transparent';
    f.onload=()=>ready(f);bar.before(f);
  }
  if(!w)return;
  const doc=frame.contentDocument,inner=doc.getElementById('bar'),panel=doc.getElementById('panel');
  const hidden=anon(),text=doc.getElementById('text');
  inner.classList.toggle('anon',hidden);
  if(text&&!text.readOnly){const hint=hidden?'Anonymous…':'Message';if(text.placeholder!==hint)text.placeholder=hint}
  const open=!panel.hidden||!!doc.getElementById('studio');
  frame.style.height=open?'65vh':inner.offsetHeight+'px';
  /* editing a message or picking a reaction fills the hidden holder: move that text across */
  const from=$('cIx'),to=doc.getElementById('text');
  if(from&&from.value&&to){to.value=from.value;from.value='';to.dispatchEvent(new w.Event('input',{bubbles:true}));to.focus()}
}
/* put the composer in as soon as a chat is drawn, with its page already downloaded */
new MutationObserver(mount).observe(document.getElementById('main'),{childList:true});
fetch('/message-composer.html').catch(()=>{});
setInterval(()=>{if(CUR==='PrivateChat')sounds();mount()},400);
})();
