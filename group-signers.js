/* Two-person transfers from a group wallet. The server enforces who may send and approve. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const ngn=k=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format((k||0)/100);
const kobo=s=>{const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(s).replace(/[,\s\u20a6]/g,''));const k=m?+m[1]*100+ +(m[2]||'').padEnd(2,'0'):0;if(!k)throw new Error('Enter a valid amount');return k};
const done=r=>{if(r&&r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));return r};
const button=(label,run)=>{const b=el('button','fol',label);b.style.margin='4px';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};return b};
const input=(hint,type)=>{const i=el('input');i.placeholder=hint;i.type=type||'text';i.autocomplete='off';i.style.cssText='display:block;width:100%;box-sizing:border-box;margin:6px 0;padding:11px;border-radius:12px';return i};
const pinBox=()=>input('Your 6-digit wallet PIN','password');
const member=(list,hint)=>{const s=el('select');s.style.cssText='display:block;width:100%;margin:6px 0;padding:11px;border-radius:12px';s.add(new Option(hint,''));list.forEach(m=>s.add(new Option(m.name,m.id)));return s};
window.xtSigners=(box,id,f,refresh)=>{
  const panel=el('div','glass card'),ok=async m=>{toast(m);await refresh()};
  const who=f.mode==='two'?'Two members must sign: '+f.signers.join(' and '):f.mode==='owner'?'Only the owner sends. This is not two-person approval.':'The owner has not chosen who can send.';
  panel.append(el('b','','Who can send money'),el('p','',who+(f.wait_until?' Sending opens '+new Date(f.wait_until).toLocaleString()+'.':'')));
  f.pending.forEach(t=>{
    const row=el('div'),pin=pinBox();
    row.append(el('p','',t.by+' wants to send '+ngn(t.amount)+' to '+(t.to||'a wallet')+(t.note?' \u00b7 '+t.note:'')));
    const decide=yes=>async()=>{done(await rpc('group_transfer_decide',{p_id:t.id,p_approve:yes,p_pin:pin.value||null}));await ok(yes?'Money sent':'Request closed')};
    if(t.can_approve)row.append(pin,button('Approve and send',decide(true)),button('Reject',decide(false)));
    else if(t.mine)row.append(el('small','','Waiting for the other signer. '),button('Cancel request',decide(false)));
    panel.append(row);
  });
  if(f.can_send){
    const to=input('Recipient wallet address'),amount=input('Amount in naira'),note=input('What is it for?'),pin=pinBox(),key=crypto.randomUUID();
    panel.append(el('b','','Send from the group wallet'),to,amount,note,pin,button(f.mode==='two'?'Request transfer':'Send',async()=>{
      const r=done(await rpc('group_transfer_request',{c:id,p_to_address:to.value.trim(),p_amount:kobo(amount.value),p_note:note.value.trim(),p_idempotency_key:key,p_pin:pin.value}));
      await ok(r.status==='pending'?'Sent to the other signer for approval':'Money sent');
    }));
  }
  if(f.owner){
    const a=member(f.members||[],'First signer'),b=member(f.members||[],'Second signer'),c=member(f.members||[],'Third candidate (polls only)'),pin=pinBox();
    const set=mode=>async()=>{
      if(mode==='two'&&(!a.value||!b.value||a.value===b.value))throw new Error('Choose two different members');
      done(await rpc('group_signers_set',{c:id,p_mode:mode,p_a:mode==='two'?a.value:null,p_b:mode==='two'?b.value:null,p_pin:pin.value}));await ok('Saved');
    };
    panel.append(el('b','','Owner: choose the signers'),a,b,pin,button('Appoint these two',set('two')),button('Owner only',set('owner')),c,button('Let members vote',async()=>{
      const ids=[...new Set([a.value,b.value,c.value].filter(Boolean))];
      if(ids.length<2)throw new Error('Choose at least two candidates');
      await rpc('group_signer_poll',{c:id,p_ids:ids});await ok('Poll posted in the group');
    }));
    (f.elections||[]).forEach(q=>panel.append(button('Appoint the winners of the '+new Date(q.created_at).toLocaleDateString()+' poll',async()=>{done(await rpc('group_signers_from_poll',{p_poll:q.id,p_pin:pin.value}));await ok('Signers appointed')})));
  }
  box.prepend(panel);
};
})();
