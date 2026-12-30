/* Policies department on live data: one area per tab. Loaded after live.js. */
(()=>{
const rest=(q,m,b)=>xtApi('/rest/v1/'+q,m,b);
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:'.po label{display:block;margin:8px 0}.po input,.po textarea{width:100%}.po textarea{min-height:200px}.po pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}'}));
const areas=()=>D.policies[3].split(',').filter(t=>t!=='Overview');
let rows=[],turn=0,editing=null;
const day=v=>v?new Date(v).toLocaleDateString():'';

function form(p){
  return `<div class="box po"><h3>${p.id?'Edit draft':'New draft'}</h3><label>Title<input id="poT" maxlength="120" value="${esc(p.title||'')}"></label><label>Takes effect<input id="poD" type="date" value="${esc(p.effective_date||'')}"></label><label>Policy text<textarea id="poB">${esc(p.body||'')}</textarea></label><div class="row"><button class="pri" data-po="save">Save draft</button>${p.id?'<button data-po="cancel">Cancel</button>':''}</div></div>`;
}
const card=p=>`<div class="box po"><h3>${esc(p.title)}</h3><p class="mu">${esc(p.status)}${p.effective_date?' \u00b7 takes effect '+day(p.effective_date):''} \u00b7 created ${day(p.created_at)}</p><details><summary>Read</summary><pre>${esc(p.body)}</pre></details><div class="row">${
  p.status==='draft'?`<button data-po="edit" data-id="${p.id}">Edit</button><button class="pri" data-po="publish" data-id="${p.id}">Publish</button><button data-po="retire" data-id="${p.id}">Discard</button>`
  :`<button data-po="copy" data-id="${p.id}">New version</button>${p.status==='published'?`<button data-po="retire" data-id="${p.id}">Retire</button>`:''}`}</div></div>`;

function draw(box,name){
  const q=$('#q').value.trim().toLowerCase();
  if(name==='Overview'){
    box.innerHTML='<div class="box">'+areas().filter(a=>a.toLowerCase().includes(q)).map(a=>{const mine=rows.filter(p=>p.area===a),live=mine.find(p=>p.status==='published'),drafts=mine.filter(p=>p.status==='draft').length;
      return `<button class="line" data-po="open" data-id="${esc(a)}"><span><b>${esc(a)}</b><span class="mu">${live?esc(live.title):'No published policy'}${drafts?' \u00b7 '+drafts+' draft'+(drafts>1?'s':''):''}</span></span><span class="tag">${live?'Published':'Missing'}</span></button>`}).join('')+'</div>';
    return;
  }
  const mine=rows.filter(p=>p.area===name&&(p.title+' '+p.body).toLowerCase().includes(q));
  const order={published:0,draft:1,retired:2};
  mine.sort((a,b)=>order[a.status]-order[b.status]);
  box.innerHTML=form(editing||{})+(mine.map(card).join('')||'<p class="mu">No policy written for this area yet.</p>');
}
const prev=render;
render=function(){
  prev();const tabs=$('main .tabs');
  if(key!=='policies'||!xtMe()||!tabs||!can(key))return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="po"><div class="skel"></div></div>');
  const box=$('#po'),name=D[key][3].split(',')[tab],t=++turn;
  if(editing&&editing.area!==name)editing=null;
  rest('policies?select=*&order=created_at.desc&limit=500').then(r=>{if(t===turn&&box.isConnected){rows=r;draw(box,name)}})
    .catch(e=>{if(t===turn&&box.isConnected)box.innerHTML='<p role="alert">Could not load: '+esc(e.message)+'</p>'});
};

const reason=what=>{const why=(prompt(what+'\nReason (at least 5 characters):')||'').trim();if(why&&why.length<5)throw new Error('Write a reason of at least 5 characters.');return why};
async function change(id,body){const d=await rest('policies?id=eq.'+id,'PATCH',body);if(!d.length)throw new Error('Not allowed for your role')}
async function act(what,id){
  const name=D.policies[3].split(',')[tab],p=rows.find(x=>x.id===id);
  if(what==='open'){tab=D.policies[3].split(',').indexOf(id);return render()}
  if(what==='edit'){editing=p;render();return}
  if(what==='cancel'){editing=null;return render()}
  if(what==='copy'){await rest('policies','POST',{title:p.title,body:p.body,area:p.area,note:'New version'});toast('Draft created');return render()}
  if(what==='save'){
    const values={title:$('#poT').value.trim(),body:$('#poB').value.trim(),effective_date:$('#poD').value||null};
    if(!values.title||!values.body)throw new Error('Add a title and the policy text.');
    if(editing){const why=reason('Save changes to this draft?');if(!why)return;await change(editing.id,{...values,status:'draft',note:why})}
    else await rest('policies','POST',{...values,area:name,note:'Draft created'});
    editing=null;toast('Draft saved');return render();
  }
  const why=reason(what==='publish'?'Publish "'+p.title+'"? Signed-in users will be able to read it.':'Retire "'+p.title+'"?');
  if(!why)return;
  if(what==='publish'){
    await change(id,{status:'published',note:why});
    for(const old of rows.filter(x=>x.area===p.area&&x.status==='published'&&x.id!==id))await change(old.id,{status:'retired',note:'Replaced by a newer version'});
  }else await change(id,{status:'retired',note:why});
  toast(what==='publish'?'Published':'Retired');render();
}
let busy=false;
addEventListener('click',async e=>{
  const b=e.target.closest('[data-po]');if(!b||busy)return;
  e.stopPropagation();busy=true;
  try{await act(b.dataset.po,b.dataset.id)}catch(x){toast(x.message)}
  busy=false;
},true);
render();
})();
