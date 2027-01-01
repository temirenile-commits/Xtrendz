/* Happy New Year 2027 greeting. Shows once a day on each device, until the end of Sunday 3 January 2027. */
(()=>{
const now=new Date();
if(now<new Date(2027,0,1)||now>=new Date(2027,0,4))return;
const day=now.toDateString();
try{if(localStorage.getItem('xt-newyear')===day)return}catch(e){}
const css=document.createElement('style');
css.textContent=`.xtny{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(circle at 50% 20%,#2a1a5ee6,#050510f2);overflow:hidden}
.xtny-card{position:relative;max-width:360px;width:100%;text-align:center;color:#fff;padding:34px 24px;border-radius:28px;background:linear-gradient(160deg,#1b1640,#0c0a1f);border:1px solid #f5cf6b88;box-shadow:0 0 60px #f5cf6b33;animation:xtny-in .6s ease-out}
.xtny-card h2{margin:10px 0;font-size:34px;line-height:1.15;background:linear-gradient(90deg,#fff3c4,#f5cf6b,#ff9ac1,#9fe0ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.xtny-card p{margin:10px 0 22px;color:#d9d6f5;line-height:1.55}
.xtny-year{font-size:15px;letter-spacing:.5em;color:#f5cf6b;font-weight:800}
.xtny button{font:inherit;font-weight:800;border:0;border-radius:99px;padding:14px 34px;background:linear-gradient(90deg,#f5cf6b,#ffe9a8);color:#2a1c00;cursor:pointer}
.xtny i{position:absolute;top:-16px;width:8px;height:14px;border-radius:2px;animation:xtny-fall linear infinite}
@keyframes xtny-fall{to{transform:translateY(110vh) rotate(540deg)}}
@keyframes xtny-in{from{opacity:0;transform:scale(.85)}}
@media (prefers-reduced-motion:reduce){.xtny i{display:none}.xtny-card{animation:none}}`;
document.head.appendChild(css);
const box=document.createElement('div');
box.className='xtny';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Happy New Year');
box.innerHTML="<div class='xtny-card'><div style='font-size:44px'>\ud83c\udf86\ud83e\udd42\ud83c\udf87</div><div class='xtny-year'>2027</div><h2>Happy New Year!</h2><p>From all of us at Xtrendz: may your year be full of joy, good people and big wins. Thank you for being here. \u2728</p><button type='button'>Let\u2019s go</button></div>";
const colors=['#f5cf6b','#ff7aa8','#7fd4ff','#a78bfa','#5ee6a8'];
for(let n=0;n<40;n++){const c=document.createElement('i');c.style.cssText='left:'+Math.random()*100+'%;background:'+colors[n%5]+';animation-duration:'+(3+Math.random()*4)+'s;animation-delay:'+(-Math.random()*6)+'s';box.prepend(c)}
const close=()=>{box.remove();try{localStorage.setItem('xt-newyear',day)}catch(e){}};
box.querySelector('button').onclick=close;
box.addEventListener('click',e=>{if(e.target===box)close()});
document.body.appendChild(box);
box.querySelector('button').focus();
})();
