/* Profile page: staff dashboard link, plus reporting, appeals, policies and marketplace for everyone. */
(()=>{
let staff=false,asked=false;
const row=(label,run)=>{const b=document.createElement('button');b.className='xtline';b.style.cssText='font:inherit;color:inherit;background:none;border:0';b.textContent=label+' \u203a';b.onclick=async e=>{e.stopPropagation();try{await run()}catch(x){toast(x.message||'Something went wrong')}};return b};
const send=async(table,data,done)=>{await XDB.rest(table,'POST',data,'return=minimal');toast(done)};
const report=async()=>{const type=(prompt('What are you reporting? user, comment, story, message, community, movie, live, listing or other')||'').trim().toLowerCase();if(!type)return;
  const target=prompt('Who or what? (username, title or link)');const details=target&&prompt('What happened?');if(details)await send('content_reports',{target_type:type,target,details},'Report sent')};
const appeal=async()=>{const message=prompt('Which decision are you appealing, and why?');if(message)await send('appeals',{message},'Appeal sent')};
const policies=async()=>{const r=await XDB.rest('policies?select=title,body&status=eq.published&order=created_at.desc');alert(r.map(p=>p.title+'\n\n'+p.body).join('\n\n———\n\n')||'No policies published yet')};
const market=async()=>{const r=await XDB.rest('market_listings?select=title,description,price_minor&status=eq.approved&order=created_at.desc&limit=30');
  const text=r.map(x=>x.title+' — ₦'+(x.price_minor/100).toLocaleString()+'\n'+x.description).join('\n\n')||'No listings yet';
  if(!confirm(text+'\n\nSell something? (seller accounts only)'))return;
  const title=prompt('Item name');const price=title&&Number(prompt('Price in naira'));if(!(price>=0)||!title)return;
  await send('market_listings',{title,price_minor:Math.round(price*100),description:prompt('Description')||''},'Listing sent for review')};
function add(){
  const box=$('xtp');if(!box||!XDB.live()||$('xtadmin'))return;
  if(!asked){asked=true;XDB.rest('rpc/my_admin','POST',{}).then(m=>{staff=m.super||m.admin||m.mod;const s=$('xtadmin');if(s)s.remove()}).catch(()=>{asked=false})}
  const s=document.createElement('section');s.className='xtsec';s.id='xtadmin';
  if(staff)s.append(row('Admin dashboard',()=>{location.href='/admin/'}));
  s.append(row('Marketplace',market),row('Report a problem',report),row('Appeal a decision',appeal),row('Policies',policies));
  box.appendChild(s);
}
setInterval(add,1000);
})();
