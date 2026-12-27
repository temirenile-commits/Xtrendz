/* Edit display name, username and bio. */
(()=>{
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
async function edit(){
  const mine='profiles?id=eq.'+AUTH.uid();
  const [p]=await XDB.rest(mine+'&select=display_name,username,bio');
  const over=el('div'),card=el('div','glass card');
  over.style.cssText='position:fixed;inset:0;z-index:9990;background:#000c;display:flex;align-items:center;justify-content:center;padding:16px';
  card.style.cssText='width:100%;max-width:420px;max-height:92vh;overflow:auto;background:#10131b;color:#fff';
  const field=(label,value,max,tag)=>{const i=el(tag||'input');i.value=value||'';i.maxLength=max;i.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:4px 0 12px;border-radius:12px';card.append(el('small','',label),i);return i};
  card.append(el('h3','','Edit profile'));
  const name=field('Profile name',p.display_name,50),user=field('Username (letters, numbers, _ and .)',p.username,30),bio=field('Bio',p.bio,300,'textarea');bio.rows=4;
  const save=el('button','fol','Save'),cancel=el('button','fol','Cancel');cancel.style.marginLeft='8px';
  cancel.onclick=()=>over.remove();
  save.onclick=async()=>{
    const n=name.value.trim(),u=user.value.trim().replace(/^@/,'').toLowerCase();
    if(!n)return toast('Enter a profile name');
    if(!/^[a-z0-9_.]{3,30}$/.test(u))return toast('Username needs 3 to 30 letters, numbers, _ or .');
    save.disabled=true;
    try{
      await XDB.rest(mine,'PATCH',{display_name:n,username:u,bio:bio.value.trim()},'return=minimal');
      toast('Profile saved');over.remove();setTimeout(()=>location.reload(),700);
    }catch(e){
      save.disabled=false;
      toast(/duplicate|unique/i.test(e.message)?'That username is taken':e.message||'Could not save');
    }
  };
  card.append(save,cancel);over.append(card);document.body.append(over);
}
const nav=window.openS;
window.openS=function(n){
  if(n==='EditProfile'&&XDB.live())return edit().catch(e=>toast(e.message||'Could not open your profile'));
  return nav.apply(this,arguments);
};
document.head.appendChild(Object.assign(document.createElement('script'),{src:'official.js'}));
})();
