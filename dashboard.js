/* Engagement dashboard for the super admin: 7, 14, 30 and 90 day windows. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='4px 4px 0 0';b.onclick=run;box.append(b);return b};
function bars(box,title,data){
  box.append(el('b','',title));
  const rows=Object.entries(data).sort((a,b)=>b[1]-a[1]),max=rows.length?rows[0][1]:1;
  if(!rows.length)box.append(el('p','','Nothing in this period.'));
  rows.forEach(([k,v])=>{const bar=el('div');bar.style.cssText='height:8px;border-radius:4px;background:#3d9bfc;width:'+Math.max(3,v/max*100)+'%';box.append(el('small','',k+': '+v),bar)});
}
function open(){
  const over=el('div'),card=el('div','glass card');let days=7,user='',turn=0;
  over.style.cssText='position:fixed;inset:0;z-index:9980;background:#000c;display:flex;align-items:center;justify-content:center;padding:14px';
  card.style.cssText='width:100%;max-width:460px;max-height:92vh;overflow:auto;background:#10131b;color:#fff';
  over.append(card);document.body.append(over);
  async function draw(){
    const n=++turn;card.textContent='Loading...';
    let d,error;try{d=await rpc('engagement_dashboard',{p_days:days,p_username:user||null})}catch(e){error=e.message||'Could not load'}
    if(n!==turn)return;card.textContent='';
    card.append(el('h3','','Engagement'+(user?' \u00b7 @'+user:'')));
    [7,14,30,90].forEach(x=>{const b=button(card,x+' days',()=>{days=x;draw()});if(x===days)b.style.outline='2px solid #3d9bfc'});
    button(card,user?'All accounts':'One account',()=>{user=user?'':(prompt('Username')||'').trim().replace(/^@/,'');draw()});
    if(error)card.append(el('p','',error));
    else{
      const change=d.previous?Math.round((d.points-d.previous)/d.previous*100):null;
      card.append(el('h2','',d.points+' points'),el('p','',d.people+' different people \u00b7 '+(change===null?'no earlier figure to compare':(change>=0?'+':'')+change+'% on the previous '+days+' days')));
      bars(card,'By action (count)',d.actions);bars(card,'By category (points)',d.categories);
      card.append(el('b','','Top accounts'));
      d.top.forEach(t=>button(card,(t.flag?'\u26a0\ufe0f ':'')+'@'+t.name+' \u00b7 '+t.points+' pts \u00b7 '+t.people+' people',()=>{user=t.name;draw()}));
      card.append(el('p','','\u26a0\ufe0f means very few people, or one person giving over 30% of the points. Check before rewarding.'));
    }
    button(card,'Close',()=>over.remove());
  }
  draw();
}
let superAdmin=false,asked=false;
const go=el('button','fol','Engagement');
go.style.cssText='position:fixed;left:12px;bottom:calc(190px + env(safe-area-inset-bottom));z-index:690;padding:10px 14px;display:none';
go.onclick=open;document.body.append(go);
setInterval(()=>{
  if(XDB.live()&&!asked){asked=true;rpc('premium_status').then(s=>superAdmin=s.super).catch(()=>{asked=false})}
  go.style.display=superAdmin&&XDB.live()&&/^(Settings|MyProfile)$/.test(String(CUR))?'block':'none';
},800);
})();
