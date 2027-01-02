/* AI News Approval Room in /admin. Loaded after live.js, which signs staff in. Admins only; the database enforces it.
   Approved stories go out through the existing News screen. Nothing publishes without the Approve button. */
(()=>{
const TABS=['Pending Review','Needs Verification','Approved','Published','Rejected','AI Activity'];
D.ainews=['Operations','AI News Approval Room','',TABS.join(),'','',''];T.ainews=[];
const ST=[['pending_review','saved'],['needs_verification','queued','failed'],['approved'],['published'],['rejected']];
const CAT=[['world','World'],['africa','Africa'],['politics','Politics'],['business','Business'],['tech','Technology'],['entertainment','Entertainment'],['sport','Sport'],['science','Science'],['education','Education'],['health','Health'],['local','Local']];
const NAME={pending_review:'Pending',saved:'Saved for later',needs_verification:'Needs verification',queued:'Being written',failed:'Could not be written',approved:'Approved',published:'Published',rejected:'Rejected'};
const get=p=>xtApi('/rest/v1/'+p),rpc=(f,a)=>xtApi('/rest/v1/rpc/'+f,'POST',a),fn=b=>xtApi('/functions/v1/ai-newsroom','POST',b);
const link=(u,t)=>/^https?:\/\//i.test(u||'')?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(t)+'</a>':esc(t);
const when=t=>t?new Date(t).toLocaleString():'';
const catName=s=>(CAT.find(c=>c[0]===s)||[s,s])[1];
const alt=b=>/^(failed to fetch|request failed)$/i.test(b)?'Could not reach the newsroom. Try again.':b;
let list=[],open=null;
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:
'#ai img{max-width:100%;max-height:220px;border-radius:8px;display:block}#ai .box{margin-bottom:12px;overflow-wrap:anywhere}#ai .aitext{white-space:pre-wrap}#ai input:not([type=checkbox]),#ai textarea,#ai select{width:100%}'}));
const prev=render;
render=function(){
  prev();const tabs=$('main .tabs');if(key!=='ainews'||!xtMe()||!tabs)return;
  const banner=$('main .demo');if(banner)banner.remove();
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="ai">Loading...</div>');
  if(xtMe()<2){$('#ai').textContent='Only administrators can use the AI News Approval Room.';return}
  open=null;load();
};
async function load(){
  const box=$('#ai'),t=tab;if(!box)return;
  try{
    if(t===5)return await activity(box);
    const q=$('#q').value.trim().toLowerCase();
    const got=await get('ai_news_drafts?select=*&status=in.('+ST[t].join()+')&order=updated_at.desc&limit=60');
    if(!box.isConnected||t!==tab)return;
    list=got.filter(d=>(d.headline||d.topic).toLowerCase().includes(q));
    box.innerHTML='<div class="row"><button type="button" data-ai="reload">Refresh</button></div>'+(list.map((d,i)=>
      '<div class="box"><b>'+esc(d.headline||d.topic)+'</b><p class="mu">'+esc(catName(d.category))+' · '+NAME[d.status]+' · '+d.outlets+' source'+(d.outlets===1?'':'s')+(d.flags.length?' · '+d.flags.length+' to check':'')+' · '+esc(when(d.updated_at))+'</p>'+
      '<div class="row">'+(d.status==='queued'?'<button type="button" data-ai="reject" data-i="'+i+'">Reject</button>':'<button type="button" class="pri" data-ai="preview" data-i="'+i+'">Preview</button>')+'</div></div>').join('')||'<div class="empty"><h3>Nothing here</h3><p class="mu">Stories appear after the next collection. See AI Activity.</p></div>');
  }catch(e){if(box.isConnected)box.textContent='Could not load: '+alt(e.message)}
}
const picture=d=>{const m=d.image;if(!m)return '<p class="mu">No image.</p>';
  return '<img src="'+esc(m.url)+'" alt="">'+'<p class="mu">'+(m.ai?'<b>AI-generated illustration, not a real photograph.</b> ':'File photo (check that it fits the story): ')+esc(m.author)+' · '+esc(m.license)+' · '+link(m.page,'source')+'</p>'};
