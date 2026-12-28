/* Connects the new message composer (message-composer.html, used unchanged) to the app's chat.
   The old composer is only hidden once the new one has loaded, so a missing file cannot leave chat without a way to type. */
(()=>{
let frame=null,w=null,broken=false;
const conv=()=>(window.xtChatConv&&xtChatConv())||null;
const oldBox=()=>$('cIx');
const say=t=>{const b=oldBox();if(!b)return;b.value=t;cSend()};
const attach=(blob,name)=>attachMsgFile(new File([blob],name||'upload',{type:blob.type}));
const openFeature=(label,note)=>{const b=document.querySelector('button[aria-label="'+label+'"]');if(!b)return toast('Still loading. Try again');toast(note);b.click()};
function meme([top,face,bottom,color]){
  const c=document.createElement('canvas');c.width=c.height=600;
  const x=c.getContext('2d');x.fillStyle=color||'#333';x.fillRect(0,0,600,600);
  x.textAlign='center';x.fillStyle='#fff';x.strokeStyle='#000';x.lineWidth=6;
  const line=(t,y,size)=>{x.font='700 '+size+'px Impact,sans-serif';x.strokeText(t||'',300,y,560);x.fillText(t||'',300,y,560)};
  line(top,80,56);line(face,360,200);line(bottom,560,56);
  return new Promise(r=>c.toBlob(r,'image/png'));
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
    case 'sticker':{
      const s=m.s||{},blob=s.blob||(s.url&&await (await fetch(s.url)).blob());
      if(!blob)return toast('That sticker could not be sent');
      return attach(blob,'sticker.'+((blob.type.split('/')[1]||'png').split('+')[0]));
    }
    case 'poll':
      if(window.GR&&conv()){toast('Create the poll here');return openS('GroupPolls',0,conv())}
      return toast('Polls work in groups only');
    case 'xdrop':return openFeature('Send an XDrop','Finish your XDrop here so your wallet is checked');
    default:toast('This cannot be sent yet');
  }
}
function ready(f){
  const win=f.contentWindow,doc=f.contentDocument;
  if(!doc||typeof win.send!=='function'){broken=true;f.remove();frame=null;return}
  const css=doc.createElement('style');
  css.textContent=`#chat,#bgs{display:none!important}html,body{background:transparent!important}
#app{background:transparent!important;justify-content:flex-end}.panel,#panel:has(section){max-height:calc(100% - 84px)!important;min-height:0}`;
  doc.head.appendChild(css);
  const own=win.send;
  /* the composer's documented integration point: every outgoing item passes through send() */
  win.send=m=>{own(m);deliver(m).catch(e=>toast(e.message||'Could not send'))};
  w=win;
}
setInterval(()=>{
  const bar=document.querySelector('.cmpz');
  if(!bar||!XDB.live()||broken){if(frame){frame.remove();frame=w=null}return}
  if(!frame||frame.nextElementSibling!==bar){
    if(frame)frame.remove();w=null;
    const f=frame=document.createElement('iframe');
    f.src='/message-composer.html';f.title='Message composer';f.allow='microphone; camera; geolocation';
    f.style.cssText='display:block;width:100%;height:0;border:0;flex:none;background:transparent';
    f.onload=()=>ready(f);bar.before(f);
  }
  if(!w)return;
  const doc=frame.contentDocument,inner=doc.getElementById('bar'),panel=doc.getElementById('panel');
  bar.style.setProperty('display','none','important');
  const open=!panel.hidden||!!doc.getElementById('studio');
  frame.style.height=open?'65vh':inner.offsetHeight+'px';
  /* editing a message or picking a reaction fills the old box: move that text across */
  const from=oldBox(),to=doc.getElementById('text');
  if(from&&from.value&&to){to.value=from.value;from.value='';to.dispatchEvent(new win_Event(w));to.focus()}
},400);
function win_Event(win){return win.Event.bind(null,'input',{bubbles:true})}
})();
