/* News spacing and category tabs; recipient name and saved beneficiaries on wallet transfers. Loaded last. */
(()=>{
const css=document.createElement('style');
css.textContent=`.xp #xnq{display:block;width:100%;box-sizing:border-box;margin:16px 0 6px}
.xp .xp-filters{gap:4px;border-bottom:1px solid #8884;padding-bottom:0}
.xp .xp-filters .sc{background:none;border:0;border-bottom:3px solid transparent;border-radius:0;box-shadow:none;padding:11px 14px;color:var(--mut);font-weight:700}
.xp .xp-filters .sc.on{background:none;color:inherit;border-bottom-color:currentColor}
.xp .xp-filters+hr{display:none}`;
document.head.appendChild(css);
const key=()=>'xt.benef.'+AUTH.uid();
const load=()=>{try{return JSON.parse(localStorage.getItem(key()))||[]}catch(e){return []}};
const save=l=>{try{localStorage.setItem(key(),JSON.stringify(l));return true}catch(e){toast('Could not save on this device');return false}};
const tidy=v=>{const s=v.toUpperCase().replace(/[^A-Z0-9]/g,'');return /^XT[UG][A-Z0-9]{12}$/.test(s)?[s.slice(0,3),s.slice(3,7),s.slice(7,11),s.slice(11)].join('-'):''};
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
function enhance(input){
  input.dataset.xt='1';
  const field=input.closest('.fld'),saved=el('div'),info=el('div');
  info.style.margin='4px 0 12px';field.before(saved);field.after(info);
  let timer,turn=0;
  const draw=()=>{
    saved.textContent='';const list=load();if(!list.length)return;
    saved.append(el('small','Saved beneficiaries (on this device)'));
    list.forEach(b=>{const row=el('div'),pick=el('button',b.name,'fol'),del=el('button','Remove','fol');
      row.style.cssText='display:flex;gap:8px;margin:6px 0';pick.style.flex='1';
      pick.onclick=()=>{input.value=b.address;look()};
      del.onclick=()=>{if(save(load().filter(x=>x.address!==b.address)))draw()};
      row.append(pick,del);saved.append(row)});
  };
  async function look(){
    const address=tidy(input.value),n=++turn;info.textContent='';
    if(!address)return;
    input.value=address;info.textContent='Checking name...';
    try{
      const r=await XDB.rest('rpc/wallet_resolve','POST',{p_address:address});
      if(n!==turn)return;
      if(!r){info.textContent='No wallet found with this address.';return}
      info.textContent='';
      info.append(el('b',r.name+(r.username?' (@'+r.username+')':'')+(r.is_self?' - your own wallet':'')));
      if(!r.is_self&&!load().some(b=>b.address===address)){
        const add=el('button','Save beneficiary','fol');add.style.marginLeft='8px';
        add.onclick=()=>{if(save([...load(),{address,name:r.name}])){add.remove();draw();toast('Beneficiary saved')}};
        info.append(add);
      }
    }catch(e){if(n===turn)info.textContent='Could not check the name. '+e.message}
  }
  input.addEventListener('input',()=>{++turn;info.textContent='';clearTimeout(timer);timer=setTimeout(look,400)});
  draw();
}
new MutationObserver(()=>document.querySelectorAll("input[data-k='to']:not([data-xt])").forEach(enhance)).observe(document.body,{childList:true,subtree:true});
})();
