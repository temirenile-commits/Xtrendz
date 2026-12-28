/* XTREND auth redesign: presentation only. Sign-up and reset logic stay in the app. Load last. */
(()=>{
const svg=(d,s=20)=>`<svg width='${s}' height='${s}' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='${d}'/></svg>`;
const I={user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-7 16-7 16 0',at:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0v1.500a2.5 2.500 0 0 0 5 0V12a9 9 0 1 0-4 7.500',mail:'M3 6h18v12H3zM3 7l9 7 9-7',lock:'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3',back:'M15 5l-7 7 7 7',safe:'M12 3l8 3v5c0 5-3.500 8-8 10-4.500-2-8-5-8-10V6zM9 12l2 2 4-4'};
const g="<defs><linearGradient id='xg' x1='0' y1='0' x2='1' y2='1'><stop stop-color='#a77bff'/><stop offset='1' stop-color='#4a1fe0'/></linearGradient></defs>";
const art={lock:`<svg class='xart' viewBox='0 0 200 150'>${g}<ellipse cx='100' cy='84' rx='88' ry='56' fill='#7b4dff' opacity='.12'/><path d='M72 66V46a26 26 0 0 1 52 0v20' fill='none' stroke='url(#xg)' stroke-width='13'/><rect x='58' y='62' width='80' height='68' rx='14' fill='url(#xg)'/><circle cx='98' cy='90' r='9' fill='#170b3d'/><path d='M94 94h8l3 18H91z' fill='#170b3d'/><path d='M132 110a20 20 0 0 1 35-10m1-11v13h-13M170 114a20 20 0 0 1-35 10m-1 11v-13h13' fill='none' stroke='#a77bff' stroke-width='6' stroke-linecap='round'/></svg>`,
code:`<svg class='xart' viewBox='0 0 200 150'>${g}<ellipse cx='100' cy='80' rx='88' ry='56' fill='#7b4dff' opacity='.12'/><g transform='rotate(10 100 75)'><rect x='68' y='10' width='64' height='128' rx='13' fill='#0d0a1c' stroke='url(#xg)' stroke-width='6'/><path d='M100 44l24 9v17c0 17-11 26-24 31-13-5-24-14-24-31V53z' fill='url(#xg)'/><path d='M89 71l8 8 15-16' fill='none' stroke='#fff' stroke-width='5' stroke-linecap='round'/></g><ellipse cx='100' cy='88' rx='88' ry='22' transform='rotate(-12 100 88)' fill='none' stroke='#8d5cff' stroke-width='2' opacity='.7'/></svg>`};
document.head.insertAdjacentHTML('beforeend',`<style>
#auth.xa,#pwreset{--tx:#fff;--mut:#9b97ae;--bd:#2c2745;color:#fff;background:radial-gradient(120% 45% at 100% 0,#2a1667 0,transparent 55%),radial-gradient(90% 35% at 100% 100%,#24125c 0,transparent 60%),#06050d!important}
#auth.xa{overflow-y:auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 18px calc(env(safe-area-inset-bottom,0px) + 24px)!important}
#pwreset{padding:calc(env(safe-area-inset-top,0px) + 14px) 22px calc(env(safe-area-inset-bottom,0px) + 18px)!important}
.xw{width:100%;max-width:400px;margin:0 auto}#pwreset form{max-width:400px!important;margin:0 auto!important;min-height:100%;display:flex;flex-direction:column;text-align:center;animation:xin .25s ease}
@keyframes xin{from{opacity:0;transform:translateY(8px)}}@keyframes xfl{50%{transform:translateY(-5px)}}@keyframes xsp{to{transform:rotate(360deg)}}
.xh{font-size:30px;margin:8px 0 6px;text-align:center}.xh b{color:#8d5cff}.xp{color:#c4c1d4;margin:0 0 18px;text-align:center}
.xcard{border:1px solid var(--bd);border-radius:20px;padding:14px 14px 4px;background:#0d0b18cc}
#auth.xa .fld{margin:0 0 10px}#auth.xa .fld label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.xin{position:relative;text-align:left}.xin>svg{position:absolute;left:16px;top:16px;color:#c4c1d4;pointer-events:none}
#auth.xa .xin input,#pwreset .xin input{width:100%;height:52px!important;box-sizing:border-box;margin:0!important;padding:0 46px 0 50px!important;border-radius:16px!important;border:1px solid var(--bd)!important;background:#12101f!important;color:#fff!important;font-size:16px;outline:0;transition:border-color .2s,box-shadow .2s}
#auth.xa input:focus,#pwreset input:focus{border-color:#8d5cff!important;box-shadow:0 0 0 3px #8d5cff33}
.xin .eye{position:absolute;right:14px;top:16px}
#auth.xa .set{border:1px solid var(--bd);border-radius:16px;padding:12px 14px;margin-top:12px;font-size:13px}#auth.xa .set u{color:#a77bff;cursor:pointer}
#auth.xa #stc:checked+i{background:#6c3bff}
#auth.xa #sub,#pwreset #npb{width:100%;height:54px;border:0!important;border-radius:28px!important;background:linear-gradient(100deg,#9a66ff,#4318e0)!important;color:#fff!important;font-weight:700;font-size:16px;margin:14px 0 10px;transition:transform .12s,opacity .2s}
#auth.xa #sub:active,#pwreset #npb:active{transform:scale(.98)}#auth.xa #sub:disabled,#pwreset #npb:disabled{opacity:.45}
#pwreset #npb.busy::after{content:'';display:inline-block;width:14px;height:14px;margin-left:10px;border:2px solid #fff6;border-top-color:#fff;border-radius:50%;animation:xsp .7s linear infinite;vertical-align:-2px}
.xbk{width:44px;height:44px;flex:none;align-self:flex-start;border-radius:50%;border:1px solid var(--bd);background:#12101f;color:#fff}
.xart{width:200px;max-width:70%;margin:0 auto;animation:xfl 4s ease-in-out infinite}
#pwreset label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}#pwreset #npm{color:#ff8a9b}
#pwreset #npx{display:block;border:1px solid var(--bd);border-radius:28px;padding:15px;color:#c9b6ff!important;text-decoration:none}
.xotp{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
#pwreset .xotp input{width:100%;min-width:0;height:56px;box-sizing:border-box;text-align:center;font-size:22px;color:#fff;background:#12101f;border:1px solid var(--bd);border-radius:12px;outline:0;padding:0}
#pwreset #rsend{color:#a77bff!important}#pwreset #rsend[aria-disabled=true]{color:#77738c!important;pointer-events:none}
.xft{margin-top:auto;padding-top:24px;color:#9b97ae;font-size:13px}.xft svg{display:block;margin:0 auto 6px;color:#8d5cff}
#auth.xa{display:block!important}#auth.xa .xw>:first-child{margin-bottom:6px!important}#auth.xa .xw>:first-child img{width:58px!important}#auth.xa .xw>:first-child h1{font-size:20px!important}#auth.xa .xh{font-size:26px;margin:4px 0}#auth.xa .xp{margin-bottom:10px}#auth.xa #pwr{min-height:0!important;margin:-4px 0 8px!important;text-align:left}#auth.xa #uok{min-height:0!important;margin:-6px 0 6px!important}#auth.xa small.err:empty,#auth.xa #pwr:empty,#auth.xa #uok:empty{display:none!important}#auth.xa #sbn{min-height:0!important}#auth.xa .xin .eye{top:26px;transform:translateY(-50%)}#auth.xa .set{margin-bottom:0}
@media(max-height:680px){.xart{width:130px}.xh{font-size:25px}}
@media(prefers-reduced-motion:reduce){.xart,#pwreset form{animation:none}}
</style>`);
const wrap=(input,icon)=>{const p=input.parentElement;p.classList.add('xin');p.insertAdjacentHTML('afterbegin',svg(I[icon]))};

/* ---- Create account ---- */
const IDS=['sn','su','sm','sp','sc'];let draft={};
function ready(){
  const b=$('sub');if(!b||b.textContent!==b.dataset.t)return;
  const v=i=>$(i).value;
  b.disabled=!(v('sn').trim()&&/^[a-z0-9_.]{3,20}$/i.test(v('su').trim())&&v('sm').trim()&&v('sp')&&v('sp')===v('sc')&&$('stc').checked);
}
function signup(a){
  const first=$('sn');if(!first||first.closest('.xcard'))return;
  const root=first.closest('.fld').parentElement;root.classList.add('xw');
  const head=root.firstElementChild;
  head.insertAdjacentHTML('afterend',"<h2 class='xh'>Create <b>Account</b></h2><p class='xp'>Join the Xtrend community today.</p><div class='xcard'></div>");
  const card=root.querySelector('.xcard'),end=$('sc').closest('.fld');
  let n=first.closest('.fld');while(n){const next=n.nextElementSibling;card.appendChild(n);if(n===end)break;n=next}
  ['user','at','mail','lock','lock'].forEach((ic,i)=>{const el=$(IDS[i]);wrap(el,ic);if(draft[IDS[i]])el.value=draft[IDS[i]]});
  $('sn').autocomplete='name';$('sm').autocomplete='email';$('sp').autocomplete=$('sc').autocomplete='new-password';
  $('stc').checked=!!draft.stc;$('stc').setAttribute('aria-label','Accept Terms and Privacy Policy');
  $('stc').closest('.set').firstElementChild.innerHTML=`I accept the <u onclick='auth("terms")'>Terms</u> and <u onclick='auth("privacy")'>Privacy Policy</u>`;
  const last=root.lastElementChild;last.innerHTML="Already have an account? <u>Sign in</u>";
  ready();
}
const original=window.auth;
window.auth=function(s){
  const a=$('auth');
  if($('sc'))draft={...Object.fromEntries(IDS.map(i=>[i,$(i).value])),stc:$('stc').checked};
  if(s==='login'||s==='suok')draft={};
  const out=original.apply(this,arguments);
  if(s!=='splash'){a.classList.toggle('xa',s==='signup'&&!!$('sc'));if(s==='signup')signup(a)}
  return out;
};
for(const t of ['input','change','focusout'])document.addEventListener(t,e=>{if(e.target.closest('#auth.xa'))setTimeout(ready)});
document.addEventListener('focusin',e=>{if(e.target.matches('#auth.xa input,#pwreset input'))setTimeout(()=>e.target.scrollIntoView({block:'center',behavior:'smooth'}),300)});

/* ---- Reset password and code ---- */
let email='',until=0,tick;
const mask=m=>m.replace(/^(.)[^@]*(@.*)$/,'$1•••$2');
document.addEventListener('submit',e=>{const f=e.target.closest('#pwreset');if(!f)return;const r=f.querySelector('#rem');if(r)email=r.value.trim().toLowerCase();const b=f.querySelector('#npb');if(!b.disabled)b.classList.add('busy')},true);
function otp(form,real){
  real.type='hidden';
  const box=document.createElement('div');box.className='xotp';box.setAttribute('role','group');box.setAttribute('aria-label','6-digit code');
  box.innerHTML=[1,2,3,4,5,6].map(n=>`<input inputmode='numeric' autocomplete='${n===1?'one-time-code':'off'}' aria-label='Digit ${n} of 6'>`).join('');
  real.after(box);const c=[...box.children];
  const sync=()=>{real.value=c.map(x=>x.value).join('');form.querySelector('#npb').disabled=real.value.length<6;if(real.value.length===6)form.requestSubmit()};
  const fill=(i,text)=>{const d=text.replace(/\D/g,'').slice(0,6-i);[...d].forEach((x,k)=>c[i+k].value=x);if(!d)c[i].value='';else c[Math.min(5,i+d.length)].focus();sync()};
  c.forEach((el,i)=>{el.oninput=()=>fill(i,el.value);el.onpaste=e=>{e.preventDefault();const d=e.clipboardData.getData('text');fill(d.replace(/\D/g,'').length===6?0:i,d)};
    el.onfocus=()=>el.select();el.onkeydown=e=>{if(e.key==='Backspace'&&!el.value&&i){e.preventDefault();c[i-1].value='';c[i-1].focus();sync()}}});
  c[0].focus();
}
function countdown(link){
  clearInterval(tick);
  const paint=()=>{if(!link.isConnected)return clearInterval(tick);const s=Math.max(0,Math.ceil((until-Date.now())/1000));link.textContent=s?`Resend Code 0${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:'Resend Code';link.setAttribute('aria-disabled',!!s);if(!s)clearInterval(tick)};
  const send=link.onclick;
  link.onclick=e=>{e.preventDefault();if(Date.now()<until)return;until=Date.now()+60000;countdown2();send(e)};
  const countdown2=()=>{clearInterval(tick);paint();tick=setInterval(paint,500)};
  countdown2();
}
function reset(o){
  const form=o.querySelector('form');if(!form||form.dataset.x)return;form.dataset.x=1;
  const h=form.querySelector('h2'),b=form.querySelector('#npb'),x=form.querySelector('#npx'),code=form.querySelector('#rcode'),rem=form.querySelector('#rem');
  const [a,z]=h.textContent==='Reset password'?['Reset','Password']:h.textContent==='Enter your code'?['Enter Your','Code']:[h.textContent,''];
  h.className='xh';h.innerHTML=`${a} <b>${z}</b>`;
  h.insertAdjacentHTML('beforebegin',`<button type='button' class='xbk' aria-label='Back to login'>${svg(I.back)}</button>${art[code?'code':'lock']}`);
  form.querySelector('.xbk').onclick=()=>x.click();x.textContent='Back to Login';
  new MutationObserver(()=>{if(!b.disabled)b.classList.remove('busy')}).observe(b,{attributes:true,attributeFilter:['disabled']});
  if(rem){h.insertAdjacentHTML('afterend',"<p class='xp'>Enter your account email and we'll send you a verification code.</p>");
    const d=document.createElement('div');rem.before(d);d.appendChild(rem);wrap(rem,'mail');rem.placeholder='Your account email';b.textContent='Send Code';
    const ok=()=>b.disabled=!/^[^ @]+@[^ @]+[.][^ @]+$/.test(rem.value.trim());rem.oninput=ok;ok()}
  if(code){const p=h.nextElementSibling;p.className='xp';p.textContent=`If an account exists for ${email?mask(email):'that email'}, we sent it a 6-digit code.`;
    b.textContent='Verify Code';b.disabled=true;otp(form,code);until=Date.now()+60000;countdown(form.querySelector('#rsend'))}
  form.insertAdjacentHTML('beforeend',`<div class='xft'>${svg(I.safe,30)}${code?'Secure • Fast • Reliable':'Your account is safe with us.'}</div>`);
}
new MutationObserver(()=>{const o=$('pwreset');if(!o)return;reset(o);if(!o.dataset.seen){o.dataset.seen=1;new MutationObserver(()=>reset(o)).observe(o,{childList:true})}}).observe(document.body,{childList:true});
})();
