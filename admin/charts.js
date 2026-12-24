/* Overview charts: one small chart per measure, daily values for the last 30 days, refreshed every minute. */
(()=>{
const NAMES=[['users','New users'],['posts','Posts published'],['reels','Reels published'],['comments','Comments'],['communities','New communities'],['views','Post and reel views']];
const css=document.createElement('style');
css.textContent=`
#xtc{margin:16px 0}.xtc-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.xtc-head h3{margin:0}.xtc-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr))}
.xtc-card{background:var(--pn);border:1px solid var(--ln);border-radius:10px;padding:14px;min-width:0}
.xtc-card h4{margin:0;font-size:13px;font-weight:500;color:var(--mu)}
.xtc-top{display:flex;justify-content:space-between;align-items:flex-end;gap:8px;margin:2px 0 32px}
.xtc-total{font-size:28px;font-weight:700;line-height:1.1}.xtc-total small{font-size:12px;font-weight:400;color:var(--mu);margin-left:6px}
.xtc-week{font-size:12px;color:var(--mu);text-align:right}.xtc-week b{display:block;font-size:14px;color:var(--tx)}
.xtc-body{display:grid;grid-template-columns:34px minmax(0,1fr);column-gap:6px}
.xtc-y{position:relative;height:130px;font-size:11px;color:var(--mu);font-variant-numeric:tabular-nums}
.xtc-y span{position:absolute;right:0;transform:translateY(50%);line-height:1}
.xtc-plot{position:relative;height:130px;border-bottom:1px solid var(--mu);touch-action:pan-y;cursor:crosshair}
.xtc-line{position:absolute;left:0;right:0;border-top:1px solid var(--ln)}
.xtc-bars{position:absolute;inset:0;display:flex;gap:2px;align-items:flex-end}
.xtc-col{flex:1;height:100%;display:flex;align-items:flex-end;min-width:0}
.xtc-col i{display:block;width:100%;background:var(--ac);border-radius:4px 4px 0 0}
.xtc-col.on{background:color-mix(in srgb,var(--mu) 18%,transparent)}
.xtc-tip{position:absolute;top:-8px;transform:translate(-50%,-100%);background:var(--bg);border:1px solid var(--ln);border-radius:6px;padding:4px 8px;font-size:12px;white-space:nowrap;pointer-events:none;z-index:2}
.xtc-x{grid-column:2;display:flex;justify-content:space-between;font-size:11px;color:var(--mu);margin-top:5px}
.xtc-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--mu)}
.xtc-card details{margin-top:10px;font-size:12px}.xtc-card summary{cursor:pointer;color:var(--mu)}
.xtc-card table{width:100%;margin-top:6px}.xtc-card td,.xtc-card th{padding:3px 0;text-align:left}.xtc-card td+td,.xtc-card th+th{text-align:right}`;
document.head.appendChild(css);

const n=v=>Number(v).toLocaleString('en-GB');
const day=(d,long)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC',...(long?{weekday:'short'}:{})});
/* a round number at or above the largest value, with a whole-number halfway line */
const ceil=m=>{if(m<=4)return 4;const p=10**Math.floor(Math.log10(m));return [1,2,4,5,8,10].map(k=>k*p).find(v=>v>=m&&v%2===0)||10*p};
function card(rows,name){
  const v=rows.map(r=>Number(r.value)),total=v.reduce((a,c)=>a+c,0),week=v.slice(-7).reduce((a,c)=>a+c,0),top=ceil(Math.max(...v,0));
  const at=i=>rows[Math.round(i*(rows.length-1)/4)];
  return `<section class="xtc-card" aria-label="${name}: ${n(total)} in the last 30 days"><h4>${name}</h4>
<div class="xtc-top"><div class="xtc-total">${n(total)}<small>last 30 days</small></div><div class="xtc-week">Last 7 days<b>${n(week)}</b></div></div>
<div class="xtc-body"><div class="xtc-y" aria-hidden="true">${[0,.5,1].map(f=>`<span style="bottom:${f*100}%">${n(top*f)}</span>`).join('')}</div>
<div class="xtc-plot" tabindex="0" aria-label="${name} by day. Use left and right arrow keys."><div class="xtc-line" style="top:0"></div><div class="xtc-line" style="top:50%"></div>
<div class="xtc-bars">${rows.map((r,i)=>`<div class="xtc-col" data-d="${day(r.bucket,1)}" data-v="${n(v[i])}"><i style="height:${v[i]?Math.max(2,v[i]/top*100):0}%"></i></div>`).join('')}</div>
${total?'':'<div class="xtc-empty">No activity in the last 30 days</div>'}<div class="xtc-tip" hidden></div></div>
<div class="xtc-x" aria-hidden="true">${rows.length?[0,1,2,3,4].map(i=>`<span>${day(at(i).bucket)}</span>`).join(''):''}</div></div>
<details><summary>Show daily figures</summary><table><tr><th>Day</th><th>${name}</th></tr>${rows.slice().reverse().filter(r=>Number(r.value)).map(r=>`<tr><td>${day(r.bucket,1)}</td><td>${n(r.value)}</td></tr>`).join('')||'<tr><td colspan="2">Nothing recorded</td></tr>'}</table></details></section>`;
}
let call=null;
const stamp=()=>'Updated '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const draw=series=>`<div class="xtc-head"><h3>Activity, last 30 days</h3><span class="mu" id="xtc-when" role="status">${stamp()}</span></div><div class="xtc-grid">${series.map((r,i)=>card(r,NAMES[i][1])).join('')}</div>`;
window.xtCharts=(series,rpc)=>{call=rpc;return `<div id="xtc">${draw(series)}</div>`};

function pick(plot,i){
  const cols=plot.querySelectorAll('.xtc-col'),tip=plot.querySelector('.xtc-tip');
  cols.forEach(c=>c.classList.remove('on'));
  if(i<0||!cols[i]){tip.hidden=true;delete plot.dataset.i;return}
  const c=cols[i];c.classList.add('on');plot.dataset.i=i;tip.hidden=false;tip.textContent=c.dataset.d+': '+c.dataset.v;
  const half=tip.offsetWidth/2;tip.style.left=Math.min(plot.clientWidth-half,Math.max(half,c.offsetLeft+c.offsetWidth/2))+'px';
}
const point=e=>{const plot=e.target.closest&&e.target.closest('.xtc-plot');if(!plot)return;const r=plot.getBoundingClientRect(),count=plot.querySelectorAll('.xtc-col').length;
  pick(plot,Math.min(count-1,Math.max(0,Math.floor((e.clientX-r.left)/r.width*count))))};
addEventListener('pointermove',point);addEventListener('pointerdown',point);
addEventListener('pointerout',e=>{const plot=e.target.closest&&e.target.closest('.xtc-plot');if(plot&&e.pointerType==='mouse'&&!plot.contains(e.relatedTarget))pick(plot,-1)});
addEventListener('keydown',e=>{const plot=e.target.classList&&e.target.classList.contains('xtc-plot')&&e.target;if(!plot||!/^Arrow(Left|Right)$/.test(e.key))return;
  e.preventDefault();const last=plot.querySelectorAll('.xtc-col').length-1,i='i'in plot.dataset?+plot.dataset.i:last+1;pick(plot,Math.min(last,Math.max(0,i+(e.key==='ArrowLeft'?-1:1))))});

/* live: fetch again every minute while the charts are on screen */
let busy=false;
setInterval(async()=>{
  const box=document.getElementById('xtc');
  if(!box||!call||busy||document.hidden||box.querySelector('details[open]'))return;
  busy=true;
  try{const series=await Promise.all(NAMES.map(([m])=>call('admin_series',{p_metric:m})));if(box.isConnected)box.innerHTML=draw(series)}
  catch(e){const w=document.getElementById('xtc-when');if(w)w.textContent='Could not refresh. Showing earlier figures.'}
  busy=false;
},60000);
})();
