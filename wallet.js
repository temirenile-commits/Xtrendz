/* Xtrendz wallet screens and nav button. No money moves until the wallet backend is switched on. */
(()=>{
UI.wallet='<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11v3M20 12h-5a2 2 0 0 0 0 4h5"/>';
const at=SEC.findIndex(x=>x.id==='chats');
SEC.splice(at+1,0,{id:'wallet',l:'Wallet',i:'wallet',t:[['XtWallet','Wallet'],['XtGroupWallets','Group wallets']]});
const off="The wallet is not switched on yet";
const card=h=>"<div class='glass card'>"+h+"</div>";
const act=l=>"<button class='fol' style='flex:1;padding:14px 4px' data-wallet>"+l+"</button>";
S.XtWallet=()=>card("<small style='color:var(--mut)'>Balance</small><h2 style='margin:6px 0'>\u20a6 --</h2><small>"+off+".</small>")+
  "<div style='display:flex;gap:8px;margin:8px 0'>"+act('Add money')+act('Transfer')+act('Withdraw')+"</div>"+
  card("<b>Recent transactions</b><p style='color:var(--mut)'>Transactions will show here once the wallet is switched on.</p>");
async function groups(){
  const box=$('xtgw');if(!box)return;
  if(!XDB.live()){box.innerHTML=card('Log in to see your groups.');return}
  const mine=(await XDB.rest('community_members?select=community_id,role,status&user_id=eq.'+AUTH.uid())).filter(m=>m.status!=='banned');
  const rows=mine.length?await XDB.rest('communities?select=id,name&id=in.('+mine.map(m=>m.community_id).join(',')+')'):[];
  box.innerHTML=rows.length?rows.map(c=>card("<b>"+esc(c.name)+"</b><small style='display:block;color:var(--mut)'>Your role: "+esc((mine.find(m=>m.community_id===c.id)||{}).role||'member')+"</small><p>\u20a6 -- "+off+".</p>")).join(''):card('You are not in any groups yet.');
}
S.XtGroupWallets=()=>{setTimeout(()=>groups().catch(()=>{const b=$('xtgw');if(b)b.innerHTML=card('Could not load your groups. Open this tab again to retry.')}),30);
  return card("<b>How group withdrawals will work</b><p style='color:var(--mut)'>Two administrators other than the requester must approve. Ordinary members cannot withdraw.</p>")+"<div id='xtgw'>"+card('Loading...')+"</div>"};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-wallet]'))toast(off)});
buildNav();setAct(secOf(CUR));badges();
})();
