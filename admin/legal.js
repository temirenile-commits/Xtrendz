/* Legal section in /admin (was "Policies"). Loaded after live.js, which signs staff in. Admins only; the database enforces it. */
(()=>{
D.policies=[D.policies[0],'Legal section','','Documents','','',''];
const api=(q,m,b)=>xtApi('/rest/v1/policies'+q,m,b);
let docs=[];
const prev=render;
render=function(){
  prev();const tabs=$('main .tabs');if(key!=='policies'||!xtMe()||!tabs)return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="lg">Loading...</div>');
  const box=$('#lg');
  if(xtMe()<2){box.textContent='Only administrators can manage legal documents.';return}
  list();
};
async function list(){
  const box=$('#lg');if(!box)return;
  try{docs=await api('?select=*&order=created_at,title')}catch(e){box.textContent='Could not load: '+e.message;return}
  box.innerHTML='<div class="row"><button type="button" class="pri" data-lg="new">New document</button></div><div class="box">'+
    (docs.map((d,i)=>`<div class="line"><span><b>${esc(d.title)}</b><span class="mu">${esc(d.area||'')} · ${d.status==='published'?'Published':'Not published'}</span></span><span><button type="button" data-lg="edit" data-i="${i}">Edit</button> <button type="button" data-lg="toggle" data-i="${i}">${d.status==='published'?'Unpublish':'Publish'}</button> <button type="button" data-lg="delete" data-i="${i}">Delete</button></span></div>`).join('')||'<p>No documents yet.</p>')+'</div>';
}
function editor(d){
  $('#lg').innerHTML='<div class="box"><h3>'+(d?'Edit document':'New document')+'</h3><p><input id="lgt" maxlength="120" placeholder="Title" aria-label="Title" style="width:100%"></p><p class="mu">Start a section with "## " and a bullet with "- ".</p><p><textarea id="lgb" rows="18" aria-label="Text" style="width:100%"></textarea></p><div class="row"><button type="button" class="pri" data-lg="save" data-pub="1">Save and publish</button><button type="button" data-lg="save">Save without publishing</button><button type="button" data-lg="back">Cancel</button></div></div>';
  $('#lgt').value=d?d.title:'';$('#lgb').value=d?d.body:'';$('#lg').dataset.id=d?d.id:'';
}
/* every change to a row carries a note: the database logs it */
const change=async(id,data,note)=>{const r=await api('?id=eq.'+id,'PATCH',{...data,note,updated_at:new Date().toISOString()});if(!r.length)throw new Error('Not allowed for your role')};
addEventListener('click',async e=>{
  const b=e.target.closest('[data-lg]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
  const what=b.dataset.lg,d=docs[b.dataset.i];
  try{
    if(what==='new')return editor();
    if(what==='edit')return editor(d);
    if(what==='back')return list();
    if(what==='toggle'){const on=d.status!=='published';if(!confirm((on?'Publish ':'Unpublish ')+d.title+'?'))return;await change(d.id,{status:on?'published':'draft'},on?'Published in Legal section':'Unpublished in Legal section')}
    else if(what==='delete'){if(!confirm('Delete "'+d.title+'" permanently?'))return;const r=await api('?id=eq.'+d.id,'DELETE');if(!r||!r.length)throw new Error('Not allowed for your role')}
    else{
      const title=$('#lgt').value.trim(),text=$('#lgb').value.trim(),pub=!!b.dataset.pub;let id=$('#lg').dataset.id;
      if(title.length<2||text.length<5)return toast('Add a title and the text.');
      b.disabled=true;
      if(!id){const r=await api('','POST',{title,body:text,area:'Legal',status:'draft',slug:'legal-'+Date.now().toString(36)});id=r[0].id;$('#lg').dataset.id=id}
      await change(id,{title,body:text,status:pub?'published':'draft'},'Edited in Legal section');
    }
    toast('Saved');list();
  }catch(x){b.disabled=false;toast(x.message)}
},true);
route();
})();
