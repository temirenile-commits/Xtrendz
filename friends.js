async function addFriend(name){
  try{
    const uid=AUTH.uid();if(!uid)return toast('Sign in first');
    const ps=await XDB.rest('profiles?select=id&or=(username.eq.'+encodeURIComponent(name.toLowerCase())+',display_name.eq.'+encodeURIComponent(name)+')&limit=1');
    const target=ps[0]&&ps[0].id;if(!target)return toast('Profile not found');
    await XDB.rest('friend_requests','POST',{sender_id:uid,recipient_id:target},'return=minimal');
    toast('Friend request sent');
  }catch(e){toast(e.message||'Could not send friend request')}
}
/* Rows with "Add friend" and "Message": long names are cut with an ellipsis; avatar and buttons never shrink.
   The controls may be buttons, spans or links, so they are found by their label. */
function xtFitRows(){
  const set=(el,css)=>Object.entries(css).forEach(([k,v])=>el.style.setProperty(k,v,'important'));
  const cut={display:'block',overflow:'hidden','text-overflow':'ellipsis','white-space':'nowrap','max-width':'100%'};
  const any='button,span,a,div[onclick],[role="button"]';
  const label=x=>x.textContent.replace(/\s+/g,' ').trim().toLowerCase();
  document.querySelectorAll(any).forEach(add=>{
    if(add.dataset.fit||label(add)!=='add friend')return;
    let row=add.parentElement,handle=null,actions=[];
    for(let i=0;row&&i<5;i++,row=row.parentElement){
      actions=[...row.querySelectorAll(any)].filter(x=>['add friend','message'].includes(label(x)));
      handle=[...row.querySelectorAll('*')].find(x=>!x.children.length&&x.textContent.trim().startsWith('@'));
      if(handle&&actions.some(x=>label(x)==='message'))break;
      handle=null;
    }
    if(!row||!handle||row.id==='main'||row.contains(document.getElementById('main')))return; // only style a list row, never the whole page
    const column=handle.parentElement;
    if(column===row)return;
    add.dataset.fit=1;
    set(row,{display:'flex','flex-wrap':'nowrap','align-items':'center',gap:'8px'});
    [...column.children].forEach(x=>{if(x.tagName!=='BR')set(x,cut);else x.style.display='none'});
    for(let el=column;el!==row;el=el.parentElement){
      set(el,{flex:'1 1 0','min-width':'0',overflow:'hidden'});
      [...el.parentElement.children].forEach(x=>{if(x!==el)set(x,{flex:'0 0 auto'})});
    }
    actions.forEach(b=>set(b,{flex:'0 0 auto',width:'auto','min-width':'0','white-space':'nowrap',margin:'0',padding:'10px'}));
  });
}
setInterval(xtFitRows,400);
/* engage.js wraps media.js, so it loads after every other script; the rest wrap in order. quote.js comes last: it arrives with the repost-quote branch */
const xtScript=(src,next)=>{const s=document.createElement('script');s.src=src;if(next)s.onload=s.onerror=next;document.body.appendChild(s)};
const xtChain=['engage.js','hub.js','profile.js','profile-polish.js','profile-routes.js','profile-manage.js','profile-counts.js','news.js','movies.js','home-mix.js','admin-link.js','badges.js','quote.js','quote-fix.js','podcasts.js','podcasts-more.js','podcasts-ui.js','podcasts-entry.js','seller.js','market-live.js','market-position.js','market-product.js','market-pay.js','wallet-detail.js','shop-notify.js','market-review.js','market-orders.js','shop-business.js','notify-tabs.js','swipe-reply.js','group-settings.js','group-chat.js','group-calls.js','group-extras.js','group-status.js','group-anon.js','group-polls.js','group-voice.js','messaging-ux.js','design.js','sticker-panel.js','ux-polish.js','once-card.js','group-page.js','xdrop-ui.js','local-store.js','spotify-browse.js','chat-actions.js','once-chat.js','chat-glass.js','wallet-pin.js','profile-page.js'];
addEventListener('load',()=>{const next=i=>{if(xtChain[i])xtScript(xtChain[i],()=>next(i+1))};next(0)});

