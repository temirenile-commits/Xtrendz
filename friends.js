async function addFriend(name){
  try{
    const uid=AUTH.uid();if(!uid)return toast('Sign in first');
    const ps=await XDB.rest('profiles?select=id&or=(username.eq.'+encodeURIComponent(name.toLowerCase())+',display_name.eq.'+encodeURIComponent(name)+')&limit=1');
    const target=ps[0]&&ps[0].id;if(!target)return toast('Profile not found');
    await XDB.rest('friend_requests','POST',{sender_id:uid,recipient_id:target},'return=minimal');
    toast('Friend request sent');
  }catch(e){toast(e.message||'Could not send friend request')}
}
/* engage.js wraps media.js, so it loads after every other script */
addEventListener('load',()=>{const s=document.createElement('script');s.src='engage.js';document.body.appendChild(s)});
