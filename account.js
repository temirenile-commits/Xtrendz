/* Sign-up codes (email or SMS), phone sign-in, phone-link reminder, and Android contacts. */
(()=>{
/* Android app: give the friend screen the phone's contacts through the native plugin. */
const C=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Contacts;
if(C)try{Object.defineProperty(navigator,'contacts',{configurable:true,value:{select:async()=>{
  const p=await C.requestPermissions();if(p.contacts!=='granted'&&p.contacts!=='limited')throw new Error('Allow contacts in your phone settings to use this');
  const r=await C.getContacts({projection:{phones:true}});
  return (r.contacts||[]).map(c=>({tel:(c.phones||[]).map(x=>x.number).filter(Boolean)}))}}})}catch(e){}
if(typeof AUTH==='undefined'||!SB)return;
const phone=v=>{let s=String(v||'').replace(/[\s()-]/g,'');if(/^0\d{10}$/.test(s))s='+234'+s.slice(1);else if(/^234\d{10}$/.test(s))s='+'+s;return /^\+\d{8,15}$/.test(s)?s:null};
const who=v=>phone(v)?{phone:phone(v)}:{email:String(v).trim().toLowerCase()};
const settings=()=>fetch(SB.url+'/auth/v1/settings',{headers:{apikey:SB.anonKey}}).then(r=>r.json());
const user=async(method,body)=>{const r=await fetch(SB.url+'/auth/v1/user',{method,headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:body&&JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.msg||d.message||'Request failed');return d};
function sheet(html){
  const o=document.createElement('div');o.className='xacc';
  o.style.cssText='position:fixed;inset:0;z-index:10000;background:#050506;color:#fff;display:flex;overflow:auto;padding:24px';
  o.innerHTML="<div style='width:100%;max-width:380px;margin:auto;text-align:center'>"+html+"<p class='xm' role='alert' style='color:#ff9aa8;min-height:18px'></p></div>";
  document.body.appendChild(o);return o;
}
const box="style='width:100%;box-sizing:border-box;height:52px;margin:8px 0;padding:0 16px;border-radius:16px;border:1px solid #2e3036;background:#121316;color:#fff;font-size:18px;text-align:center'";
const main="style='width:100%;height:52px;margin:8px 0;border:0;border-radius:26px;background:linear-gradient(135deg,#fff,#cdd2da 40%,#8d949e 72%,#e4e7ec);color:#0b0c0f;font-weight:700;font-size:16px'";
const sub="style='background:none;border:0;color:#e3e6ec;padding:10px;font:inherit;text-decoration:underline'";
const say=(o,t)=>o.querySelector('.xm').textContent=t||'';

/* Ask for the code. check(code) verifies; resend() sends a new one. */
function codeSheet(to,check,resend){
  return new Promise((done,fail)=>{
    const o=sheet("<h2>Enter your code</h2><p>We sent a code to <b>"+esc(to)+"</b></p><input "+box+" inputmode='numeric' autocomplete='one-time-code' maxlength='8' aria-label='Verification code'><button "+main+" data-a='ok'>Verify</button><button "+sub+" data-a='again'>Resend code</button><button "+sub+" data-a='no'>Cancel</button>");
    let next=Date.now()+60000;
    o.onclick=async e=>{
      const a=e.target.dataset.a;if(!a)return;say(o);
      if(a==='no'){o.remove();return fail(new Error('Verification cancelled'))}
      try{
        if(a==='again'){const s=Math.ceil((next-Date.now())/1000);if(s>0)return say(o,'You can resend in '+s+' seconds');next=Date.now()+60000;await resend();return say(o,'A new code is on its way')}
        const code=o.querySelector('input').value.replace(/\D/g,'');if(code.length<6)return say(o,'Enter the whole code');
        e.target.disabled=true;const d=await check(code);o.remove();done(d);
      }catch(x){e.target.disabled=false;say(o,x.message||'That code did not work')}
    };
  });
}
function exists(){
  const o=sheet("<h2>You already have an account</h2><p>An account with these details exists. Log in, or reset your password.</p><button "+main+" data-a='login'>Back to login</button><button "+sub+" data-a='recover'>Forgot password?</button>");
  o.onclick=e=>{const a=e.target.dataset.a;if(a){o.remove();auth(a)}};
  return new Error('An account with these details already exists');
}

AUTH.signup=async(id,password,meta)=>{
  const w=who(id);let d;
  try{d=await AUTH.gt('/signup',{...w,password,data:meta})}
  catch(e){if(/already (been )?registered|already exists/i.test(e.message))throw exists();
    if(/phone.*(disabled|provider)|sms/i.test(e.message))throw new Error('Phone sign-up is not available yet. Use your email.');throw e}
  if(d.access_token){AUTH.save(d);return {session:1}}
  const u=d.user||d;if(u.identities&&!u.identities.length)throw exists();
  const type=w.phone?'sms':'signup';
  const s=await codeSheet(w.phone||w.email,token=>AUTH.gt('/verify',{type,token,...w}),()=>AUTH.gt('/resend',{type,...w}));
  AUTH.save(s);return {session:1};
};
const login=AUTH.login.bind(AUTH);
AUTH.login=async(id,password)=>{
  const p=phone(id);if(!p)return login(id,password);
  const d=await AUTH.gt('/token?grant_type=password',{phone:p,password});AUTH.save(d);return d;
};
const auth0=window.auth;
window.auth=function(s){const out=auth0.apply(this,arguments);const i=$('li');if(s==='login'&&i){i.placeholder='Email or phone number';i.type='text';i.autocomplete='username'}return out};

/* Every 3 days, ask people without a verified phone to link one. Only once SMS is switched on. */
let busy=false;
async function remind(){
  if(busy||!XDB.live()||document.querySelector('.xacc'))return;
  const key='xt-phone-remind-'+AUTH.uid();
  if(Date.now()-(+localStorage.getItem(key)||0)<2592e5)return;
  busy=true;
  try{
    const [st,me]=await Promise.all([settings(),user('GET')]);
    if(!(st.external&&st.external.phone)||me.phone_confirmed_at)return;
    localStorage.setItem(key,Date.now());
    const o=sheet("<h2>Link your phone number</h2><p>It helps you recover your account and lets your contacts find you.</p><input "+box+" type='tel' placeholder='0803 123 4567' aria-label='Phone number'><button "+main+" data-a='send'>Send code</button><button "+sub+" data-a='later'>Later</button>");
    o.onclick=async e=>{
      const a=e.target.dataset.a;if(a==='later')return o.remove();if(a!=='send')return;
      const p=phone(o.querySelector('input').value);if(!p)return say(o,'Enter a valid phone number');
      try{
        e.target.disabled=true;await user('PUT',{phone:p});o.remove();
        const d=await codeSheet(p,token=>AUTH.gt('/verify',{type:'phone_change',token,phone:p},apiTok()),()=>user('PUT',{phone:p}));
        if(d.access_token)AUTH.save(d);
        await XDB.rest('rpc/set_my_phone','POST',{p_phone:p},'return=representation');toast('Phone number linked');
      }catch(x){if(o.isConnected){e.target.disabled=false;say(o,x.message)}else toast(x.message)}
    };
  }catch(e){console.warn(e)}finally{busy=false}
}
setInterval(remind,20000);
})();
