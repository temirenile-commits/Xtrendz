/* Xtrendz wallet screens. The server enforces every rule; feature switches decide which buttons work. */
(()=>{
UI.wallet='<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11v3M20 12h-5a2 2 0 0 0 0 4h5"/>';
SEC.splice(SEC.findIndex(x=>x.id==='chats')+1,0,{id:'wallet',l:'Wallet',i:'wallet',t:[['XtWallet','Wallet'],['XtGroupWallets','Group wallets']]});
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const api=async body=>{const r=await fetch(SB.url+'/functions/v1/wallet-api',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'The payment service is not available');return d};
const card=h=>"<div class='glass card'>"+h+"</div>";
const ngn=k=>k==null?'\u20a6 --':new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(k/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
const why=e=>/could not find the function/i.test(e.message)?'The wallet is not switched on yet.':e.message;
const done=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));return r};
const btn=(l,f,off)=>{const b=document.createElement('button');b.className='fol';b.style.margin='4px';b.textContent=l;b.disabled=!!off;b.onclick=async()=>{b.disabled=true;try{await f()}catch(e){toast(why(e))}b.disabled=false};return b};
function form(box,fields,label,run){
  box.innerHTML=card(fields.map(([k,t,type])=>"<div class='fld'><label>"+t+"</label><input data-k='"+k+"' type='"+(type||'text')+"' autocomplete='off'></div>").join(''));
  box.firstChild.appendChild(btn(label,()=>{const v={};box.querySelectorAll('[data-k]').forEach(i=>v[i.dataset.k]=i.value.trim());return run(v)}));
}
async function show(box,c){
  const s=await rpc('wallet_summary',{p_community:c||null}),f=s.features||{},again=()=>show(box,c);
  box.innerHTML=card("<small>Available balance</small><h2>"+ngn(s.available)+"</h2><small>Held "+ngn(s.held)+" \u00b7 Pending "+ngn(s.pending)+"</small><p style='overflow-wrap:anywhere'>Wallet address: <b>"+esc(s.address)+"</b></p>")+"<div></div><div></div><div></div>";
  const [,bar,panel,list]=box.children,key=()=>crypto.randomUUID(),ok=async m=>{toast(m);await again()};
  if(!c){
    bar.append(btn('Add money',()=>form(panel,[['a','Amount in naira']],'Continue to payment',async v=>{location.href=(await api({action:'deposit',amount:kobo(v.a)})).checkoutUrl}),!f.deposits),
      btn('Transfer',()=>{const k=key();form(panel,[['to','Recipient wallet address'],['a','Amount in naira'],['pin','6-digit PIN','password']],'Send',async v=>{done(await rpc('wallet_transfer',{p_to_address:v.to,p_amount:kobo(v.a),p_idempotency_key:k,p_pin:v.pin}));await ok('Sent')})},!f.transfers),
      btn(s.has_pin?'Change PIN':'Set up wallet',()=>form(panel,[...(s.has_pin?[['old','Current PIN','password']]:[]),['pin','New 6-digit PIN','password']],s.has_pin?'Save PIN':'Finish setup',async v=>{done(await rpc('wallet_set_pin',{p_pin:v.pin,p_current:v.old||null}));await ok('PIN saved')})));
  }
  if(!c&&!s.has_pin){bar.lastChild.click();bar.before(Object.assign(document.createElement('p'),{textContent:'Set up your wallet: choose a 6-digit PIN below.'}))}
  if(!c||s.can_approve){
    bar.append(btn('Withdraw',async()=>{
      const banks=await rpc('wallet_bank_accounts',{p_community:c||null});panel.innerHTML='';
      banks.forEach(b=>panel.append(btn(b.bank_name+' \u2022'+b.last4,()=>{const k=key();form(panel,[['a','Amount in naira'],['pin','6-digit PIN','password']],'Request withdrawal',async v=>{done(await rpc('wallet_request_withdrawal',{p_bank_account:b.id,p_amount:kobo(v.a),p_idempotency_key:k,p_pin:v.pin,p_community:c||null}));await ok('Withdrawal requested')})})));
      panel.append(btn('Add bank account',async()=>{const all=(await api({action:'banks'})).banks;form(panel,[['n','10-digit account number'],['b','Bank name']],'Save account',async v=>{const hit=all.filter(x=>x.name.toLowerCase().includes(v.b.toLowerCase()));const x=hit.find(x=>x.name.toLowerCase()===v.b.toLowerCase())||(hit.length===1&&hit[0]);if(!v.b||!x)throw new Error('Type the full bank name');await api({action:'add_bank',accountNumber:v.n,bankCode:x.code,communityId:c});await ok('Bank account saved')})}));
    },!f.withdrawals));
  }
  if(c&&s.can_approve){
    for(const w of await rpc('wallet_pending_approvals',{p_community:c})){
      if(w.mine||w.status!=='pending_approval')continue;
      const row=document.createElement('div');row.className='glass card';row.textContent=(w.requested_by||'Someone')+' requests '+ngn(w.amount)+'. '+(w.reason||'');
      [['Approve',true],['Reject',false]].forEach(([l,yes])=>row.append(btn(l,()=>form(panel,[['pin','6-digit PIN','password']],l+' '+ngn(w.amount),async v=>{done(await rpc('wallet_decide_withdrawal',{p_withdrawal:w.id,p_approve:yes,p_pin:v.pin}));await ok('Recorded')}))));
      bar.after(row);
    }
  }
  try{const h=await rpc('wallet_history',{p_community:c||null});list.innerHTML=card('<b>Recent transactions</b>'+(h.map(t=>"<p>"+esc(t.type)+" \u00b7 "+(t.direction==='in'?'+':'\u2212')+ngn(t.amount)+"<br><small>"+esc(t.counterparty||'')+' '+esc(t.status)+"</small></p>").join('')||'<p>No transactions yet</p>'))}
  catch(e){list.innerHTML=card('Transaction history is not visible to you.')}
}
const later=(id,f)=>setTimeout(()=>{const b=$(id);if(b)f(b).catch(e=>b.innerHTML=card(esc(why(e))))},30);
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
