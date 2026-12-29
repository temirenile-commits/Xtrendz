/* Forgot wallet PIN: email a 6-digit code, then set a new PIN. The server only accepts the reset from a fresh code sign-in. */
(()=>{
const post=async(path,body,token)=>{
  const r=await fetch(SB.url+path,{method:'POST',headers:{apikey:SB.anonKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body||{})});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.msg||d.message||d.error_description||'Something went wrong. Try again.');
  return d;
};
const myEmail=()=>JSON.parse(atob(apiTok().split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).email;
function open(){
  const o=document.createElement('div');
  o.style.cssText='position:fixed;inset:0;z-index:960;overflow:auto;background:#0f1218;color:#fff;padding:20px';
  o.innerHTML="<div class='glass card'><h3>Reset wallet PIN</h3><p data-msg></p><div data-step></div></div>";
  document.body.appendChild(o);
  const msg=o.querySelector('[data-msg]'),step=o.querySelector('[data-step]');
  const button=(label,fn)=>{const b=document.createElement('button');b.className='fol';b.style.margin='6px 6px 0 0';b.textContent=label;
    b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){toast(e.message)}b.disabled=false};step.appendChild(b)};
  const field=(label,type)=>{const d=document.createElement('div');d.className='fld';d.innerHTML='<label></label><input inputmode="numeric" autocomplete="off">';
    d.firstChild.textContent=label;d.lastChild.type=type;d.lastChild.maxLength=type==='text'?8:6;step.appendChild(d);return d.lastChild};
  const close=()=>button('Cancel',()=>o.remove());
  let email;
  const send=async()=>{await post('/auth/v1/otp',{email,create_user:false});toast('Code sent')};
  function start(){
    email=myEmail();if(!email){msg.textContent='Your account has no email address.';return close()}
    msg.textContent='We will send a code to '+email+'.';
    button('Send code',async()=>{await send();codeStep()});close();
  }
  function codeStep(){
    step.innerHTML='';msg.textContent='Enter the code sent to '+email+'.';
    const code=field('Email code','text');
    button('Verify code',async()=>{
      if(!/^\d{6,8}$/.test(code.value.trim()))throw new Error('Enter the code from the email');
      const s=await post('/auth/v1/verify',{type:'email',email,token:code.value.trim()});
      pinStep(s.access_token);
    });
    button('Send again',send);close();
  }
  function pinStep(token){
    step.innerHTML='';msg.textContent='Choose a new 6-digit PIN.';
    const a=field('New PIN','password'),b=field('Repeat new PIN','password');
    button('Save new PIN',async()=>{
      if(!/^\d{6}$/.test(a.value))throw new Error('PIN must be 6 digits');
      if(a.value!==b.value)throw new Error('The PINs do not match');
      const r=await post('/rest/v1/rpc/wallet_reset_pin',{p_pin:a.value},token);
      if(r.ok===false)throw new Error(String(r.error).replace(/_/g,' '));
      post('/auth/v1/logout?scope=local',{},token).catch(()=>{});
      o.remove();toast('New PIN saved');
    });
    close();
  }
  start();
}
setInterval(()=>{
  document.querySelectorAll('.xw-wallet .xw-link').forEach(change=>{
    if(change.textContent!=='Change PIN'||change.parentNode.querySelector('.xw-forgot'))return;
    const b=document.createElement('button');b.className='xw-link xw-forgot';b.style.cssText='margin:0 0 0 16px';b.textContent='Forgot PIN?';
    b.onclick=()=>{try{open()}catch(e){toast(e.message)}};change.after(b);
  });
},500);
})();
