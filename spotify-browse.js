/* Spotify browse inside the Music section: search, artist pages, album tracks, genres, official embeds and links. */
(()=>{
const menu=SEC.find(s=>s.id==='music');if(!menu)return;
menu.t.push(['SpotifyBrowse','Spotify']);
const TYPES=[['track','Songs'],['artist','Artists'],['album','Albums'],['playlist','Playlists']];
const GENRES=['afrobeats','hip-hop','r&b','gospel','pop','amapiano','reggae','jazz'];
const LINK=/(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?|spotify:)(track|artist|album|playlist)[/:]([A-Za-z0-9]{22})/;
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const outLink=(type,id,label)=>{const a=el('a',label,'sc');a.href='https://open.spotify.com/'+type+'/'+id;a.target='_blank';a.rel='noopener';return a};

function embed(box,type,id){
  box.textContent='';
  const f=el('iframe');f.src='https://open.spotify.com/embed/'+type+'/'+id;f.title='Spotify player';f.loading='lazy';
  f.allow='autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  f.style.cssText='width:100%;border:0;border-radius:12px;height:'+(type==='track'?'152px':'380px');
  box.append(f,outLink(type,id,'Open in Spotify'));box.scrollIntoView({block:'nearest'});
}
function setup(){
  const root=$('xtsp');if(!root)return;
  const input=el('input');input.placeholder='Search Spotify, or paste a Spotify link';input.maxLength=200;input.setAttribute('aria-label',input.placeholder);
  const field=el('div',null,'inp');field.appendChild(input);
  const tabs=el('div'),genres=el('div'),player=el('div'),head=el('div'),list=el('div'),more=el('button','Show more','btn');
  genres.style.cssText='display:flex;gap:6px;overflow-x:auto;padding:6px 0';
  more.style.cssText='width:100%;padding:12px;display:none';
  root.append(field,tabs,genres,player,head,list,more,el('small','Results and players are provided by Spotify.'));
  let type='track',offset=0,turn=0,timer,page=null;
  const say=t=>{const c=el('div',t,'glass card');list.appendChild(c);return c};
  const mark=()=>[...tabs.children].forEach((b,i)=>b.style.opacity=TYPES[i][0]===type?1:.55);
  const addRow=(kind,x)=>{
    const row=el('div',null,'glass row');row.style.cssText='cursor:pointer;display:flex;gap:10px;align-items:center';
    if(x.image){const i=el('img');i.src=x.image;i.alt='';i.style.cssText='width:56px;height:56px;border-radius:4px';row.appendChild(i)}
    const t=el('div',null,'m');t.style.cssText='flex:1;min-width:0';
    t.append(el('b',x.name),el('br'),el('small',(x.artists||[]).join(', ')||x.owner||(x.genres||[]).join(', ')||'Spotify'));
    row.appendChild(t);
    row.onclick=()=>{
      if(kind==='artist'||kind==='album'){page={kind,id:x.id,back:{type,q:input.value}};load()}
      else embed(player,kind,x.id);
    };
    list.appendChild(row);
  };
  /* one loader for search results, an artist's releases and an album's songs */
  async function load(add){
    const q=input.value.trim(),mine=++turn;
    more.style.display='none';
    if(!add){offset=0;list.textContent='';head.textContent=''}
    if(!page){
      const link=q.match(LINK);
      if(link)return embed(player,link[1],link[2]);
      if(q.length<2)return;
    }
    const wait=say('Loading...');
    try{
      const d=await spot(page?{action:page.kind,id:page.id,offset}:{action:'search',type,q,offset});
      if(mine!==turn)return;
      wait.remove();
      const items=d.items||[],kind=!page?type:page.kind==='artist'?'album':'track';
      if(page&&!add){
        const info=d[page.kind];
        const back=el('button','\u2039 Back','fol');back.onclick=()=>{type=page.back.type;input.value=page.back.q;page=null;player.textContent='';mark();load()};
        head.append(back,el('h3',info.name),el('small',(info.artists||info.genres||[]).join(', ')),el('br'),outLink(page.kind,page.id,page.kind==='artist'?'View artist on Spotify':'View album on Spotify'));
        if(page.kind==='album')embed(player,'album',page.id);else player.textContent='';
      }
      if(!items.length&&!offset)return say('No results');
      items.forEach(x=>addRow(kind,x));
      offset+=items.length;
      if(d.more)more.style.display='';
    }catch(e){if(mine===turn){wait.remove();say('Spotify is unavailable right now. You can still paste a Spotify link.')}}
  }
  const fresh=()=>{page=null;player.textContent='';mark();load()};
  TYPES.forEach(([k,label])=>{const b=el('button',label,'fol');b.onclick=()=>{type=k;fresh()};tabs.appendChild(b)});
  GENRES.forEach(g=>{const b=el('button',g,'fol');b.style.flex='0 0 auto';b.onclick=()=>{type='artist';input.value='genre:"'+g+'"';fresh()};genres.appendChild(b)});
  mark();
  input.oninput=()=>{clearTimeout(timer);timer=setTimeout(fresh,450)};
  more.onclick=()=>load(true);
}
S.SpotifyBrowse=()=>{setTimeout(setup);return "<div id='xtsp'></div>"};
OWN.music=((OWN.music||'')+' SpotifyBrowse').trim();
})();
