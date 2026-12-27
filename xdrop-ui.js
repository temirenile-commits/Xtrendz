/* XDrop post card, glass XDrop sheet with a proper back route, and the group Overview layout. Loads last. */
(()=>{
const RX=/#gift=([a-f0-9]{32})/,PIC='/xdrop-gift.jpg';
const pic=alt=>`<img class='xdp' src='${PIC}' alt='${alt}' onerror="this.onerror=null;this.src='/xdrop.svg'">`;
const logo=()=>{const i=document.querySelector('header img.lgx');return i&&i.src?`<img class='xdl' src='${i.src}' alt=''>`:''};
document.head.appendChild(Object.assign(document.createElement('style'),{textContent:`
.xdt{margin:8px 0;font-size:16px}.xdc{border:1px solid #8884;border-radius:18px;overflow:hidden;background:#8881;cursor:pointer}
.xdb{position:relative;aspect-ratio:2/1;background:#0b0714}.xdb .xdp{width:100%;height:100%;object-fit:cover}
.xdb div{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:14px;color:#fff;background:linear-gradient(90deg,#000d,#0006 55%,#0000)}
.xdb strong{display:flex;align-items:center;gap:8px;font-size:30px}.xdl{width:34px;height:34px;object-fit:contain}
.xdi{padding:12px}.xdn{display:flex;align-items:center;gap:8px}.xdn .xdl{width:24px;height:24px}.xdn i{font-style:normal;width:16px;height:16px;border-radius:50%;background:#7c3aed;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center}
.xdi>b{display:block;margin:8px 0 4px;font-size:17px}.xdi p{margin:0 0 10px;color:var(--mut)}
.xdr{display:flex;gap:8px;align-items:center}.xdr span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:1px solid #8884;border-radius:99px;padding:10px 14px;color:var(--mut)}
.xdr em{font-style:normal;font-weight:700;background:#6d28d9;color:#fff;border-radius:99px;padding:11px 18px;white-space:nowrap}
div:has(>.xf.glass.card){background:#0008!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
html body .xf.glass.card{background:rgba(24,27,40,.66)!important;-webkit-backdrop-filter:blur(24px) saturate(1.4);backdrop-filter:blur(24px) saturate(1.4);border:1px solid #fff2!important;border-radius:22px!important;max-height:90dvh!important;overscroll-behavior:contain}
html body .xf input,html body .xf select{background:#ffffff12!important;border-color:#fff2!important}
.xd-art{margin:10px auto!important}html body .xd-art img{aspect-ratio:16/9;object-fit:cover;max-height:30vh}
html body .xf button.xdback{position:sticky;top:0;z-index:2;margin:0 0 8px;background:#1b1e2ccc!important;backdrop-filter:blur(8px)}
#xgp [data-p='0'] .xm{background:none!important;border:0!important;box-shadow:none!important;padding:0!important}
#xgp [data-p='0'] .xm>b{display:none}#xgp .xm .gpg{gap:10px}#xgp .xm .gpg>*{aspect-ratio:2/3;border:1px solid #8884;border-radius:16px}
.xrow{display:flex;align-items:center;gap:12px;cursor:pointer}.xrow i{width:42px;height:42px;border-radius:50%;border:1px solid #8885;background:#8882;flex:none}.xrow b{display:block}.xrow small{color:var(--mut)}
.xfold:not(.open)>:not(.xrow){display:none}`}));

const base=postH;
postH=function(p){
  const hit=RX.exec(p&&p.tx||'');if(!hit)return base(p);
  const card=`<div class='xdt'>\ud83c\udf81 XDrop! Tap to open:</div><div class='xdc'><div class='xdb'>${pic('XDrop gift box')}<div><strong>${logo()}XDrop</strong><small>Open. Discover. Win.</small></div></div><div class='xdi'><div class='xdn'>${logo()}XDrop<i>\u2713</i></div><b>Claim Your XDrop Gift</b><p>Open the link and get amazing rewards, surprise bonuses and more!</p><div class='xdr'><span>\ud83d\udd17 ${location.origin}/#gift=${hit[1]}</span><em>Open Link</em></div></div></div>`;
  return base(p).replace(/<div class='ptx'>[\s\S]*?<\/div>/,()=>card);
};

function art(){
  document.querySelectorAll(".xd-art img[src='/xdrop.svg']:not([data-x])").forEach(i=>{i.dataset.x=1;i.onerror=()=>{i.onerror=null;i.src='/xdrop.svg'};i.src=PIC;i.alt='XDrop gift box'});
  document.querySelectorAll('.xf button').forEach(b=>{if(b.textContent==='\u00d7 Close'&&!b.classList.contains('xdback')){b.classList.add('xdback');b.textContent='\u2039 Back'}});
}
/* the phone back button closes the XDrop sheet and stays on the screen behind it */
const sheet=()=>{const c=document.querySelector('.xf.glass.card');return c&&c.parentElement};
let pushed=false;
function route(){
  if(sheet()&&!pushed){pushed=true;history.pushState({xd:1},'')}
  else if(!sheet()&&pushed){pushed=false;if(history.state&&history.state.xd)history.back()}
}
addEventListener('popstate',()=>{const s=sheet();if(s){pushed=false;s.remove()}});

/* Overview: three tall tiles, then a row each for links and files */
function overview(){
  const pane=document.querySelector("#xgp [data-p='0']");if(!pane)return;
  pane.querySelectorAll(':scope>.card').forEach(c=>{
    const h=c.querySelector('b');if(!h||c.dataset.x)return;
    if(h.textContent==='Media history'){document.querySelector("#xgp [data-p='2']").appendChild(c);return}
    const m=/^(Photos and videos|Shared links|Shared files) \((\d+)\)/.exec(h.textContent);if(!m)return;c.dataset.x=1;
    if(m[1][0]==='P'){c.classList.add('xm');const g=c.querySelector('.gpg');for(let i=+m[2];i<3;i++)g.appendChild(document.createElement('span'));return}
    const row=document.createElement('div');row.className='xrow';
    row.innerHTML=`<i></i><div><b>${m[1]}</b><small>${m[2]} ${m[1]==='Shared links'?'links':'files'}</small></div>`;
    row.onclick=()=>c.classList.toggle('open');h.replaceWith(row);c.classList.add('xfold');
  });
}
new MutationObserver(()=>{art();route();overview()}).observe(document.body,{childList:true,subtree:true});
if(/#gift=/.test(document.body.textContent))openS(CUR,1);
})();
