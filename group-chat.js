/* Group chat features. Each section adds itself to the Group info screen; the server enforces every rule. */
(()=>{
if(typeof XDB==='undefined')return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const card=h=>"<div class='glass card'>"+h+"</div>";
const later=(id,f)=>setTimeout(()=>{const b=$(id);if(b)Promise.resolve(f(b)).catch(e=>b.innerHTML=card(esc(e.message||'Could not load')))},30);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(label,run)=>{const b=el('button','btn',label);b.style.cssText='width:100%;padding:12px;margin-top:8px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};return b};
const sections=window.xtGroupSections=[];
window.xtGroupExtras=(g,conv,box)=>sections.forEach(f=>{
  const s=el('div','glass card');box.appendChild(s);
  Promise.resolve(f(g,conv,s)).catch(e=>{console.warn(e);s.remove()});
});

/* 4. Every group has its own wallet. The owner switches it on once. */
sections.push((g,conv,s)=>{
  s.append(el('b','','Group wallet'),button('Open group wallet',()=>openS('GroupWallet',0,g.id)));
});
S.GroupWallet=c=>{
  later('xtgwl',async box=>{
    const open=async()=>{box.innerHTML='';const inner=el('div');box.appendChild(inner);await xtWalletShow(inner,c)};
    try{await open()}
    catch(e){
      if(!/not found/i.test(e.message))throw e;
      const row=(await XDB.rest('communities?select=owner_id&id=eq.'+encodeURIComponent(c)))[0];
      box.innerHTML=card('This group does not have a wallet yet.');
      if(row&&row.owner_id===AUTH.uid())box.firstChild.appendChild(button('Switch on group wallet',async()=>{await rpc('group_wallet_activate',{p_community:c});await open()}));
      else box.firstChild.appendChild(el('p','','Only the group owner can switch it on.'));
    }
  });
  return "<div id='xtgwl'>"+card('Loading...')+"</div>";
};

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