function preview(d){
  open=d;const done=d.status==='published';
  const b=(a,l,p)=>'<button type="button" data-ai="'+a+'"'+(p?' class="pri"':'')+'>'+l+'</button>';
  $('#ai').innerHTML='<div class="row">'+b('reload','Back')+'</div><div class="box"><p class="mu">'+esc(catName(d.category))+' · '+NAME[d.status]+(d.model?' · written by '+esc(d.model):'')+'</p><h2>'+esc(d.headline||d.topic)+'</h2>'+picture(d)+'<p class="aitext">'+esc(d.body||'No article yet.')+'</p></div>'+
    (d.flags.length?'<div class="box"><h3>Check before approving</h3>'+d.flags.map(f=>'<p>• '+esc(f)+'</p>').join('')+'</div>':'')+
    '<div class="box"><h3>Sources</h3>'+d.sources.map(s=>'<p>'+link(s.url,s.outlet+': '+s.title)+'<br><span class="mu">'+esc(s.summary)+'</span></p>').join('')+'</div>'+
    (d.rejected_reason?'<p class="mu">Rejected because: '+esc(d.rejected_reason)+'</p>':'')+
    (done?'<p class="mu">Published '+esc(when(d.published_at))+'. Manage it in News.</p>':'<div class="row">'+
      (d.status==='approved'?b('publish','Publish now',1):(d.headline?b('approvepub','Approve and publish',1)+b('approve','Approve'):''))+
      (d.headline?b('edit','Edit'):'')+b('research','Request more research')+b('save','Save for later')+b('reject','Reject')+'</div>');
  scrollTo(0,0);
}
function editor(d){
  const cur=d.image?d.image_options.findIndex(o=>o.url===d.image.url):-1;
  $('#ai').innerHTML='<div class="box"><h3>Edit story</h3><p><label>Headline<input id="aih" maxlength="160"></label></p><p><label>Article<textarea id="aib" rows="18" maxlength="7000"></textarea></label></p>'+
    '<p><label>Category<select id="aic">'+CAT.map(c=>'<option value="'+c[0]+'">'+c[1]+'</option>').join('')+'</select></label></p>'+
    '<p><label>Image<select id="aii"><option value="-1">No image</option>'+d.image_options.map((o,i)=>'<option value="'+i+'">'+esc(o.title+' ('+o.license+')')+'</option>').join('')+'</select></label></p><div id="aip">'+picture(d)+'</div>'+
    '<div class="row"><button type="button" class="pri" data-ai="savedit">Save changes</button><button type="button" data-ai="cancel">Cancel</button></div></div>';
  $('#aih').value=d.headline;$('#aib').value=d.body;$('#aic').value=d.category;$('#aii').value=cur;
  $('#aii').onchange=e=>{$('#aip').innerHTML=picture({image:d.image_options[e.target.value]})};
}
async function activity(box){
  const day=new Date();day.setUTCHours(0,0,0,0);
  const [[s],jobs,usage]=await Promise.all([get('ai_news_settings?select=*'),get('ai_news_jobs?select=*&order=started_at.desc&limit=10'),get('ai_news_usage?select=*&at=gte.'+day.toISOString()+'&order=at.desc&limit=1000')]);
  if(!box.isConnected||tab!==5)return;
  const ok=usage.filter(u=>u.ok).length,cost=usage.reduce((n,u)=>n+Number(u.cost||0),0);
  box.innerHTML='<div class="box"><h3>Today (UTC)</h3><p>'+usage.length+' of '+s.daily_request_limit+' free-model requests used · '+ok+' successful · cost $'+cost+'</p><p class="mu">Next collection: '+esc(s.enabled?when(s.next_collect_at):'switched off')+'</p><div id="aik" class="mu">Checking the OpenRouter key...</div><div class="row"><button type="button" data-ai="run">Collect now</button><button type="button" data-ai="reload">Refresh</button></div></div>'+
    '<div class="box"><h3>Schedule and limits</h3><p><label><input type="checkbox" id="ais-on"'+(s.enabled?' checked':'')+'> Automatic collection on</label></p>'+
    '<p><label>Collect every (hours, 1 to 24)<input id="ais-h" type="number" min="1" max="24" step="0.5" value="'+s.interval_minutes/60+'"></label></p>'+
    '<p><label>Stories per collection (1 to 20)<input id="ais-n" type="number" min="1" max="20" value="'+s.stories_per_run+'"></label></p>'+
    '<p><label>Daily request limit (OpenRouter allows 50 free a day, or 1000 after $10 of credit)<input id="ais-d" type="number" min="0" max="1000" value="'+s.daily_request_limit+'"></label></p>'+
    '<p><label>Preferred free models, one per line (optional, must end in :free)<textarea id="ais-m" rows="3">'+esc(s.preferred_models.join('\n'))+'</textarea></label></p><div class="row"><button type="button" class="pri" data-ai="settings">Save</button></div></div>'+
    '<div class="box"><h3>Recent runs</h3>'+(jobs.map(j=>{const m=j.summary||{};return '<p><b>'+esc(j.status)+'</b> · '+esc(when(j.started_at))+'<br><span class="mu">'+esc([m.queued!=null?m.queued+' stories picked from '+m.feed_items+' headlines':'',m.written!=null?m.written+' written':'',m.stopped,m.error,(m.feeds_failed||[]).length?'feeds that failed: '+m.feeds_failed.join(', '):''].filter(Boolean).join(' · '))+'</span></p>'}).join('')||'<p class="mu">No runs yet.</p>')+'</div>'+
    '<div class="box"><h3>Requests today</h3>'+(usage.slice(0,25).map(u=>'<p class="mu">'+esc(when(u.at))+' · '+esc(u.model)+' · '+(u.ok?'ok':esc(u.note||'no reply'))+'</p>').join('')||'<p class="mu">None yet.</p>')+'</div>';
  fn({action:'status'}).then(r=>{const k=$('#aik');if(k)k.textContent=!r.key_set?'OpenRouter key missing: add a Supabase Edge Function secret named OPENROUTER_API_KEY.':(r.account&&r.account.valid?'OpenRouter key works. ':'OpenRouter rejected the key. ')+r.models.length+' free models available, first choice '+(r.models[0]||'none')+'.'}).catch(e=>{const k=$('#aik');if(k)k.textContent=alt(e.message)});
}
const act=(id,a,x)=>rpc('ai_news_review',{p_id:id,p_action:a,...x});
addEventListener('click',async e=>{
  const b=e.target.closest('[data-ai]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();
  const what=b.dataset.ai,d=b.dataset.i!=null?list[b.dataset.i]:open;
  try{
    if(what==='reload'){open=null;return load()}
    if(what==='preview')return preview(d);
    if(what==='edit')return editor(d);
    if(what==='cancel')return preview(d);
    b.disabled=true;
    if(what==='run'){await fn({action:'run'});toast('Collecting. Stories appear in a few minutes.');return setTimeout(load,4000)}
    if(what==='settings'){
      await rpc('ai_news_save_settings',{p_enabled:$('#ais-on').checked,p_interval:Math.round($('#ais-h').value*60),p_daily:Number($('#ais-d').value),p_per_run:Number($('#ais-n').value),p_models:$('#ais-m').value.split(/\s+/).filter(Boolean)});
      toast('Saved');return load();
    }
    if(what==='savedit'){
      await act(d.id,'edit',{p_headline:$('#aih').value,p_body:$('#aib').value,p_category:$('#aic').value,p_image:Number($('#aii').value)});
      const [n]=await get('ai_news_drafts?select=*&id=eq.'+d.id);toast('Saved. Approve it when you are ready.');return preview(n);
    }
    if(what==='approvepub'||what==='publish'){
      if(!confirm('Publish "'+d.headline+'" to the News screen?'))return void(b.disabled=false);
      if(what==='approvepub'){await act(d.id,'approve');d.status='approved'}
      await fn({action:'publish',id:d.id});toast('Published to News');
    }else if(what==='reject'||what==='research'){
      const note=prompt(what==='reject'?'Why reject it? (optional)':'What should be checked? (optional)');
      if(note===null)return void(b.disabled=false);
      await act(d.id,what,{p_note:note});toast(what==='reject'?'Rejected':'Sent back for more research');
    }else{await act(d.id,what);toast(what==='approve'?'Approved. Publish it when ready.':'Saved for later')}
    open=null;load();
  }catch(x){b.disabled=false;toast(alt(x.message))}
},true);
route();
})();
