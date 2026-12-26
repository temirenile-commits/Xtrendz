/* Group settings on the Group info screen: name, picture, public or private, who can post and who can edit. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const card=h=>"<div class='glass card'>"+h+"</div>";
const pic=path=>SB.url+'/storage/v1/object/public/community-media/'+path.split('/').map(encodeURIComponent).join('/');
const select=(id,label,value,opts)=>"<div class='fld'><label>"+label+"</label><select id='"+id+"'>"+opts.map(([v,l])=>"<option value='"+v+"'"+(v===value?' selected':'')+">"+l+"</option>").join('')+"</select></div>";

window.xtGroupSettings=(g,conv,box)=>{
  const admin=g.can_manage,edit=admin||g.who_can_edit==='members';
  let h=g.avatar_path?"<img alt='Group picture' src='"+esc(pic(g.avatar_path))+"' style='width:96px;height:96px;border-radius:50%;object-fit:cover;display:block;margin:0 auto 12px'>":'';
  if(edit)h+="<div class='fld'><label>Group name</label><input id='xtsn' maxlength='80' value='"+esc(g.name).replace(/'/g,'&#39;')+"'></div><div class='fld'><label>Group picture</label><input id='xtsp' type='file' accept='image/jpeg,image/png,image/webp'></div>";
  if(admin)h+=select('xtsv','Group type',g.is_private?'private':'public',[['private','Private'],['public','Public']])+
    select('xtsw','Who can send messages',g.who_can_post,[['members','Everyone'],['admins','Only admins']])+
    select('xtse','Who can change name and picture',g.who_can_edit,[['admins','Only admins'],['members','Everyone']]);
  if(edit)h+="<button class='btn' id='xtss' style='width:100%;padding:12px'>Save</button>";
  else if(g.who_can_post==='admins')h+="<small>Only admins can send messages here.</small>";
  box.innerHTML=h?card(h):'';
  const save=$('xtss');if(!save)return;
  save.onclick=async()=>{
    const name=$('xtsn').value.trim(),file=$('xtsp').files[0];
    if(name.length<3)return toast('Use at least 3 characters for the name');
    if(file&&file.size>5*1024*1024)return toast('Choose a picture under 5 MB');
    save.disabled=true;
    try{
      const change={c:g.id};
      if(name!==g.name)change.p_name=name;
      if(admin){
        const priv=$('xtsv').value==='private',post=$('xtsw').value,who=$('xtse').value;
        if(priv!==g.is_private)change.p_private=priv;
        if(post!==g.who_can_post)change.p_who_can_post=post;
        if(who!==g.who_can_edit)change.p_who_can_edit=who;
      }
      if(file){
        const path=g.id+'/avatar-'+Date.now()+'.'+(file.type.split('/')[1]||'jpg');
        const r=await fetch(SB.url+'/storage/v1/object/community-media/'+path,{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':file.type},body:file});
        if(!r.ok)throw new Error('The picture could not be uploaded');
        change.p_avatar=path;
      }
      await rpc('group_update',change);
      if(change.p_name){if(window.xtGroup&&window.xtGroup.id===conv)window.xtGroup.title=name;await XDB.loadConversations()}
      toast('Saved');openS('GroupInfo',1,conv);
    }catch(x){toast(x.message||'Could not save');save.disabled=false}
  };
};
/* if Group info opened before this file arrived, draw the settings now */
if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
