/* Settings > Subscription Management: the account's real Premium pass and seller pass.
   Replaces the fixed "No active subscriptions" card; Billing history stays as it is. */
(()=>{
const NAMES={user:'Premium',business:'Premium Business',creator:'Creator',news:'News channel',music:'Musician',podcast:'Podcast',movies:'Movie publisher',seller:'Seller'};
const FEATURES={no_ads:'No home or live ads',anonymous_posts:'Anonymous posts',go_live:'Going live',private_groups:'Private groups',view_once_xdrop:'View once and XDrop on the feed',advertise:'Advertising'};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const card=(box,title)=>{const c=el('div','glass card');if(title)c.append(el('b','',title));box.append(c);return c};
const button=(box,label,run)=>{const b=el('button','btn',label);b.type='button';b.style.cssText='margin-top:10px;padding:10px 18px';b.onclick=run;box.append(b)};
const until=v=>{const d=Math.max(1,Math.ceil((Date.parse(v)-Date.now())/864e5));return 'Active until '+new Date(v).toLocaleDateString()+' ('+d+(d===1?' day':' days')+' left)'};

async function fill(box){
  box.textContent='';card(box).append(el('p','','Loading...'));
  try{
    const [s,passes]=await Promise.all([
      XDB.rest('rpc/premium_status','POST',{}),
      XDB.rest('market_seller_passes?select=ends_at&user_id=eq.'+AUTH.uid()+'&ends_at=gt.'+new Date().toISOString()+'&order=ends_at.desc&limit=1')
    ]);
    box.textContent='';
    const m=s.membership;
    if(m){
      const c=card(box,(NAMES[m.tier]||'Premium')+' pass');
      c.append(el('div','',until(m.expires_at)));
      (s.features||[]).forEach(f=>c.append(el('div','','\u2713 '+(FEATURES[f]||f))));
      button(c,'Extend pass',()=>openS('MyPremium'));
    }
    if(passes[0]){const c=card(box,'Seller pass');c.append(el('div','',until(passes[0].ends_at)))}
    if(!m&&!passes[0]){
      const c=card(box);
      c.append(el('p','',s.premium?'Premium features are included with your account.':'No active subscriptions'));
      if(!s.premium)button(c,'See plans',()=>openS('MyPremium'));
    }else box.append(el('p','','Passes do not renew by themselves.'));
  }catch(e){
    box.textContent='';const c=card(box);c.append(el('p','','Could not load your subscriptions.'));
    button(c,'Retry',()=>fill(box));
  }
}
new MutationObserver(()=>{
  if(!XDB.live())return;
  document.querySelectorAll('div,p,span,b').forEach(e=>{
    if(e.children.length||e.textContent.trim()!=='No active subscriptions'||e.closest('.xtsub'))return;
    const old=e.closest('.card')||e;
    if(old.dataset.xtsub)return;
    old.dataset.xtsub=1;old.style.display='none';
    const box=el('div','xtsub');old.after(box);fill(box);
  });
}).observe(document.body,{childList:true,subtree:true});
})();
