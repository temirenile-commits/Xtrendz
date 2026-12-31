/* Feed and trending settings, a tab under Discovery for the top staff level. Loaded after controls.js. */
(()=>{
const TAB='Feed & trending';
const rpc=(f,a={})=>xtApi('/rest/v1/rpc/'+f,'POST',a);
const FIELDS=[['trend_score','Engagement score needed to trend'],['window_hours','Time window for that score (hours)'],['w_like','Points per like'],['w_comment','Points per comment'],['w_save','Points per save'],['w_repost','Points per repost or share']];
const SOURCES=[['trending','Trending'],['fresh','Fresh, not yet trending'],['interest','Your interests'],['mutual','Mutuals']];
const field=(id,label,value)=>`<label class="fl"><span>${label}</span><input id="${id}" type="number" min="0" value="${esc(value)}"></label>`;
let turn=0;
const prev=render;
render=function(){
  if(D.discovery){
    const tabs=D.discovery[3].split(',').filter(t=>t&&t!==TAB);
    if(xtMe()===3)tabs.push(TAB);
    D.discovery[3]=tabs.join(',');
  }
  prev();
  const bar=$('main .tabs');
  if(key!=='discovery'||!bar||xtMe()!==3||D.discovery[3].split(',')[tab]!==TAB)return;
  while(bar.nextSibling)bar.nextSibling.remove();
  bar.insertAdjacentHTML('afterend','<div id="fd">Loading...</div>');
  const box=$('#fd'),t=++turn;
  rpc('feed_config_get').then(c=>{
    if(t!==turn||!box.isConnected)return;
    const mix=(who,title)=>`<div class="box"><h3>${title}</h3><p class="mu">Posts from each source in every 20</p>${SOURCES.map(([k,l])=>field('fd_'+who+'_'+k,l,c.mix[who][k])).join('')}</div>`;
    box.innerHTML='<div class="grid"><div class="box"><h3>Trending</h3>'+FIELDS.map(([k,l])=>field('fd_'+k,l,c[k])).join('')+'</div>'+mix('new','New users')+mix('existing','Existing users')+'</div><div class="row"><button class="pri" id="fdSave">Save</button></div>';
    $('#fdSave').onclick=async()=>{
      const n=id=>Number(document.getElementById('fd_'+id).value);
      const p={mix:{}};
      FIELDS.forEach(([k])=>p[k]=n(k));
      ['new','existing'].forEach(w=>p.mix[w]=Object.fromEntries(SOURCES.map(([k])=>[k,n(w+'_'+k)])));
      try{await rpc('feed_config_set',{p});toast('Saved')}catch(e){toast(e.message)}
    };
  }).catch(e=>{if(t===turn&&box.isConnected)box.textContent='Could not load: '+e.message});
};
})();
