/* Cards that match the message composer: polls in group chats and on the public feed, and XDrop in chats. */
(()=>{
const css=document.createElement('style');
css.textContent=`.xpoll{margin:6px 0;padding:12px;border-radius:18px;background:rgba(14,18,22,.72);color:#e9edef;border:1.5px solid rgba(255,255,255,.18);min-width:220px;text-align:left;cursor:default}
.xpoll b{display:block;overflow-wrap:anywhere}.xpoll small{display:block;opacity:.7;font-size:12px}
.xpoll button{display:flex;justify-content:space-between;gap:10px;width:100%;margin-top:6px;padding:9px 11px;border-radius:12px;border:1px solid #bbaef5;background:none;color:inherit;font:inherit;font-size:14px;text-align:left;cursor:pointer;overflow-wrap:anywhere}
.xpoll button.on{border-color:#7857ff;box-shadow:0 0 0 1px #7857ff}.xpoll button:disabled{opacity:.6}
.xdcard{display:block;min-width:200px;padding:14px;border-radius:18px;background:rgba(14,18,22,.72);color:#e9edef;border:1.5px solid rgba(255,255,255,.18);cursor:pointer}
.xdcard b{display:block;font-size:17px}.xdcard span{display:block;margin-top:8px;padding:8px;border-radius:12px;background:#7857ff;color:#fff;text-align:center;font-weight:700}
.xpf{margin:10px 0}.xpf input[type=text]{display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:11px 12px;border-radius:12px;border:1px solid var(--bd);background:var(--glass);color:var(--tx);font:inherit}
.xpf label{display:flex;gap:8px;align-items:center;margin-top:10px}`;
document.head.appendChild(css);
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a);
const card=(question,p,attrs)=>{
  const total=p.counts.reduce((a,b)=>a+b,0);
  return "<div class='xpoll' "+attrs+" onclick='event.stopPropagation()'>"+(question?'<b>'+esc(question)+'</b>':'')+'<small>'+p.voters+(p.voters===1?' vote':' votes')+(p.closed?' · closed':p.multi?' · pick any':' · pick one')+'</small>'+
    p.options.map((o,i)=>"<button type='button' data-i='"+i+"' class='"+(p.my.includes(i)?'on':'')+"'"+(p.closed?' disabled':'')+'><span>'+(p.my.includes(i)?'● ':'○ ')+esc(o)+'</span><span>'+(total?Math.round(p.counts[i]*100/total):0)+'%</span></button>').join('')+'</div>';
};
const next=(p,i)=>p.my.includes(i)?p.my.filter(x=>x!==i):p.multi?p.my.concat(i):[i];

/* ---- group chat ---- */
const groups=new Map();   /* conversation -> {at, polls, busy} */
async function load(conv,force){
  let g=groups.get(conv);if(!g)groups.set(conv,g={at:0,polls:[],busy:false});
  if(g.busy||(!force&&Date.now()-g.at<15000))return;
  g.busy=true;
  try{
    const o=await xtGroupOpts(conv),polls=await rpc('group_poll_list',{c:o.id});
    const changed=JSON.stringify(polls)!==JSON.stringify(g.polls);g.polls=polls;g.at=Date.now();
    if(changed&&window.xtChatConv&&xtChatConv()===conv)tl();
  }catch(e){g.at=Date.now();console.warn('polls',e)}
  g.busy=false;
}
const POLL=/📊 Poll: [\s\S]*?#gpoll=([0-9a-f-]{36})/;
const DROP=/🎁 XDrop! Tap to open:\s*(?:<a\b[^>]*>)?[^<\s]*#gift=([a-f0-9]{32})(?:<\/a>)?/;
const draw=window.bub;
window.bub=function(x,i,...a){
  let h=draw.call(this,x,i,...a);
  h=h.replace(DROP,(all,code)=>"<span class='xdcard'><b>🎁 XDrop</b>"+(x.me?'You sent an XDrop':'Someone sent an XDrop')+"<span>Tap to open</span><i hidden>#gift="+code+"</i></span>");
  return h.replace(POLL,(all,id)=>{
    const conv=window.xtChatConv&&xtChatConv();if(!conv)return all;
    load(conv);
    const p=((groups.get(conv)||{}).polls||[]).find(p=>p.id===id);
    return p?card(p.question,p,"data-gpoll='"+id+"'"):all.replace(/\s*#gpoll=[0-9a-f-]{36}/,'');
  });
};
setInterval(()=>{const conv=window.xtChatConv&&xtChatConv();if(conv&&document.querySelector('#tlx [data-gpoll]'))load(conv)},5000);

/* ---- public feed ---- */
const feed=new Map();     /* post id -> poll, or null when the post has none */
window.xtPollField=()=>"<div class='xpf'><button type='button' class='sc' data-xpf='open'>📊 Add poll</button><div hidden><div data-xpf='list'><input type='text' maxlength='100' placeholder='Option 1'><input type='text' maxlength='100' placeholder='Option 2'></div><button type='button' class='sc' data-xpf='more'>+ Add option</button><label><input type='checkbox'> Allow multiple answers</label></div></div>";
window.xtPollValue=()=>{
  const box=document.querySelector('.xpf [data-xpf=list]');if(!box||box.parentElement.hidden)return null;
  const options=[...box.children].map(i=>i.value.trim()).filter(Boolean);
  if(options.length<2)throw new Error('A poll needs at least 2 options');
  return {options,multi:box.parentElement.querySelector('[type=checkbox]').checked};
};
function paintFeed(){
  const want=[];
  (typeof POSTS==='undefined'?[]:POSTS).forEach(p=>{
    const id=String(p.id);if(!/^[0-9a-f-]{36}$/.test(id))return;
    const node=$('p'+id);if(!node)return;
    if(!feed.has(id))return want.push(id);
    const poll=feed.get(id),old=node.querySelector('[data-ppoll]'),text=node.querySelector('.ptx');
    if(!poll||old)return;
    const t=document.createElement('template');t.innerHTML=card('',poll,"data-ppoll='"+id+"'");
    if(text)text.after(t.content);else node.append(t.content);
  });
  if(want.length)fetchFeed(want.slice(0,100));
}
async function fetchFeed(ids){
  ids.forEach(id=>feed.set(id,null));
  try{
    const rows=await rpc('post_poll_get',{p_posts:ids});
    (rows||[]).forEach(r=>feed.set(r.post_id,{options:r.options,multi:r.multi,counts:r.counts,voters:r.voters,my:r.mine||[]}));
    if(rows&&rows.length)paintFeed();
  }catch(e){ids.forEach(id=>feed.delete(id));console.warn('feed polls',e)}
}
setInterval(()=>{if(XDB.live())paintFeed()},900);

document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-xpf]');
  if(t&&t.dataset.xpf==='open'){const body=t.nextElementSibling;body.hidden=!body.hidden;t.textContent=body.hidden?'📊 Add poll':'✕ Remove poll';return}
  if(t&&t.dataset.xpf==='more'){
    const list=t.previousElementSibling;if(list.children.length>=10)return toast('10 options at most');
    const i=document.createElement('input');i.type='text';i.maxLength=100;i.placeholder='Option '+(list.children.length+1);list.append(i);return;
  }
  const b=e.target.closest&&e.target.closest('.xpoll button');if(!b)return;
  e.preventDefault();e.stopPropagation();
  const box=b.closest('.xpoll'),i=+b.dataset.i;b.disabled=true;
  try{
    if(box.dataset.gpoll){
      const conv=xtChatConv(),p=groups.get(conv).polls.find(p=>p.id===box.dataset.gpoll);
      await rpc('group_poll_vote',{p_poll:p.id,p_choices:next(p,i)});await load(conv,true);
    }else{
      const id=box.dataset.ppoll,p=feed.get(id);
      await rpc('post_poll_vote',{p_post:id,p_choices:next(p,i)});
      await fetchFeed([id]);document.querySelectorAll("[data-ppoll='"+id+"']").forEach(n=>n.remove());paintFeed();
    }
  }catch(x){toast(x.message||'Could not vote');b.disabled=false}
},true);
if(CUR==='PrivateChat')tl();
})();
