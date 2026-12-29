/* Xtrend Studio, verification applications and the music chart. */
(()=>{
const rpc=(f,a)=>XDB.rest('rpc/'+f,'POST',a||{});
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const button=(box,label,run)=>{const b=el('button','fol',label);b.style.margin='6px 6px 0 0';b.onclick=async()=>{b.disabled=true;try{await run()}catch(e){toast(e.message||'Something went wrong')}b.disabled=false};box.append(b)};
const KINDS={studio:'Join Xtrend Studio (musicians)',music:'Verified musician',creator:'Verified creator',news:'Verified news channel',podcast:'Verified podcast',movies:'Verified movie publisher'};
const field=(box,node)=>{node.style.cssText='display:block;width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border-radius:12px';box.append(node);return node};
const link=async path=>{
  const r=await fetch(SB.url+'/functions/v1/media',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'Content-Type':'application/json'},body:JSON.stringify({path})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not play');return d.url;
};
async function upload(file){
  if(!/^audio\//.test(file.type)||file.size>25*1024*1024)throw new Error('Choose an audio file under 25 MB');
  const r=await fetch(SB.url+'/functions/v1/media',{method:'POST',headers:{apikey:SB.anonKey,Authorization:'Bearer '+apiTok(),'x-feature':'post','Content-Type':file.type},body:file});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Upload failed');return d.path;
}
const duration=file=>new Promise((ok,no)=>{const a=new Audio(),u=URL.createObjectURL(file);a.onloadedmetadata=()=>{URL.revokeObjectURL(u);ok(Math.round(a.duration*1000))};a.onerror=()=>no(new Error('Could not read this audio'));a.src=u});
async function open(){
  const over=el('div'),card=el('div','glass card');
  over.style.cssText='position:fixed;inset:0;z-index:9980;background:#000c;display:flex;align-items:center;justify-content:center;padding:14px';
  card.style.cssText='width:100%;max-width:460px;max-height:92vh;overflow:auto;background:#10131b;color:#fff';
  over.append(card);document.body.append(over);card.textContent='Loading...';
  const draw=async()=>{
    const d=await rpc('studio_overview'),chart=await rpc('music_leaderboard',{p_days:14});
    card.textContent='';card.append(el('h3','','Verification and Xtrend Studio'));
    d.mine.forEach(m=>card.append(el('p','',KINDS[m.kind]+': '+m.status+(m.note?' \u00b7 '+m.note:''))));
    const kind=field(card,el('select'));Object.entries(KINDS).forEach(([v,t])=>kind.add(new Option(t,v)));
    const details=field(card,el('textarea'));details.rows=4;details.maxLength=3000;details.placeholder='Who you are, links to your work and proof that it is yours';
    const rights=el('input');rights.type='checkbox';const label=el('label');label.append(rights,' I own or am licensed to use my content');card.append(label,el('br'));
    button(card,'Send application',async()=>{await rpc('application_send',{p_kind:kind.value,p_details:details.value,p_rights:rights.checked});toast('Application sent');await draw()});
    if(d.approved&&d.artist){
      card.append(el('hr'),el('b','','Your studio: '+d.artist.name+(d.artist.verified?' (verified)':'')));
      const title=field(card,el('input'));title.placeholder='Song title';
      const file=field(card,el('input'));file.type='file';file.accept='audio/*';
      button(card,'Upload song',async()=>{
        const f=file.files[0];if(!f||!title.value.trim())throw new Error('Add a title and an audio file');
        const ms=await duration(f),path=await upload(f);
        await XDB.rest('music_tracks','POST',{artist_id:d.artist.id,title:title.value.trim(),duration_ms:ms,audio_path:path,status:'published'},'return=minimal');
        toast('Song published');await draw();
      });
      d.tracks.forEach(t=>{
        const row=el('div');row.append(el('p','',t.title+' \u00b7 '+t.streams+' streams'));
        if(String(t.path).startsWith('b2/'))button(row,'Play',async()=>{const a=el('audio');a.controls=true;a.autoplay=true;a.src=await link(t.path);a.style.width='100%';row.append(a)});
        card.append(row);
      });
    }
    card.append(el('hr'),el('b','','Top artists, last 14 days'));
    if(!chart.length)card.append(el('p','','No streams counted yet.'));
    chart.forEach((c,i)=>card.append(el('p','',(i+1)+'. '+c.artist+' \u00b7 '+c.streams+' streams, '+c.listeners+' listeners')));
    if(d.super){
      card.append(el('hr'),el('b','','Applications to review'));
      if(!d.pending.length)card.append(el('p','','None waiting.'));
      d.pending.forEach(a=>{
        const box=el('div','glass card');box.append(el('b','','@'+a.name+' \u00b7 '+KINDS[a.kind]),el('p','',a.details),el('small','','Current engagement: '+a.score),el('br'));
        const review=ok=>async()=>{const note=prompt(ok?'Note (optional)':'Why are you rejecting it?','');if(note===null)return;await rpc('application_review',{p_id:a.id,p_approve:ok,p_note:note});await draw()};
        button(box,'Approve',review(true));button(box,'Reject',review(false));card.append(box);
      });
    }
    button(card,'Close',()=>over.remove());
  };
  await draw().catch(e=>{card.textContent=e.message||'Could not load';button(card,'Close',()=>over.remove())});
}
const go=el('button','fol','Studio & verify');
go.style.cssText='position:fixed;left:12px;bottom:calc(240px + env(safe-area-inset-bottom));z-index:690;padding:10px 14px;display:none';
go.onclick=open;document.body.append(go);
setInterval(()=>{go.style.display=XDB.live()&&/^(Settings|MyProfile)$/.test(String(CUR))?'block':'none'},800);
})();
