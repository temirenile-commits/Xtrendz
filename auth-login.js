/* XTREND login page, plus the logo colours for all auth screens. Load after auth-ui.js. */
(()=>{
/* auth-ui.js forces the auth overlay to display:block!important, which stops the app hiding it after sign-in.
   Drop that one rule so the app's own show/hide works again. */
document.querySelectorAll('style').forEach(s=>{const bad='#auth.xa{display:block!important}';if(s.textContent.includes(bad))s.textContent=s.textContent.replace(bad,'')});
const svg=d=>`<svg width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='${d}'/></svg>`;
document.head.insertAdjacentHTML('beforeend',`<style>
#auth.xa.xl .xw{display:flex;flex-direction:column;min-height:100%}#auth.xa.xl .xw>:first-child{margin-top:4vh}
#auth.xa.xl .xw>:first-child img{width:76px!important}#auth.xa.xl .xw>:first-child h1{font-size:24px!important}
#auth.xa .set u{text-underline-offset:3px}#auth.xa #xrm:checked+i{background:#6c3bff}
#auth.xa .xrow{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:2px 2px 0;font-size:13px}
#auth.xa .xrow label{display:flex;align-items:center;gap:8px}#auth.xa .xrow input{width:18px;height:18px;accent-color:#6c3bff}
.xa .xlink{background:none;border:0;padding:8px 0;color:#a77bff;font:inherit;cursor:pointer}
#auth.xa #lob{width:100%;height:54px;border:0!important;border-radius:28px!important;background:linear-gradient(100deg,#9a66ff,#4318e0)!important;color:#fff!important;font-weight:700;font-size:16px;margin:14px 0 10px!important}
#auth.xa #lob:active{transform:scale(.98)}#auth.xa #lob:disabled{opacity:.45}
.xa .xnew{text-align:center;color:#9b97ae;margin-top:18px}
.xa .xfoot{margin-top:auto;padding-top:24px;text-align:center;color:#9b97ae;font-size:13px}.xa .xfoot svg{color:#8d5cff;display:block;margin:0 auto 6px}
/* Colours taken from the logo: silver chrome on black, for all four auth screens. */
#auth.xa,#pwreset{--bd:#2e3036;--mut:#9a9da5;background:radial-gradient(120% 45% at 100% 0,#30333a 0,transparent 55%),radial-gradient(90% 35% at 100% 100%,#24262c 0,transparent 60%),#050506!important}
#auth.xa .xh b,#pwreset .xh b{background:linear-gradient(180deg,#fff 20%,#9aa1ab 60%,#e9ecf1);-webkit-background-clip:text;background-clip:text;color:transparent}
#auth.xa .xp,#auth.xa .xin>svg,#pwreset .xp,#pwreset .xin>svg{color:#c3c6cd}
#auth.xa .xcard{background:#0e0f12cc}
#auth.xa .xin input,#pwreset .xin input,#pwreset .xotp input,#pwreset .xbk{background:#121316!important}
#auth.xa input:focus,#pwreset input:focus{border-color:#d7dbe2!important;box-shadow:0 0 0 3px #d7dbe233!important}
#auth.xa #sub,#auth.xa #lob,#pwreset #npb{background:linear-gradient(135deg,#fff,#cdd2da 40%,#8d949e 72%,#e4e7ec)!important;color:#0b0c0f!important}
#pwreset #npb.busy::after{border-color:#0003;border-top-color:#000}
#auth.xa .set u,#auth.xa .xlink,#auth.xa .xw u,#pwreset #rsend,#pwreset #npx{color:#e3e6ec!important}
#pwreset #rsend[aria-disabled=true]{color:#73767e!important}
#auth.xa #stc:checked+i{background:#c3c8d0}#auth.xa #stc:checked+i::after{background:#0b0c0f}
.xa .xfoot svg,#pwreset .xft svg{color:#cdd2da}
.xart stop:first-child{stop-color:#f4f6f9}.xart stop:last-child{stop-color:#6f767f}
.xart [fill='#7b4dff']{fill:#aab0ba}.xart [stroke='#a77bff'],.xart [stroke='#8d5cff']{stroke:#cdd2da}
.xart [fill='#170b3d'],.xart [fill='#0d0a1c']{fill:#111216}.xart [stroke='#fff']{stroke:#111216}
</style>`);
function ready(){const b=$('lob');if(b&&b.textContent===b.dataset.t)b.disabled=!($('li').value.trim()&&$('lp').value)}
function login(){
  const id=$('li');if(!id||id.closest('.xcard'))return;
  const root=id.closest('.fld').parentElement;root.classList.add('xw');
  root.firstElementChild.insertAdjacentHTML('afterend',"<h2 class='xh'>Welcome <b>Back</b></h2><p class='xp'>Sign in to your Xtrend account.</p><div class='xcard'></div>");
  const card=root.querySelector('.xcard');card.append(id.closest('.fld'),$('lp').closest('.fld'));
  [[id,'M3 6h18v12H3zM3 7l9 7 9-7','email'],[$('lp'),'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3','current-password']].forEach(([el,d,ac])=>{el.parentElement.classList.add('xin');el.parentElement.insertAdjacentHTML('afterbegin',svg(d));el.autocomplete=ac;el.onkeydown=e=>{if(e.key==='Enter'&&!$('lob').disabled)$('lob').click()}});
  /* The app's "Remember me" switch is not wired to anything, so it is left out. */
  const set=root.querySelector('.set');if(set)set.remove();
  const links=[...root.children].filter(n=>n.classList.contains('lk'));links.forEach(n=>n.remove());
  card.insertAdjacentHTML('afterend',"<div class='xrow' style='justify-content:flex-end'><button type='button' class='xlink' onclick='auth(\"recover\")'>Forgot password?</button></div>");
  $('lob').textContent=$('lob').dataset.t='Sign in';
  $('lob').insertAdjacentHTML('afterend',"<div class='xnew'>New to Xtrend? <button type='button' class='xlink' onclick='auth(\"signup\")'>Create account</button></div><div class='xfoot'>"+svg('M12 3l8 3v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6zM9 12l2 2 4-4')+"Secure • Fast • Reliable</div>");
  ready();
}
const original=window.auth;
window.auth=function(s){
  const out=original.apply(this,arguments);
  if(s!=='splash'){const a=$('auth');a.classList.toggle('xl',s==='login'&&!!$('lob'));if(s==='login'&&$('lob')){a.classList.add('xa');login()}}
  return out;
};
for(const t of ['input','change','focusout'])document.addEventListener(t,e=>{if(e.target.closest('#auth.xl'))setTimeout(ready)});
})();
