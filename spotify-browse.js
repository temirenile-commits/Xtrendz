/* Spotify browse inside the Music section: search by type, official embeds, and links back to Spotify. */
(()=>{
const menu=SEC.find(s=>s.id==='music');if(!menu)return;
menu.t.push(['SpotifyBrowse','Spotify']);
const TYPES=[['track','Songs'],['artist','Artists'],['album','Albums'],['playlist','Playlists']];
const LINK=/(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?|spotify:)(track|artist|album|playlist)[/:]([A-Za-z0-9]{22})/;
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};

function embed(box,type,id){
  box.textContent='';
  const f=el('iframe');f.src='https://open.spotify.com/embed/'+type+'/'+id;f.title='Spotify player';f.loading='lazy';
  f.allow='autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  f.style.cssText='width:100%;border:0;border-radius:12px;height:'+(type==='track'?'152px':'380px');
  const a=el('a','Open in Spotify','sc');a.href='https://open.spotify.com/'+type+'/'+id;a.target='_blank';a.rel='noopener';
  box.append(f,a);box.scrollIntoView({block:'nearest'});
}
function setup(){
  const root=$('xtsp');if(!root)return;
  const input=el('input');input.placeholder='Search Spotify, or paste a Spotify link';input.maxLength=200;input.setAttribute('aria-label',input.placeholder);
  const field=el('div',null,'inp');field.appendChild(input);
  const tabs=el('div'),player=el('div'),list=el('div'),more=el('button','Show more','btn');
  more.style.cssText='width:100%;padding:12px;display:none';
  root.append(field,tabs,player,list,more,el('small','Results and players are provided by Spotify.'));
  let type='track',offset=0,turn=0,timer;
  const say=t=>list.appendChild(el('div',t,'glass card'));
  async function search(add){
    const q=input.value.trim(),mine=++turn;
    more.style.display='none';
    if(!add){offset=0;list.textContent=''}
    const link=q.match(LINK);
    if(link)return embed(player,link[1],link[2]);
    if(q.length<2)return;
    const wait=say('Searching...');
    try{
      const d=await spot({action:'search',type,q,offset});
      if(mine!==turn)return;
      wait.remove();
      const items=d.items||(type==='track'?d.tracks:null);
      if(!items)return say('Searching '+type+'s is not switched on yet.');
      if(!items.length&&!offset)return say('No results');
      items.forEach(x=>{
        const row=el('div',null,'glass row');row.style.cssText='cursor:pointer;display:flex;gap:10px;align-items:center';
        if(x.image){const i=el('img');i.src=x.image;i.alt='';i.style.cssText='width:56px;height:56px;border-radius:4px';row.appendChild(i)}
        const t=el('div',null,'m');t.append(el('b',x.name),el('br'),el('small',(x.artists||[]).join(', ')||x.owner||(x.genres||[]).join(', ')||'Spotify'));
        row.appendChild(t);row.onclick=()=>embed(player,type,x.id);list.appendChild(row);
      });
      offset+=items.length;
      if(d.more)more.style.display='';
    }catch(e){if(mine===turn){wait.remove();say('Spotify search is unavailable right now. You can still paste a Spotify link.')}}
  }
  TYPES.forEach(([k,label])=>{const b=el('button',label,'fol');b.style.opacity=k===type?1:.55;
    b.onclick=()=>{type=k;[...tabs.children].forEach(c=>c.style.opacity=c===b?1:.55);search()};tabs.appendChild(b)});
  input.oninput=()=>{clearTimeout(timer);timer=setTimeout(search,450)};
  more.onclick=()=>search(true);
}
S.SpotifyBrowse=()=>{setTimeout(setup);return "<div id='xtsp'></div>"};
OWN.music=((OWN.music||'')+' SpotifyBrowse').trim();
})();
