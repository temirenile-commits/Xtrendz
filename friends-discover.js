/* Friend linking: random starter picks, entry points, and the contacts switch at sign-up. Load after friend-pairing.js. */
(()=>{
if(typeof XDB==='undefined'||!S.XtSuggest)return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{},'return=representation');
const card=h=>"<div class='glass card'>"+h+'</div>';
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const set=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};

/* 1. Random picks: a different group each day, never the full member list. */
async function picks(){
  const box=$('fprand');if(!box)return;
  try{
    const rows=await rpc('friend_discover');
    const pics=rows.length?await XDB.rest('profiles?select=id,avatar_url&id=in.('+rows.map(p=>p.id).join(',')+')').catch(()=>[]):[];
    box.innerHTML=rows.map(p=>xtFriendRow({...p,avatar_url:(pics.find(x=>x.id===p.id)||{}).avatar_url})).join('')||card('No new people right now.');
  }catch(e){box.innerHTML=card('Could not load people. Try again later.')}
}
const base=S.XtSuggest;
S.XtSuggest=a=>{
  const html=base(a);
  if(!XDB.live())return html;
  const fresh=Date.now()-+get('xt-find-opened')<60000;
  setTimeout(()=>{picks();const i=$('fpphone'),p=get('xt-find-phone');if(i&&p)i.value=p},40);
  return html+"<h3 class='xfh'>Meet someone new</h3><div id='fprand'>"+card('Loading...')+'</div>'+xtContactsBox(fresh);
};

/* 2. Ways in from the screens the app already has. */
const open="<button class='xfb' style='width:100%;margin-bottom:10px' onclick='openS(\"XtSuggest\")'>Find friends</button>";
const people=S.DiscoverPeople;
S.DiscoverPeople=a=>XDB.live()?S.XtSuggest(a):people(a);
['FriendsList','FriendRequests'].forEach(k=>{const old=S[k];if(old)S[k]=a=>(XDB.live()?open:'')+old(a)});

/* 3. Contacts switch on the sign-up form, on by default. */
function addSwitch(){
  const sub=$('sub');if(!sub||$('xfc'))return;
  sub.insertAdjacentHTML('beforebegin',"<label class='set' style='display:flex;align-items:center;gap:10px;margin-top:10px;font-size:13px'><input type='checkbox' id='xfc' checked style='width:18px;height:18px'><span>Find friends from my contacts</span></label>");
  sub.addEventListener('click',()=>{
    const on=$('xfc')&&$('xfc').checked,id=String(($('sm')||{}).value||'').trim();
    set('xt-find-new',on?String(Date.now()):null);
    set('xt-find-phone',on&&/^\+?[\d\s-]{7,}$/.test(id)?id:null);
  },true);
}
const auth0=window.auth;
window.auth=function(s){const out=auth0.apply(this,arguments);if(s==='signup')addSwitch();return out};

/* After the new account is in, open friend finding once. The person still chooses which contacts to share. */
const timer=setInterval(()=>{
  const at=+get('xt-find-new');
  if(!at||!XDB.live()||$('auth')&&$('auth').offsetParent!==null&&getComputedStyle($('auth')).visibility!=='hidden')return;
  set('xt-find-new',null);
  if(Date.now()-at<864e5){set('xt-find-opened',String(Date.now()));openS('XtSuggest')}
},1500);
})();
