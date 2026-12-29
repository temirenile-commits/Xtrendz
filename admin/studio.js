/* Studio theme, and Users > Performance: each account's engagement. Loaded after live.js. */
(()=>{
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
:root,:root[data-theme],html body{--bg:#0e0e10!important;--pn:#18181b!important;--ln:#2a2a2f!important;--tx:#f4f4f5!important;--mu:#9a9aa2!important;--ac:#e11d2e!important;--wn:#fbbf24!important}
body{background:#0e0e10;color:#f4f4f5}.card,.box{border-radius:12px}.tabs .on,.pri{background:#e11d2e!important;border-color:#e11d2e!important;color:#fff!important}
.st{display:grid;grid-template-columns:minmax(200px,280px) minmax(0,1fr);gap:14px;margin-top:12px}@media(max-width:700px){.st{grid-template-columns:1fr}.st-list{max-height:240px}}
.st-list{max-height:75vh;overflow-y:auto;border:1px solid var(--ln);border-radius:12px;background:var(--pn)}.st-list button{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--ln);border-radius:0;background:none;padding:12px}.st-list button[aria-pressed=true]{background:#e11d2e2e;box-shadow:inset 3px 0 #e11d2e}
.st-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}.st-stats .box b{display:block;font-size:24px}
.st-bars{display:flex;align-items:flex-end;gap:10px;height:180px}.st-bars div{flex:1;text-align:center;font-size:11px;color:var(--mu)}.st-bars i{display:block;background:linear-gradient(#e11d2e,#e11d2e22);border-top:2px solid #ff4655;border-radius:6px 6px 0 0;margin-top:4px}`}));
const NAME='Performance',ACTS=['view','like','comment','save','share','completion'];
if(!D.users[3].split(',').includes(NAME))D.users[3]+=','+NAME;
const rpc=(f,a={})=>xtApi('/rest/v1/rpc/'+f,'POST',a);
let days=14,who='',people=[],turn=0;
const num=n=>Number(n||0).toLocaleString();
const stat=(v,k)=>`<div class="box"><b>${v}</b><span class="mu">${k}</span></div>`;

async function fill(box,t){
  const q=$('#q').value.trim();
  const [data,users]=await Promise.all([rpc('engagement_dashboard',{p_days:days,p_username:who}),rpc('admin_list',{p_view:'users',p_search:q,p_offset:0})]);
  if(t!==turn||!box.isConnected)return;
  people=users.slice(0,25);
  const change=data.previous?Math.round((data.points-data.previous)/data.previous*100)+'%':'New';
  const counts=ACTS.map(a=>Number((data.actions||{})[a]||0)),max=Math.max(1,...counts);
  const cats=Object.entries(data.categories||{}).sort((a,b)=>b[1]-a[1]);
  const user=people.find(p=>p.username===who)||{};
  box.innerHTML=`<div class="st"><div class="st-list"><button data-st="" aria-pressed="${!who}"><b>All accounts</b><span class="mu">Platform total</span></button>${people.map((p,i)=>`<button data-st="${i}" aria-pressed="${p.username===who}"><b>${esc(p.name||p.username)}</b><span class="mu">@${esc(p.username)} \u00b7 ${num(p.followers)} followers${p.verified?' \u00b7 verified':''}</span></button>`).join('')}</div>
  <div><h2>${esc(who?user.name||who:'All accounts')}</h2><div class="row">${[7,14,30,90].map(d=>`<button data-days="${d}" class="${d===days?'pri':''}">${d} days</button>`).join('')}</div>
  <div class="st-stats">${stat(num(data.points),'Engagement points')+stat(change,'Change on previous period')+stat(num(data.people),'People engaging')+stat(num((data.actions||{}).view),'Qualified views')}</div>
  <div class="box"><h3>Engagement by activity</h3><div class="st-bars">${ACTS.map((a,i)=>`<div>${counts[i]}<i style="height:${counts[i]/max*130}px"></i>${a}</div>`).join('')}</div></div>
  <div class="box"><h3>Points by content type</h3>${cats.map(([k,v])=>`<div class="line"><span>${esc(k)}</span><b>${num(v)}</b></div>`).join('')||'<p class="mu">No qualifying engagement in this period.</p>'}</div>
  ${who?'':`<div class="box"><h3>Top earners of points</h3>${(data.top||[]).map(x=>`<div class="line"><span>@${esc(x.name)} <span class="mu">${num(x.people)} people</span></span><b>${num(x.points)}${x.flag?' <span class="tag">Check: few sources</span>':''}</b></div>`).join('')||'<p class="mu">None yet.</p>'}</div>`}</div></div>`;
}
const prev=render;
render=function(){
  prev();const tabs=$('main .tabs');
  if(key!=='users'||!xtMe()||!tabs||!can(key)||D[key][3].split(',')[tab]!==NAME)return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="studio"><div class="skel"></div></div>');
  const box=$('#studio'),t=++turn;
  fill(box,t).catch(e=>{if(t===turn)box.innerHTML='<p role="alert">'+esc(e.message)+'</p>'});
};
addEventListener('click',e=>{
  const b=e.target.closest('[data-st],[data-days]');if(!b)return;
  e.stopPropagation();
  if(b.dataset.days)days=+b.dataset.days;else who=b.dataset.st===''?'':people[+b.dataset.st].username;
  render();
},true);
})();
