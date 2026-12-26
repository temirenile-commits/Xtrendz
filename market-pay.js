/* Payment method choices at checkout. Only the wallet takes payments until a provider is connected. */
(()=>{
/* seller shop: no empty banner above the profile picture */
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:'#xshop>.glass:first-child{display:none}#xshop .xs-av{margin:8px auto!important}'}));
const WAYS=[['Xtrend Wallet','Pay now with your balance',true],['Card','Coming soon'],['Bank transfer','Coming soon'],['Pay on delivery','Coming soon']];
function add(){
  const pin=$('pdP');if(!pin||$('pdPay'))return;
  const box=document.createElement('fieldset');box.id='pdPay';
  box.style.cssText='border:0;padding:0;margin:12px 0';
  box.innerHTML='<legend>Payment method</legend>'+WAYS.map(([name,note,on])=>`<label style='display:flex;gap:12px;align-items:center;padding:12px;border:1px solid #8884;border-radius:14px;margin-top:8px;opacity:${on?1:.5}'><input type='radio' name='pdway' style='width:auto' ${on?'checked':'disabled'}><span><b>${name}</b><br><small>${note}</small></span></label>`).join('');
  pin.closest('.fld').before(box);
}
new MutationObserver(add).observe(document.body,{childList:true,subtree:true});
add();
})();
