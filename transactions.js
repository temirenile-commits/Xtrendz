/* Settings > Transactions: the account's wallet history with filters and paging.
   A row opens the existing transaction details screen (wallet-detail.js). */
(()=>{
const PAGE=20;
const FILTERS=[['all','All'],['sent','Sent'],['received','Received'],['deposits','Deposits'],['withdrawals','Withdrawals'],['pending','Pending'],['failed','Failed'],['reversals','Reversals']];
let filter='all',serial=0;
const money=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const words=s=>{const t=String(s||'').replace(/_/g,' ');return t.charAt(0).toUpperCase()+t.slice(1)};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xtt-tabs{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:4px 0 10px}
.xtt-btn{flex:none;background:rgba(20,20,24,.72);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:9px 16px;font-weight:600;cursor:pointer}
.xtt-btn[aria-pressed="true"]{border-color:#fff}
.xtt-row{display:flex;justify-content:space-between;align-items:center;gap:12px;cursor:pointer}
.xtt-row small{display:block;opacity:.7}`}));

function start(root){
  const tabs=el('div','xtt-tabs'),list=el('div'),note=el('div'),more=el('button','xtt-btn','Load more');
  more.type='button';
  let last=null,month='',turn=0;
  const say=text=>{note.textContent='';if(text)note.append(el('div','glass card',text))};
  async function load(reset){
    const t=++turn;
    if(reset){last=null;month='';list.textContent=''}
    more.remove();say('Loading...');
    try{
      const rows=await XDB.rest('rpc/wallet_history','POST',{p_filter:filter,p_before:last,p_limit:PAGE});
      if(t!==turn)return;
      say('');
      rows.forEach(add);
      if(rows.length)last=rows[rows.length-1].created_at;
      else if(!list.children.length)say('No transactions here yet.');
      if(rows.length===PAGE)note.after(more);
    }catch(e){
      if(t!==turn)return;
      say(e.message||'Could not load your transactions.');
      const again=el('button','xtt-btn','Retry');again.type='button';again.onclick=()=>load(reset);note.append(again);
    }
  }
  function add(x){
    const when=new Date(x.created_at),m=when.toLocaleDateString(undefined,{month:'long',year:'numeric'});
    if(m!==month){month=m;const h=el('div','mh2');h.append(el('b','',m));list.append(h)}
    const row=el('div','glass card xw-tx xtt-row'),left=el('div'),right=el('div');
    row.xtTx=x;row.setAttribute('role','button');row.tabIndex=0;
    left.append(el('b','',words(x.type)+(x.counterparty?' \u00b7 '+x.counterparty:'')),el('small','',when.toLocaleString()));
    right.style.textAlign='right';
    right.append(el('b','',(x.direction==='in'?'+':'\u2212')+money(x.amount)),el('small','',words(x.status)));
    row.append(left,right);list.append(row);
  }
  FILTERS.forEach(([key,label])=>{
    const b=el('button','xtt-btn',label);b.type='button';b.setAttribute('aria-pressed',key===filter);
    b.onclick=()=>{filter=key;tabs.querySelectorAll('button').forEach(o=>o.setAttribute('aria-pressed',o===b));load(true)};
    tabs.append(b);
  });
  more.onclick=()=>load(false);
  root.textContent='';root.append(tabs,list,note);
  load(true);
}
S.XtTransactions=()=>{
  const id='xtt'+(++serial);
  setTimeout(()=>{const root=document.getElementById(id);if(!root)return;
    if(!XDB.live()){root.textContent='Sign in to see your transactions.';return}
    start(root)},30);
  return "<h3 style='text-align:center'>Transactions</h3><div id='"+id+"'></div>";
};
/* the Transactions row in Settings opens this page */
document.addEventListener('click',e=>{
  if(CUR!=='SettingsHome'||!e.target.closest)return;
  const row=e.target.closest('.card,.row,button,[onclick]');
  if(!row||row.textContent.replace(/[^a-z]/gi,'')!=='Transactions')return;
  e.preventDefault();e.stopPropagation();openS('XtTransactions');
},true);
})();
