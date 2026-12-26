/* 11. Polls. Any member can start one; its author and admins can close or delete it. */
(()=>{
if(typeof XDB==='undefined'||!window.xtGroupOpts||!window.xtGroupChip)return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const field='width:100%;box-sizing:border-box;padding:10px;border-radius:10px;font-size:16px;margin-top:8px';

function form(o,redraw){
  const c=el('div','glass card'),start=el('button','btn','+ New poll');start.style.cssText='width:100%;padding:12px';c.appendChild(start);
  start.onclick=()=>{
    c.innerHTML='';
    const q=el('input'),opts=el('div'),more=el('button','sc','+ Add choice'),lab=el('label'),multi=el('input'),go=el('button','btn','Create poll');
    q.maxLength=300;q.placeholder='Ask a question';q.style.cssText=field;
    const add=()=>{if(opts.children.length>=10)return toast('10 choices at most');const i=el('input');i.maxLength=100;i.placeholder='Choice '+(opts.children.length+1);i.style.cssText=field;opts.appendChild(i)};
    add();add();more.onclick=add;
    multi.type='checkbox';lab.style.cssText='display:flex;gap:10px;padding:10px 0';lab.append(multi,el('span',null,'People can pick more than one'));
    go.style.cssText='width:100%;padding:12px';
    go.onclick=async()=>{
      const options=[...opts.children].map(i=>i.value.trim()).filter(Boolean);
      if(q.value.trim().length<3)return toast('Write a question');
      if(options.length<2)return toast('Give at least 2 choices');
      go.disabled=true;
      try{await rpc('group_poll_create',{c:o.id,p_question:q.value,p_options:options,p_multi:multi.checked});toast('Poll created');await redraw()}catch(e){toast(e.message);go.disabled=false}
    };
    c.append(q,opts,more,lab,go);
  };
  return c;
}

function card(p,o,redraw){
  const c=el('div','glass card'),total=p.counts.reduce((a,b)=>a+b,0);
  c.append(el('b',null,p.question),el('small',null,(p.mine?'You':p.author)+' · '+p.voters+(p.voters===1?' voter':' voters')+(p.closed?' · closed':p.multi?' · pick any':' · pick one')));
  c.children[1].style.display='block';
  p.options.forEach((text,i)=>{
    const on=p.my.includes(i),part=total?Math.round(p.counts[i]*100/total):0,b=el('button');
    b.style.cssText='display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left;padding:11px 12px;margin-top:8px;border-radius:10px;color:inherit;font-size:15px;cursor:pointer;border:1px solid '+(on?'#8b5cf6':'#8884')+';background:linear-gradient(90deg,#8b5cf655 '+part+'%,transparent '+part+'%)';
    const l=el('span',null,(on?'✓ ':'')+text);l.style.overflowWrap='anywhere';
    b.append(l,el('span',null,p.counts[i]+' · '+part+'%'));b.setAttribute('aria-pressed',on);b.disabled=p.closed;
    b.onclick=async()=>{
      const next=on?p.my.filter(x=>x!==i):p.multi?p.my.concat(i):[i];
      b.disabled=true;
      try{await rpc('group_poll_vote',{p_poll:p.id,p_choices:next});await redraw()}catch(e){toast(e.message);b.disabled=false}
    };
    c.appendChild(b);
  });
  if(p.mine||o.admin){
    const row=el('div');row.style.cssText='display:flex;gap:10px;justify-content:flex-end;margin-top:8px';
    const act=(label,del,ask)=>{const b=el('button','sc',label);b.onclick=async()=>{if(!confirm(ask))return;try{await rpc('group_poll_end',{p_poll:p.id,p_delete:del});await redraw()}catch(e){toast(e.message)}};row.appendChild(b)};
    if(!p.closed)act('Close poll',false,'Close this poll? No one can vote after that.');
    act('Delete',true,'Delete this poll?');
    c.appendChild(row);
  }
  return c;
}

async function board(box,conv){
  const o=await xtGroupOpts(conv),polls=await rpc('group_poll_list',{c:o.id});
  if(!box.isConnected)return;
  const redraw=()=>board(box,conv);
  box.innerHTML='';box.appendChild(form(o,redraw));
  if(!polls.length)box.appendChild(el('div','glass card','No polls yet.'));
  polls.forEach(p=>box.appendChild(card(p,o,redraw)));
}
S.GroupPolls=conv=>{
  setTimeout(()=>{const b=$('xtpolls');if(b)board(b,conv).catch(e=>b.textContent=e.message||'Could not load')},30);
  return "<div id='xtpolls'><div class='glass card'>Loading...</div></div>";
};

xtGroupSections.push((g,conv,s)=>{
  const b=el('button','btn','Open polls');b.style.cssText='width:100%;padding:12px';b.onclick=()=>openS('GroupPolls',0,conv);
  s.append(el('b',null,'Polls'),el('p',null,'Every member can start a poll.'),b);
});

/* the chip under the chat header shows how many polls still wait for your vote */
const waiting=new Map();
setInterval(async()=>{
  const conv=window.xtChatConv&&xtChatConv();if(!conv||!document.querySelector('.chd'))return;
  try{
    const o=await xtGroupOpts(conv);let hit=waiting.get(conv);
    if(!hit||Date.now()-hit.at>20000){
      waiting.set(conv,hit={at:Date.now(),n:hit?hit.n:0});
      hit.n=(await rpc('group_poll_list',{c:o.id})).filter(p=>!p.closed&&!p.my.length).length;
    }
    if(xtChatConv()!==conv)return;
    xtGroupChip('xtpollchip','📊 Polls',2,()=>{waiting.delete(conv);openS('GroupPolls',0,conv)});
    const chip=$('xtpollchip'),text='📊 Polls'+(hit.n?' ('+hit.n+')':'');if(chip&&chip.textContent!==text)chip.textContent=text;
  }catch(e){}
},1500);

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
