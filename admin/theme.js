/* Xtrend Admin look: sidebar, departments, compact records with a side panel. Restyles only; the dashboard code does the work. */
(()=>{
document.head.insertAdjacentHTML('beforeend',`<style>
:root{--ac:#9d8cff;--wn:#ffc46b}
:root.light{--bg:#f5f4fb;--pn:#fff;--ln:#dcd9ef;--tx:#1b1833;--mu:#625d86;--ac:#5b45d6}
body{font:14px/1.5 'IBM Plex Sans',system-ui,sans-serif;padding-left:230px}
header,main{max-width:none;margin:0}header{display:flex;gap:10px;align-items:center;border-bottom:1px solid var(--ln)}header b{margin-right:auto}
nav{position:fixed;inset:0 auto 0 0;width:230px;max-width:none;margin:0;display:flex;flex-direction:column;gap:2px;overflow:auto;border-right:1px solid var(--ln);background:var(--bg);z-index:5}
nav:empty{display:none}body:has(nav:empty){padding-left:0}
nav button{background:none;border:0;text-align:left;border-radius:6px;padding:6px 8px;flex:none}
nav button.on{background:var(--pn);color:var(--tx);box-shadow:inset 3px 0 var(--ac)}
nav h4{margin:14px 8px 4px;color:var(--mu);font-weight:500}
#menu{display:none}
.stats{display:flex;flex-wrap:wrap;border-block:1px solid var(--ln)}.stats .card{flex:1 1 130px;background:none;border:0}.stats h2{margin:0}
.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}.bars{display:flex;gap:3px;align-items:flex-end;height:110px}.bars i{flex:1;min-height:1px;background:var(--ac);border-radius:3px 3px 0 0}
.rec{cursor:pointer;margin:0;border-width:0 0 1px;border-radius:0;background:none}
.rec:not(.open)>div:nth-child(n+4){display:none}.rec:not(.open):hover{background:var(--pn)}
.rec.open{position:fixed;inset:0 0 0 auto;width:min(520px,100vw);overflow:auto;z-index:9;background:var(--pn);border-left:1px solid var(--ln);box-shadow:-12px 0 40px #0008;padding:20px}
@media(max-width:800px){body{padding-left:0}#menu{display:block}nav{display:none}body.open nav{display:flex}}
</style>`);
const header=document.querySelector('header'),nav=document.querySelector('nav'),main=document.querySelector('main');
const add=(text,id,first,fn)=>{const b=document.createElement('button');b.id=id;b.textContent=text;b.onclick=fn;first?header.prepend(b):header.append(b)};
add('\u2630','menu',true,()=>document.body.classList.toggle('open'));
add('Theme','theme',false,()=>document.documentElement.classList.toggle('light'));
const GROUPS={Dashboard:'Overview',Users:'Management','News channels':'Operations',Policies:'Control centre'};
new MutationObserver(()=>{
  if(nav.querySelector('h4'))return;
  [...nav.children].forEach(b=>{const g=GROUPS[b.textContent];if(g){const h=document.createElement('h4');h.textContent=g;b.before(h)}});
}).observe(nav,{childList:true});
let charted;
async function charts(box){
  const names=['New users','Posts','Views'];
  const data=await Promise.all(['users','posts','views'].map(m=>rpc('admin_series',{p_metric:m})));
  if(!box.isConnected)return;
  box.innerHTML=data.map((rows,i)=>{const v=rows.map(r=>Number(Object.values(r)[1])),max=Math.max(1,...v);return `<section><h3>${names[i]}, 30 days: ${v.reduce((a,b)=>a+b,0)}</h3><div class="bars">${v.map(x=>`<i style="height:${x/max*100}%"></i>`).join('')}</div></section>`}).join('');
}
new MutationObserver(()=>{
  const first=main.firstElementChild;
  if(first&&first.classList.contains('card')&&!first.querySelector('input,button,select')&&first.querySelector('h2')){
    const s=document.createElement('div');s.className='stats';s.append(...main.querySelectorAll(':scope>.card'));
    const c=document.createElement('div');c.className='charts';main.append(s,c);
    charts(c).catch(e=>c.textContent=e.message);
  }
  main.querySelectorAll(':scope>.card:not(.rec)').forEach(c=>{
    if(c.querySelector(':scope>input,:scope>select,:scope>textarea'))return;
    c.classList.add('rec');c.tabIndex=0;
  });
}).observe(main,{childList:true});
document.addEventListener('click',e=>{
  if(e.target.closest('nav button'))document.body.classList.remove('open');
  if(e.target.closest('button,input,select,textarea,a'))return;
  const card=e.target.closest('.rec'),open=document.querySelector('.rec.open');
  if(open&&open!==card)open.classList.remove('open');
  else if(card&&!open)card.classList.add('open');
  else if(card&&e.target===card)card.classList.remove('open');
});
new MutationObserver(()=>main.querySelectorAll('.rec').forEach(c=>{
  if(c.querySelector('.shut'))return;
  const b=document.createElement('button');b.className='shut';b.textContent='Close';b.onclick=()=>c.classList.remove('open');c.append(b);
})).observe(main,{childList:true});
document.head.insertAdjacentHTML('beforeend','<style>.rec:not(.open) .shut{display:none}.rec .shut{display:block;margin-top:10px}.rec.open .shut{display:block}.rec:not(.open) .shut{display:none}</style>');
})();
