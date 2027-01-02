/* Settings > Legal. The documents are managed in /admin > Legal section. Also used by the Terms and Privacy links on sign-up. */
(()=>{
const HELP='Questions go to Team Xtrendz through Settings, then Help and support.',CACHE='xt-legal',BUILT=['UsagePolicy','ConsumerTerms','PrivacyPolicy','Licenses'];
let docs=null,loading=null;
try{docs=JSON.parse(localStorage.getItem(CACHE))}catch(e){}
function load(){
  return loading=loading||fetch(SB.url+'/rest/v1/policies?select=slug,title,body,updated_at&area=eq.Legal&status=eq.published&order=created_at,title',{headers:{apikey:SB.anonKey}})
    .then(r=>{if(!r.ok)throw new Error('legal');return r.json()})
    .then(rows=>{docs=rows.filter(d=>d.slug);try{localStorage.setItem(CACHE,JSON.stringify(docs))}catch(e){}register();return docs})
    .finally(()=>setTimeout(()=>loading=null,30000));
}
/* "## heading" starts a card, "- " makes a bullet, anything else is a paragraph */
function body(text){
  return String(text).split(/^## /m).filter(s=>s.trim()).map((part,i)=>{
    const lines=part.split('\n'),head=i>0||/^## /.test(text)?lines.shift():'';
    let out='',list=false;
    lines.filter(l=>l.trim()).forEach(l=>{const bullet=/^- /.test(l.trim());
      if(bullet&&!list){out+="<ul style='margin:6px 0 0;padding-left:18px;line-height:1.55'>";list=true}
      if(!bullet&&list){out+='</ul>';list=false}
      out+=bullet?'<li>'+esc(l.trim().slice(2))+'</li>':"<p style='margin:6px 0 0;line-height:1.55'>"+esc(l)+'</p>'});
    return "<div class='glass card'>"+(head?'<b>'+esc(head)+'</b>':'')+out+(list?'</ul>':'')+'</div>';
  }).join('');
}
const find=k=>docs&&docs.find(d=>d.slug===k);
function page(k){
  const d=find(k);
  if(!d)return "<div class='glass card'>This document is not available.</div>";
  return "<h3 style='text-align:center;margin-bottom:2px'>"+esc(d.title)+"</h3><small style='display:block;text-align:center;color:var(--mut);margin-bottom:10px'>Last updated "+esc(new Date(d.updated_at).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}))+'</small>'+body(d.body)+"<small style='display:block;color:var(--mut);margin:10px 4px'>"+HELP+'</small>';
}
let n=0;
function screen(k){
  const id='xtlg'+(++n);
  const show=()=>{const box=$(id);if(box)box.innerHTML=page(k)};
  setTimeout(()=>load().then(show,()=>{if(find(k))show();else{const box=$(id);if(box)box.innerHTML="<div class='glass card'>Could not load. Check your connection and open it again.</div>"}}),30);
  return "<div id='"+id+"'>"+(find(k)?page(k):"<div class='glass card'>Loading...</div>")+'</div>';
}
function register(){(docs||[]).map(d=>d.slug).concat(BUILT).forEach(k=>S[k]=()=>screen(k))}
register();load().catch(()=>{});
/* the Legal menu: hide deleted documents and list new ones */
function menu(){
  if(!docs)return;
  const row=k=>[...document.querySelectorAll('[onclick]')].find(e=>!e.dataset.extra&&e.getAttribute('onclick').includes(k));
  let last=null;
  BUILT.forEach(k=>{const e=row(k);if(!e)return;const hide=find(k)?'':'none';if(e.style.display!==hide)e.style.display=hide;last=e});
  if(!last||last.parentElement.dataset.legal)return;
  last.parentElement.dataset.legal=1;
  docs.filter(d=>!BUILT.includes(d.slug)).reverse().forEach(d=>{
    const e=last.cloneNode(true);e.dataset.extra=1;e.style.display='';e.setAttribute('onclick',"openS('"+d.slug.replace(/[^\w-]/g,'')+"')");
    const walk=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let t;while((t=walk.nextNode()))if(t.textContent.trim()){t.textContent=d.title;break}
    last.after(e);
  });
}
new MutationObserver(menu).observe(document.body,{childList:true,subtree:true});
/* the sign-up screen's Terms and Privacy links showed placeholder text */
const LINKS={terms:'ConsumerTerms',privacy:'PrivacyPolicy'},auth0=window.auth;
window.auth=function(s){
  const out=auth0.apply(this,arguments),k=LINKS[s],root=$('auth');
  if(k&&root){
    const h=[...root.querySelectorAll('h1,h2,h3')].find(h=>/Terms|Privacy/.test(h.textContent)),p=h&&h.nextElementSibling;
    if(p&&p.tagName==='P'){
      const box=document.createElement('div');box.style.cssText='max-height:55vh;overflow:auto;text-align:left;font-size:13px';box.textContent='Loading...';p.replaceWith(box);
      const fill=()=>{const a=find(k),b=k==='ConsumerTerms'&&find('UsagePolicy');if(a)h.textContent=a.title;box.innerHTML=(a?body(a.body):'This document is not available.')+(b?body(b.body):'')};
      load().then(fill,fill);
    }
  }
  return out;
};
})();
