/* Group chat: sticker switch and more. */
(()=>{
if(typeof XDB==='undefined'||!window.xtGroupOpts)return;
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};

/* 7. Admins turn stickers on or off. The server refuses them when off. */
xtGroupSections.push(async(g,conv,s)=>{
  xtDropOpts(conv);const o=await xtGroupOpts(conv);
  s.append(el('b','','Stickers'),el('p','',o.stickers_on?'Stickers are allowed in this group.':'Admins have turned stickers off.'));
  if(!o.admin)return;
  const b=el('button','btn',o.stickers_on?'Turn stickers off':'Allow stickers');b.style.cssText='width:100%;padding:12px';
  b.onclick=async()=>{b.disabled=true;try{await rpc('group_set_option',{c:o.id,p_key:'stickers_on',p_value:String(!o.stickers_on)});xtDropOpts(conv);toast('Saved');openS('GroupInfo',1,conv)}catch(e){toast(e.message);b.disabled=false}};
  s.append(b);
});
const attach=window.attachMsgFile;
window.attachMsgFile=async function(file,...more){
  const conv=xtChatConv();
  if(conv&&/^sticker-/.test(file&&file.name||'')){
    try{if(!(await xtGroupOpts(conv,5000)).stickers_on)return toast('Stickers are turned off in this group')}catch(e){}
  }
  return attach.call(this,file,...more);
};

if(CUR==='GroupInfo')openS('GroupInfo',1,$('xtgi')&&$('xtgi').dataset.conv);
})();
