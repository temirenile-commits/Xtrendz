/* Xtrendz playlists on the existing music_playlists / music_playlist_tracks tables. Load after the main script. */
(()=>{
const enc=encodeURIComponent,att=s=>esc(s).replace(/'/g,'&#39;').replace(/"/g,'&quot;');
const rest=(p,m='GET',b)=>XDB.rest(p,m,b,m=='GET'?undefined:'return=representation');
const set=(id,h)=>{const e=$(id);if(e)e.innerHTML=h};
const fail=e=>toast(e.message||'Something went wrong');
const changed=r=>{if(!r||!r.length)throw new Error('Nothing was changed')};
const mine=()=>rest('music_playlists?select=id,name,is_public&owner_id=eq.'+enc(AUTH.uid())+'&order=created_at.desc');
async function list(){if(!XDB.live())return set('pls',emptyH('Sign in to use your library.'));
 try{const a=await mine();set('pls',a.length?a.map(p=>`<div class='glass row' onclick='openS("PlaylistDetails",0,"${p.id}")'><div class='m'><b>${esc(p.name)}</b><small>${p.is_public?'Public':'Private'}</small></div></div>`).join(''):emptyH('No playlists yet'))}catch(e){set('pls',emptyH('Could not load your playlists.'))}}
async function detail(id){if(!XDB.live())return set('pld',emptyH('Sign in to view playlists.'));
 try{const [p]=await rest('music_playlists?select=*&id=eq.'+enc(id));if(!p)return set('pld',emptyH('Playlist not found'));
  const own=p.owner_id===AUTH.uid(),rows=await rest('music_playlist_tracks?select=id,spotify_track_id,music_tracks(title)&playlist_id=eq.'+enc(id)+'&order=position');
  const items=await Promise.all(rows.map(async r=>{let n=r.music_tracks?.title||'Track unavailable',s='Xtrendz';
   if(r.spotify_track_id){s='Spotify';try{n=(await spot({action:'track',id:r.spotify_track_id})).track.name}catch(e){}}
   return `<div class='glass row'><div class='m'${r.spotify_track_id?` onclick='openS("TrackDetails",0,"${r.spotify_track_id}")'`:''}><b>${esc(n)}</b><small>${s}</small></div>${own?`<button class='fol' onclick='XPL.drop("${r.id}","${id}")'>Remove</button>`:''}</div>`}));
  set('pld',(own?`<div class='inp'><input id='pln' maxlength='120' value='${att(p.name)}'></div><button class='fol' onclick='XPL.rename("${id}")'>Rename</button> <button class='fol' onclick='XPL.vis("${id}",${!p.is_public})'>Make ${p.is_public?'private':'public'}</button> <button class='fol' onclick='XPL.del("${id}",this)'>Delete</button>`:`<h2>${esc(p.name)}</h2>`)+(items.join('')||emptyH('No songs yet'))+(rows.some(r=>r.spotify_track_id)?SPATTR:''))}catch(e){set('pld',emptyH('Could not load this playlist.'))}}
const patch=async(id,b)=>{try{changed(await rest('music_playlists?id=eq.'+enc(id),'PATCH',b));await detail(id)}catch(e){fail(e)}};
window.XPL={
 async create(){const n=($('plnew').value||'').trim();if(!XDB.live()||!n)return toast(n?'Sign in first':'Enter a name');
  try{await rest('music_playlists','POST',{owner_id:AUTH.uid(),name:n});$('plnew').value='';await list()}catch(e){fail(e)}},
 rename(id){const n=$('pln').value.trim();if(n)patch(id,{name:n})},
 vis:(id,v)=>patch(id,{is_public:v}),
 async del(id,b){if(b.textContent!='Tap again to delete'){b.textContent='Tap again to delete';return}
  try{changed(await rest('music_playlists?id=eq.'+enc(id),'DELETE'));toast('Playlist deleted');openS('MusicLibrary')}catch(e){fail(e)}},
 async drop(row,id){try{changed(await rest('music_playlist_tracks?id=eq.'+enc(row),'DELETE'));await detail(id)}catch(e){fail(e)}},
 async add(pl,t){try{const r=await rest('music_playlist_tracks?select=position,spotify_track_id&playlist_id=eq.'+enc(pl));
  if(r.some(x=>x.spotify_track_id===t))return toast('Already in this playlist');
  await rest('music_playlist_tracks','POST',{playlist_id:pl,spotify_track_id:t,position:r.reduce((m,x)=>Math.max(m,x.position+1),0)});toast('Added')}catch(e){fail(e)}}
};
S.MusicLibrary=()=>{setTimeout(list);return `<div class='inp'><input id='plnew' maxlength='120' placeholder='New playlist name'></div><button class='btn' style='width:100%;padding:12px;margin-bottom:12px' onclick='XPL.create()'>Create playlist</button><div id='pls'>${skelRows(3)}</div>`};
S.PlaylistDetails=id=>{setTimeout(()=>detail(id));return `<div id='pld'>${skelRows(4)}</div>`};
const td=S.TrackDetails;
S.TrackDetails=a=>{if(XDB.live()&&/^[A-Za-z0-9]{22}$/.test(a))setTimeout(async()=>{try{const p=await mine();set('pladd',p.length?p.map(x=>`<button class='fol' onclick='XPL.add("${x.id}","${a}")'>${esc(x.name)}</button>`).join(' '):`<button class='fol' onclick='openS("MusicLibrary")'>Create a playlist</button>`)}catch(e){set('pladd','Could not load playlists')}});
 return td(a)+`<div class='glass card'><b>Add to playlist</b><div id='pladd'></div></div>`};
/* Liked songs live in a private playlist, recent previews in music_listening_history (no new tables). */
const LIKED='Liked Songs';
XPL.like=async t=>{try{let p=(await mine()).find(x=>x.name===LIKED&&!x.is_public);
 if(!p)[p]=await rest('music_playlists','POST',{owner_id:AUTH.uid(),name:LIKED});await XPL.add(p.id,t)}catch(e){fail(e)}};
async function recent(){if(!XDB.live())return;
 try{const r=await rest('music_listening_history?select=spotify_track_id&spotify_track_id=not.is.null&user_id=eq.'+enc(AUTH.uid())+'&order=listened_at.desc&limit=30');
  const ids=[...new Set(r.map(x=>x.spotify_track_id))].slice(0,10);
  const t=await Promise.all(ids.map(id=>spot({action:'track',id}).then(d=>d.track).catch(()=>null)));
  set('plr',t.filter(Boolean).map(trkRow).join('')+(t.some(Boolean)?SPATTR:'')||emptyH('No previews played yet'))}catch(e){set('plr',emptyH('Could not load recent previews.'))}}
const lib=S.MusicLibrary;
S.MusicLibrary=()=>{setTimeout(recent);return lib()+`<div class='sec'>Recently previewed</div><div id='plr'>${skelRows(2)}</div>`};
const prev=spPrev;
window.spPrev=(b,u)=>{const t=MT&&MT.id,start=!SPA||SPA._u!==u;prev(b,u);
 if(start&&t&&XDB.live())rest('music_listening_history','POST',{user_id:AUTH.uid(),spotify_track_id:t}).catch(()=>{})};
const td2=S.TrackDetails;
S.TrackDetails=a=>td2(a)+(/^[A-Za-z0-9]{22}$/.test(a)?`<button class='btn' style='width:100%;padding:12px;margin-top:10px' onclick='XPL.like("${a}")'>Like song</button>`:'');
const m=SEC.find(s=>s.id=='music');m.t.push(['MusicLibrary','Library']);OWN.music=((OWN.music||'')+' PlaylistDetails').trim();
})();

/* load stickers and the immersive chat layout */
['stickers.js','dm.js'].forEach(src=>document.head.appendChild(Object.assign(document.createElement('script'),{src})));
