/* Users > Premium plans (super admin): plans with their features, the premium switch, subscriber content and the seller pass price. */
(()=>{
const NAME='Premium plans';
const FEATURES={no_ads:'No home or live ads',anonymous_posts:'Anonymous posts',go_live:'Going live',private_groups:'Private groups',view_once_xdrop:'View once and XDrop on the feed',subscriber_content:'Selling subscriber content (verified creators)'};
const TIERS={user:'Normal users',business:'Verified businesses',creator:'Verified creators',news:'Verified news channels',music:'Verified musicians',podcast:'Verified podcasts',movies:'Verified movie publishers'};
if(!D.users[3].split(',').includes(NAME))D.users[3]+=','+NAME;
const rpc=(f,a={})=>xtApi('/rest/v1/rpc/'+f,'POST',a);
const naira=k=>'\u20a6'+(Number(k||0)/100).toLocaleString();
let turn=0;
async function fill(box,t){
  const [plans,status,price,mode]=await Promise.all([xtApi('/rest/v1/premium_plans?select=*&active=is.true&order=price_kobo'),rpc('premium_status'),rpc('admin_seller_price'),rpc('admin_subscriber_mode',{p_mode:null})]);
  if(t!==turn||!box.isConnected)return;
  const inp='style="display:block;width:100%;margin:6px 0"';
  box.innerHTML=`<div class="box"><h3>Plans on sale</h3>${plans.map(p=>`<div class="line"><span><b>${esc(p.name)}</b> \u00b7 ${esc(TIERS[p.tier]||p.tier)} \u00b7 ${p.days} days<br><span class="mu">${esc((p.features||[]).map(f=>FEATURES[f]||f).join(', ')||'All features')}</span></span><span><b>${naira(p.price_kobo)}</b> <button data-pm="remove" data-id="${p.id}">Remove</button></span></div>`).join('')||'<p class="mu">No plans yet.</p>'}</div>
  <div class="box"><h3>New plan</h3><label>Who can buy it<select id="pmT" ${inp}>${Object.entries(TIERS).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><input id="pmN" placeholder="Plan name" maxlength="40" ${inp}><input id="pmP" type="number" min="1" placeholder="Price in naira" ${inp}><input id="pmD" type="number" min="1" value="30" aria-label="Days" ${inp}>
  <p>Features this plan unlocks</p>${Object.entries(FEATURES).map(([v,l])=>`<label style="display:block;padding:6px 0"><input type="checkbox" class="pmF" value="${v}"> ${l}</label>`).join('')}<button class="pri" data-pm="add">Create plan</button></div>
  <div class="box"><h3>Subscriber content</h3><p class="mu">Only verified creators can ever sell it.</p><select id="pmM" ${inp}>${[['off','Off'],['verified','On: all verified creators'],['premium','On: verified creators with a premium plan']].map(([v,l])=>`<option value="${v}"${v===mode?' selected':''}>${l}</option>`).join('')}</select><button data-pm="mode">Save</button></div>
  <div class="box"><h3>Seller pass price per day</h3><input id="pmS" type="number" min="1" value="${price/100}" aria-label="Price per day in naira" ${inp}><button data-pm="price">Save price</button></div>
  <div class="box"><p>Premium rules are <b>${status.enforce?'ON: free users are limited':'OFF: everyone can use these features'}</b>.</p><button data-pm="enforce" data-on="${status.enforce?'':'1'}">Turn rules ${status.enforce?'OFF':'ON'}</button></div>`;
}
const prev=render;
render=function(){
  prev();const tabs=$('main .tabs');
  if(key!=='users'||!xtMe()||!tabs||!can(key)||D[key][3].split(',')[tab]!==NAME)return;
  while(tabs.nextSibling)tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend','<div id="pmbox"><div class="skel"></div></div>');
  const box=$('#pmbox'),t=++turn;
  fill(box,t).catch(e=>{if(t===turn)box.innerHTML='<p role="alert">'+esc(e.message)+'</p>'});
};
addEventListener('click',async e=>{
  const b=e.target.closest('[data-pm]');if(!b)return;
  e.stopPropagation();
  const a=b.dataset.pm,v=id=>document.getElementById(id).value.trim();
  try{
    if(a==='add'){
      const features=[...document.querySelectorAll('.pmF:checked')].map(x=>x.value),price=Math.round(+v('pmP')*100),days=+v('pmD');
      if(!v('pmN')||!(price>0)||!(days>0)||!features.length)return alert('Add a name, price, days and at least one feature');
      b.disabled=true;await rpc('premium_admin',{p_action:'add',p:{tier:v('pmT'),name:v('pmN'),price_kobo:price,days,features}});
    }else if(a==='remove'){if(!confirm('Stop selling this plan?'))return;await rpc('premium_admin',{p_action:'remove',p:{id:b.dataset.id}})}
    else if(a==='mode'){await rpc('admin_subscriber_mode',{p_mode:v('pmM')});alert('Saved')}
    else if(a==='price'){await rpc('admin_seller_price',{p_price_minor:Math.round(+v('pmS')*100)});alert('Price saved')}
    else{if(!confirm('Change the premium rules for everyone?'))return;await rpc('premium_admin',{p_action:'enforce',p:{on:!!b.dataset.on}})}
    render();
  }catch(x){b.disabled=false;alert(x.message)}
},true);
})();
