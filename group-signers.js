/* Two-person transfers from a group wallet. The server enforces who may send and approve. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
const done=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));return r};
const button=(label,run,cls)=>{const b=el('button',cls,label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};return b};
const labelled=(box,label,i)=>{const l=el('label','',label);l.append(i);box.append(l);return i};
const input=(box,label,type)=>{const i=el('input');i.type=type||'text';i.autocomplete=type==='password'?'new-password':'off';return labelled(box,label,i)};
const pinBox=box=>{const i=input(box,'Your 6-digit wallet PIN','password');i.inputMode='numeric';i.maxLength=6;return i};
const member=(box,label,list)=>{const s=el('select');s.add(new Option('Choose a member',''));list.forEach(m=>s.add(new Option(m.name,m.id)));return labelled(box,label,s)};
const fold=(box,title)=>{const d=el('details');d.append(el('summary','',title));box.append(d);return d};
window.xtSigners=(box,id,f,refresh)=>{
  const panel=el('div','glass card xf'),ok=async m=>{toast(m);await refresh()};
  const who=f.mode==='two'?'Two members must sign: '+f.signers.join(' and '):f.mode==='owner'?'Only the owner sends. This is not two-person approval.':'The owner has not chosen who can send.';
  panel.append(el('b','','Group wallet: who can send money'),el('p','mu',who+(f.wait_until?' Sending opens '+new Date(f.wait_until).toLocaleString()+'.':'')));
  f.pending.forEach(t=>{
    const row=el('div');row.append(el('h4','','Waiting for approval'),el('p','',t.by+' wants to send '+ngn(t.amount)+' to '+(t.to||'a wallet')+(t.note?' \u00b7 '+t.note:'')));
    let pin;
    const decide=yes=>async()=>{done(await rpc('group_transfer_decide',{p_id:t.id,p_approve:yes,p_pin:(pin&&pin.value)||null}));await ok(yes?'Money sent':'Request closed')};
    if(t.can_approve){pin=pinBox(row);row.append(button('Approve and send',decide(true),'main'),button('Reject',decide(false),'bad'))}
    else if(t.mine)row.append(el('small','','Waiting for the other signer. '),button('Cancel request',decide(false),'bad'));
    panel.append(row);
  });
  if(f.can_send){
    const d=fold(panel,'Send from the group wallet');
    const to=input(d,'Recipient wallet address'),amount=input(d,'Amount (\u20a6)'),note=input(d,'What is it for?'),pin=pinBox(d),key=crypto.randomUUID();
    d.append(button(f.mode==='two'?'Request transfer':'Send',async()=>{
      const r=done(await rpc('group_transfer_request',{c:id,p_to_address:to.value.trim(),p_amount:kobo(amount.value),p_note:note.value.trim(),p_idempotency_key:key,p_pin:pin.value}));
      await ok(r.status==='pending'?'Sent to the other signer for approval':'Money sent');
    },'main'));
  }
  if(f.owner){
    const d=fold(panel,'Signer settings (owner)');
    const a=member(d,'First signer',f.members||[]),b=member(d,'Second signer',f.members||[]),pin=pinBox(d);
    const set=mode=>async()=>{
      if(mode==='two'&&(!a.value||!b.value||a.value===b.value))throw new Error('Choose two different members');
      done(await rpc('group_signers_set',{c:id,p_mode:mode,p_a:mode==='two'?a.value:null,p_b:mode==='two'?b.value:null,p_pin:pin.value}));await ok('Saved');
    };
    d.append(button('Appoint signers',set('two'),'main'),button('Owner only instead',set('owner')),el('h4','','Or let members vote'));
    const c=member(d,'Third candidate (optional)',f.members||[]);
    d.append(button('Start a poll',async()=>{
      const ids=[...new Set([a.value,b.value,c.value].filter(Boolean))];
      if(ids.length<2)throw new Error('Choose at least two candidates');
      await rpc('group_signer_poll',{c:id,p_ids:ids});await ok('Poll posted in the group');
    }));
    (f.elections||[]).forEach(q=>d.append(button('Appoint the winners of the '+new Date(q.created_at).toLocaleDateString()+' poll',async()=>{done(await rpc('group_signers_from_poll',{p_poll:q.id,p_pin:pin.value}));await ok('Signers appointed')})));
  }
  box.prepend(panel);
};
})();
