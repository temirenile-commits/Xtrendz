/* Settings > Report or appeal. Reports go to content_reports and appeals to appeals, both read by the admin dashboard. */
(()=>{
let serial=0,mode='report';
const TYPES=[['user','An account'],['comment','A comment'],['story','A story'],['message','A message'],['community','A group or community'],['movie','A movie'],['live','A live stream'],['listing','A market listing'],['other','Something else']];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const words=s=>{const t=String(s||'');return t.charAt(0).toUpperCase()+t.slice(1)};
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xtr-tabs{display:flex;gap:8px;margin-bottom:10px}
.xtr-btn{flex:1;background:rgba(20,20,24,.72);color:#fff;border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:12px;font-weight:700;cursor:pointer}
.xtr-btn[aria-pressed="true"]{border-color:#fff}
.xtr-in{display:block;width:100%;box-sizing:border-box;margin:6px 0 10px;padding:11px;border-radius:12px;background:rgba(20,20,24,.72);color:#fff;border:1px solid rgba(255,255,255,.16);font:inherit}`}));

function draw(root){
  root.textContent='';
  const report=mode==='report';
  const tabs=el('div','xtr-tabs');
  [['report','Report'],['appeal','Appeal']].forEach(([key,label])=>{
    const b=el('button','xtr-btn',label);b.type='button';b.setAttribute('aria-pressed',key===mode);
    b.onclick=()=>{mode=key;draw(root)};tabs.append(b);
  });
  const form=el('div','glass card');
  form.append(el('p','',report?'Report something that breaks the rules. To report a post or reel, you can also use its menu. For a wrong transfer, open it in Transactions.':'Ask for a second look if you think a decision about your account or content was wrong. Say what happened, when, and why you disagree.'));
  let type,target;
  const label=(text,field)=>{const l=el('label','',text);field.className='xtr-in';l.append(field);form.append(l)};
  if(report){
    type=el('select');TYPES.forEach(([v,t])=>{const o=el('option','',t);o.value=v;type.append(o)});label('What are you reporting?',type);
    target=el('input');target.maxLength=300;target.placeholder='Username, group name or link';label('Who or what is it?',target);
  }
  const text=el('textarea');text.rows=5;text.maxLength=2000;text.placeholder=report?'Tell us what happened':'Explain your appeal';label('Details',text);
  const send=el('button','xtr-btn',report?'Send report':'Send appeal');send.type='button';send.style.width='100%';
  form.append(send);
  const h=el('div','mh2');h.append(el('b','',report?'Your reports':'Your appeals'));
  const list=el('div');root.append(tabs,form,h,list);

  async function history(){
    const table=report?'content_reports':'appeals';
    list.textContent='';list.append(el('div','glass card','Loading...'));
    try{
      const cols=report?'target_type,target,details,status,created_at':'message,status,created_at';
      const rows=await XDB.rest(table+'?select='+cols+'&'+(report?'reporter_id':'user_id')+'=eq.'+AUTH.uid()+'&order=created_at.desc&limit=20');
      list.textContent='';
      if(!rows.length)list.append(el('div','glass card','Nothing sent yet.'));
      rows.forEach(r=>{const c=el('div','glass card');
        c.append(el('b','',words(r.status)+' \u00b7 '+new Date(r.created_at).toLocaleDateString()),el('div','',report?words(r.target_type)+': '+r.target:r.message));
        list.append(c)});
    }catch(e){list.textContent='';list.append(el('div','glass card','Could not load your history.'))}
  }
  send.onclick=async()=>{
    const details=text.value.trim();
    if(report&&!target.value.trim())return toast('Say who or what you are reporting');
    if(details.length<(report?5:10))return toast('Add a little more detail');
    send.disabled=true;
    try{
      await XDB.rest(report?'content_reports':'appeals','POST',report?{target_type:type.value,target:target.value.trim(),details}:{message:details},'return=minimal');
      toast(report?'Report sent':'Appeal sent');text.value='';if(target)target.value='';history();
    }catch(e){toast(e.message||'Could not send. Try again')}
    send.disabled=false;
  };
  history();
}
S.XtReport=()=>{
  const id='xtr'+(++serial);
  setTimeout(()=>{const root=document.getElementById(id);if(!root)return;
    if(!XDB.live()){root.textContent='Sign in to send a report or appeal.';return}
    draw(root)},30);
  return "<h3 style='text-align:center'>Report or appeal</h3><div id='"+id+"'></div>";
};
document.addEventListener('click',e=>{
  if(CUR!=='SettingsHome'||!e.target.closest)return;
  const row=e.target.closest('.card,.row,button,[onclick]');
  if(!row||row.textContent.replace(/[^a-z]/gi,'')!=='Reportorappeal')return;
  e.preventDefault();e.stopPropagation();openS('XtReport');
},true);
})();
