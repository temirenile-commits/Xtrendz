async function addFriend(name){
  try{
    const uid=AUTH.uid();if(!uid)return toast('Sign in first');
    const ps=await XDB.rest('profiles?select=id&or=(username.eq.'+encodeURIComponent(name.toLowerCase())+',display_name.eq.'+encodeURIComponent(name)+')&limit=1');
    const target=ps[0]&&ps[0].id;if(!target)return toast('Profile not found');
    await XDB.rest('friend_requests','POST',{sender_id:uid,recipient_id:target},'return=minimal');
    toast('Friend request sent');
  }catch(e){toast(e.message||'Could not send friend request')}
}
/* engage.js wraps media.js, so it loads after every other script; the rest wrap in order. quote.js comes last: it arrives with the repost-quote branch */
const xtScript=(src,next)=>{const s=document.createElement('script');s.src=src;if(next)s.onload=s.onerror=next;document.body.appendChild(s)};
const xtChain=['engage.js','hub.js','profile.js','profile-polish.js','profile-routes.js','profile-manage.js','profile-counts.js','news.js','movies.js','home-mix.js','admin-link.js','badges.js','quote.js','quote-fix.js','podcasts.js','podcasts-more.js','podcasts-ui.js','podcasts-entry.js','seller.js','market-live.js','market-position.js','market-product.js','market-pay.js','wallet-detail.js','shop-notify.js','market-review.js','market-orders.js','shop-business.js','notify-tabs.js','swipe-reply.js','group-settings.js','group-chat.js','group-calls.js','group-extras.js','group-status.js','group-anon.js','group-polls.js','group-voice.js','messaging-ux.js','design.js','sticker-panel.js','ux-polish.js','once-card.js','group-page.js','xdrop-ui.js'];
addEventListener('load',()=>{const next=i=>{if(xtChain[i])xtScript(xtChain[i],()=>next(i+1))};next(0)});
