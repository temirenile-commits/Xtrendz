/* AI Guardian: a tab in the admin dashboard for flagged content, appeals, restrictions, activity and settings. */
(()=>{
const TAB='AI Guardian';
const dept=()=>['moderation','reports','safety','discovery'].find(k=>D[k]);
const rpc=(a,p={})=>xtApi('/rest/v1/rpc/mod_admin','POST',{p_action:a,p});
const when=v=>v?new Date(v).toLocaleString():'No end date';
let view='queue',turn=0;
const btn=(a,label,extra='')=>`<button class="pri" data-g="${a}" ${extra}>${label}</button> `;
function card(c){
  const s=c.snapshot||{};
  return `<div class="box"><h3>${esc(c.content_type)} by @${esc(c.username)}</h3><p>${esc(s.title||'')} ${esc(s.body||s.description||'(no text)')}</p>
  <p class="mu">${esc(c.category||'not analysed')} · level ${c.severity??'-'} · confidence ${c.confidence==null?'-':Math.round(c.confidence*100)+'%'} · ${c.quarantined?'HIDDEN':'visible'} · ${esc(c.status)}</p>
  <p>${esc(c.explanation||'')}</p><p class="mu">Rule: ${esc(c.policy_reference||'-')} · earlier confirmed violations: ${c.prior} · ${when(c.created_at)}</p>
  ${(c.appeals||[]).map(a=>`<p><b>Appeal (${esc(a.status)}):</b> ${esc(a.message)}</p>`).join('')}
  ${c.admin_note?`<p><b>Note:</b> ${esc(c.admin_note)}</p>`:''}
  <div data-case="${esc(c.id)}">${btn('restore','Approve and restore')}${btn('uphold','Confirm violation')}${btn('keep','Keep as is')}${btn('warn','Warn')}${btn('reanalyse','Ask AI again')}${btn('note','Add note')}
  <select class="gf">${['post','comment','message','friend_request','group','market','all'].map(f=>`<option value="${f}">${f==='all'?'whole account':f.replace('_',' ')}</option>`).join('')}</select> <input class="gh" type="number" min="1" value="24" style="width:80px"> hours ${btn('restrict','Restrict')}${btn('permanent','Suspend permanently')}</div></div>`;
}
function draw(box){
  const t=++turn;
  box.textContent='Loading...';
  rpc('list',{view}).then(d=>{
    if(t!==turn||!box.isConnected)return;
    const s=d.stats,g=d.config;
    const nav=[['queue','To review'],['appeals','Appeals'],['history','History'],['accounts','Restrictions'],['setup','AI settings']].map(([k,l])=>btn('view',l,`data-v="${k}"`)).join('');
    let body='';
    if(view==='accounts')body=d.restrictions.map(r=>`<div class="box"><b>@${esc(r.username)}</b><p>${esc(r.function)} · ${esc(r.reason)} · by ${esc(r.source)} · ends ${when(r.ends_at)}</p>${btn('lift','Lift now',`data-id="${r.id}"`)}</div>`).join('')||'<p class="mu">No active restrictions.</p>';
    else if(view==='setup')body=`<div class="box"><label class="fl"><span>Moderation on</span><input type="checkbox" id="gOn" ${g.enabled?'checked':''}></label>
      <label class="fl"><span>Hide new posts, comments and stories until checked</span><input type="checkbox" id="gHold" ${g.hold_new?'checked':''}></label>
      <label class="fl"><span>AI requests per day</span><input type="number" id="gLimit" min="0" value="${g.daily_limit}"></label>
      <label class="fl"><span>Preferred free models, one per line</span><textarea id="gModels" rows="3">${esc(g.models.join('\n'))}</textarea></label>${btn('save','Save')}</div>`;
    else body=d.cases.map(card).join('')||'<p class="mu">Nothing here.</p>';
    box.innerHTML=`<p class="mu">To review ${s.needs_review} · waiting for AI ${s.waiting_ai} · AI calls today ${s.calls_today} (${s.failed_today} failed) · overturned ${s.false_positives}${s.last_error?' · last error: '+esc(s.last_error):''}</p><div class="row">${nav}</div>${body}`;
    box.onclick=async e=>{
      const b=e.target.closest('[data-g]');if(!b)return;
      const a=b.dataset.g,wrap=b.closest('[data-case]');
      if(a==='view'){view=b.dataset.v;return draw(box)}
      let p={};
      if(a==='lift')p={id:b.dataset.id};
      else if(a==='save')p={enabled:$('#gOn').checked,hold_new:$('#gHold').checked,daily_limit:Number($('#gLimit').value),models:$('#gModels').value.split('\n')};
      else{
        p={case:wrap.dataset.case};
        if(a==='restrict'){p.function=wrap.querySelector('.gf').value;p.hours=Number(wrap.querySelector('.gh').value)}
        if(a==='note'){
          if(!wrap.querySelector('.gn')){wrap.insertAdjacentHTML('beforeend','<textarea class="gn" placeholder="Internal note, then press Add note again"></textarea>');return}
          p.note=wrap.querySelector('.gn').value;
        }
        if(a==='permanent'&&!b.dataset.sure){b.dataset.sure=1;b.textContent='Tap again to confirm';return}
      }
      b.disabled=true;
      try{await rpc(a==='save'?'config_set':a,p);toast('Done');draw(box)}catch(x){toast(x.message);b.disabled=false}
    };
  }).catch(e=>{if(t===turn&&box.isConnected)box.textContent='Could not load: '+e.message});
}
const prev=render;
render=function(){
  const k=dept();
  if(k){const tabs=D[k][3].split(',').filter(x=>x&&x!==TAB);if(xtMe()>=2)tabs.push(TAB);D[k][3]=tabs.join(',')}
  prev();
  const bar=$('main .tabs');
  if(!k||key!==k||!bar||D[k][3].split(',')[tab]!==TAB)return;
  while(bar.nextSibling)bar.nextSibling.remove();
  bar.insertAdjacentHTML('afterend','<div id="gd"></div>');
  draw($('#gd'));
};
})();
