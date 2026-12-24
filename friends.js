async function addFriend(name){
  try{
    const uid=AUTH.uid();if(!uid)return toast('Sign in first');
    const ps=await XDB.rest('profiles?select=id&or=(username.eq.'+encodeURIComponent(name.toLowerCase())+',display_name.eq.'+encodeURIComponent(name)+')&limit=1');
    const target=ps[0]&&ps[0].id;if(!target)return toast('Profile not found');
    await XDB.rest('friend_requests','POST',{sender_id:uid,recipient_id:target},'return=minimal');
    toast('Friend request sent');
  }catch(e){toast(e.message||'Could not send friend request')}
}
/* engage.js wraps media.js, so it loads after every other script; then hub.js, profile.js, profile-polish.js, profile-routes.js, profile-manage.js, profile-counts.js, news.js, movies.js and home-mix.js wrap in that order */
const xtScript=(src,next)=>{const s=document.createElement('script');s.src=src;if(next)s.onload=next;document.body.appendChild(s)};
addEventListener('load',()=>xtScript('engage.js',()=>xtScript('hub.js',()=>xtScript('profile.js',()=>xtScript('profile-polish.js',()=>xtScript('profile-routes.js',()=>xtScript('profile-manage.js',()=>xtScript('profile-counts.js',()=>xtScript('news.js',()=>xtScript('movies.js',()=>xtScript('home-mix.js'))))))))))); 
