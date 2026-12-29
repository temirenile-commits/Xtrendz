/* Xtrendz wallet screens. The server enforces every rule; feature switches decide which buttons work. */
(()=>{
UI.wallet='<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11v3M20 12h-5a2 2 0 0 0 0 4h5"/>';
SEC.splice(SEC.findIndex(x=>x.id==='chats')+1,0,{id:'wallet',l:'Wallet',i:'wallet',t:[['XtWallet','Wallet'],['XtGroupWallets','Group wallets']]});
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xw-wallet h2{margin:0 0 14px}.xw-money{font-size:34px;font-weight:700;color:#10c454;overflow-wrap:anywhere}
.xw-wallet small{opacity:.7}
.xw-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:18px 0;padding-bottom:18px;border-bottom:1px solid #8884}
.xw-tile{font:inherit;font-weight:700;color:inherit;background:#8883;border:0;border-radius:14px;min-width:0;padding:14px 4px;display:flex;flex-direction:column;align-items:center;gap:10px;cursor:pointer}
.xw-tile:disabled{opacity:.4}
.xw-link{font:inherit;color:inherit;background:none;border:0;padding:12px 0 0;text-decoration:underline;cursor:pointer}
.xw-tx{display:flex;align-items:center;gap:12px;padding:12px 0}.xw-tx>i{flex:none;width:28px;font-style:normal;font-size:22px;text-align:center}
.xw-tx div{min-width:0}.xw-tx b,.xw-tx small{display:block;overflow-wrap:anywhere}.xw-tx div:last-child{margin-left:auto;text-align:right;flex:none}
.xw-in{color:#10c454}`}));
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const api=async body=>{const r=await fetch(SB.url+'/functions/v1/wallet-api',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'The payment service is not available');return d};
const card=h=>"<div class='glass card'>"+h+"</div>";
const ngn=k=>k==null?'\u20a6 --':new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(k/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
const why=e=>/could not find the function/i.test(e.message)?'The wallet is not switched on yet.':e.message;
const done=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));return r};
const btn=(l,f,off)=>{const b=document.createElement('button');b.className='fol';b.style.margin='4px';b.textContent=l;b.disabled=!!off;b.onclick=async()=>{b.disabled=true;try{await f()}catch(e){toast(why(e))}b.disabled=false};return b};
const svg=d=>"<svg width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>"+d+"</svg>";
const ICONS={add:svg("<circle cx='12' cy='12' r='9'/><path d='M12 8v8M8 12h8'/>"),send:svg("<path d='M21 3L3 10l7 3 3 7zM10 13l11-10'/>"),earn:svg("<path d='M4 20V11M10 20V5M16 20v-6M22 20H2'/>"),crown:svg("<path d='M3 8l4 4 5-7 5 7 4-4-2 11H5z'/>"),drop:svg("<path d='M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 6 7 4.5S10 2 12 7c2-5 5-4 5-2.5S15 7 12 7'/>"),bank:svg("<path d='M3 9l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18'/>")};
const tile=(icon,label,f,off)=>{const b=btn(label,f,off);b.className='xw-tile';b.style.margin='0';b.innerHTML=ICONS[icon]+'<span>'+label+'</span>';return b};
const words=s=>{const t=String(s||'').replace(/_/g,' ');return t.charAt(0).toUpperCase()+t.slice(1)};
const txRow=t=>{const inward=t.direction==='in',group=/group|contribution|community/i.test(t.type);
  return "<div class='xw-tx'><i class='"+(inward?'xw-in':'')+"'>"+(group?'\ud83d\udc65':inward?'\u2199':'\u2197')+"</i><div><b>"+esc(words(t.type))+"</b><small>"+esc(t.counterparty||'')+"</small></div><div><b class='"+(inward?'xw-in':'')+"'>"+(inward?'+':'\u2212')+ngn(t.amount)+"</b><small>"+esc(words(t.status))+"</small></div></div>"};
function form(box,fields,label,run){
  box.innerHTML=card(fields.map(([k,t,type])=>"<div class='fld'><label>"+t+"</label><input data-k='"+k+"' type='"+(type||'text')+"' autocomplete='off'></div>").join(''));
  box.firstChild.appendChild(btn(label,()=>{const v={};box.querySelectorAll('[data-k]').forEach(i=>v[i.dataset.k]=i.value.trim());return run(v)}));
}
async function show(box,c){
  const s=await rpc('wallet_summary',{p_community:c||null}),f=s.features||{},again=()=>show(box,c);
  box.innerHTML="<div class='glass card xw-wallet'><h2>"+(c?'Group Wallet':'Xtrend Wallet')+"</h2><div class='xw-money'>"+ngn(s.available)+"</div><small>Available balance \u00b7 Held "+ngn(s.held)+" \u00b7 Pending "+ngn(s.pending)+"</small><p style='overflow-wrap:anywhere;margin:8px 0 0'><small>Wallet address:</small> <b>"+esc(s.address)+"</b></p><div class='xw-tiles'></div><div></div></div><div></div><div></div><div></div>";
  const [head,bar,panel,list]=box.children,tiles=head.querySelector('.xw-tiles'),history=tiles.nextElementSibling,key=()=>crypto.randomUUID(),ok=async m=>{toast(m);await again()};
  if(!c){
    tiles.append(tile('add','Add money',()=>form(panel,[['a','Amount in naira']],'Continue to payment',async v=>{location.href=(await api({action:'deposit',amount:kobo(v.a)})).checkoutUrl}),!f.deposits),
      tile('send','Transfer',()=>{const k=key();form(panel,[['to','Recipient wallet address'],['a','Amount in naira'],['pin','6-digit PIN','password']],'Send',async v=>{done(await rpc('wallet_transfer',{p_to_address:v.to,p_amount:kobo(v.a),p_idempotency_key:k,p_pin:v.pin}));await ok('Sent')})},!f.transfers));
    const pin=btn(s.has_pin?'Change PIN':'Set up wallet',()=>form(panel,[...(s.has_pin?[['old','Current PIN','password']]:[]),['pin','New 6-digit PIN','password']],s.has_pin?'Save PIN':'Finish setup',async v=>{done(await rpc('wallet_set_pin',{p_pin:v.pin,p_current:v.old||null}));await ok('PIN saved')}));
    pin.className='xw-link';pin.style.margin='0';head.querySelector('small').parentNode.insertBefore(pin,tiles);
    if(!s.has_pin){pin.click();bar.append(Object.assign(document.createElement('p'),{textContent:'Set up your wallet: choose a 6-digit PIN below.'}))}
  }
  else tiles.append(tile('add','Contribute',()=>{const k=key();form(panel,[['a','Amount in naira'],['pin','Your 6-digit wallet PIN','password']],'Send to group wallet',async v=>{done(await rpc('wallet_transfer',{p_to_address:s.address,p_amount:kobo(v.a),p_idempotency_key:k,p_pin:v.pin,p_note:'Group contribution'}));await ok('Sent to the group wallet')})},!f.transfers));
  if(!c||s.can_approve){
    tiles.append(tile('bank','Withdraw',async()=>{
      const banks=await rpc('wallet_bank_accounts',{p_community:c||null});panel.innerHTML='';
      banks.forEach(b=>panel.append(btn(b.bank_name+' \u2022'+b.last4,()=>{const k=key();form(panel,[['a','Amount in naira'],['pin','6-digit PIN','password']],'Request withdrawal',async v=>{done(await rpc('wallet_request_withdrawal',{p_bank_account:b.id,p_amount:kobo(v.a),p_idempotency_key:k,p_pin:v.pin,p_community:c||null}));await ok('Withdrawal requested')})})));
      panel.append(btn('Add bank account',async()=>{const all=(await api({action:'banks'})).banks;form(panel,[['n','10-digit account number'],['b','Bank name']],'Save account',async v=>{const hit=all.filter(x=>x.name.toLowerCase().includes(v.b.toLowerCase()));const x=hit.find(x=>x.name.toLowerCase()===v.b.toLowerCase())||(hit.length===1&&hit[0]);if(!v.b||!x)throw new Error('Type the full bank name');await api({action:'add_bank',accountNumber:v.n,bankCode:x.code,communityId:c});await ok('Bank account saved')})}));
    },!f.withdrawals));
  }
  /* each of these opens its own page */
  if(!c)tiles.append(tile('earn','Earnings',()=>openS('Earnings')),tile('crown','Premium',()=>openS('MyPremium')),tile('drop','XDrop',()=>openS('SendXDrop')));
  if(!tiles.children.length)tiles.remove();
  if(c&&s.can_approve){
    for(const w of await rpc('wallet_pending_approvals',{p_community:c})){
      if(w.mine||w.status!=='pending_approval')continue;
      const row=document.createElement('div');row.className='glass card';row.textContent=(w.requested_by||'Someone')+' requests '+ngn(w.amount)+'. '+(w.reason||'');
      [['Approve',true],['Reject',false]].forEach(([l,yes])=>row.append(btn(l,()=>form(panel,[['pin','6-digit PIN','password']],l+' '+ngn(w.amount),async v=>{done(await rpc('wallet_decide_withdrawal',{p_withdrawal:w.id,p_approve:yes,p_pin:v.pin}));await ok('Recorded')}))));
      bar.after(row);
    }
  }
  try{const h=await rpc('wallet_history',{p_community:c||null});history.innerHTML='<b>Recent transactions</b>'+(h.map(txRow).join('')||'<p>No transactions yet</p>')}
  catch(e){history.textContent='Transaction history is not visible to you.'}
}
const later=(id,f)=>setTimeout(()=>{const b=$(id);if(b)f(b).catch(e=>b.innerHTML=card(esc(why(e))))},30);
window.xtWalletShow=show;
S.XtWallet=()=>{later('xtw',b=>show(b));return "<div id='xtw'>"+card('Loading...')+"</div>"};
async function groups(box){
  const mine=(await XDB.rest('community_members?select=community_id,role,status&user_id=eq.'+AUTH.uid())).filter(m=>m.status!=='banned');
  const rows=mine.length?await XDB.rest('communities?select=id,name,owner_id&id=in.('+mine.map(m=>m.community_id).join(',')+')'):[];
  box.innerHTML=rows.length?'':card('You are not in any groups yet.');
  const open=document.createElement('div');
  rows.forEach(g=>box.append(btn(g.name,async()=>{
    try{await show(open,g.id)}catch(e){open.innerHTML=card(esc(why(e)));if(g.owner_id===AUTH.uid())open.append(btn('Activate group wallet',async()=>{await rpc('group_wallet_activate',{p_community:g.id});await show(open,g.id)}))}
  })));
  box.append(open);
}
S.XtGroupWallets=()=>{later('xtgw',groups);return "<div id='xtgw'>"+card('Loading...')+"</div>"};
buildNav();setAct(secOf(CUR));badges();
})();
