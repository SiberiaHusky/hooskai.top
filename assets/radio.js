(() => {
  'use strict';
  const ui=document.querySelector('[data-radio]');
  if(!ui)return;
  const e=s=>ui.querySelector(s);
  const setIcon=(el,name)=>el.querySelector('use')?.setAttribute('href','#ri-'+name);
  const panel=e('.radio-panel'), toggle=e('.radio-open'), close=e('.radio-close');
  const audio=e('audio'), back=e('.radio-prev'), next=e('.radio-next');
  const seek=e('.radio-seek'), volume=e('.radio-volume'), queue=e('.radio-list'), status=e('.radio-status');
  const buttons=[...ui.querySelectorAll('.radio-play')];
  const repeatButtons=[...ui.querySelectorAll('.radio-repeat')];
  const t=(a,b)=>document.documentElement.lang==='en'?b:a;
  const label=v=>typeof v==='string'?v:String(v?.[t('zh','en')]||v?.zh||v?.en||'');
  const assetBase=new URL(ui.dataset.assets.replace(/\/?$/,'/'),location.href);
  const localURLs=[];
  let localId=0;
  function resolveSource(value){
    if(typeof value!=='string')return '';
    if(value.startsWith('assets/music/')){
      const name=value.slice('assets/music/'.length);
      if(!name||/[\\/#?\u0000-\u001f]/.test(name)||!(/\.(mp3|ogg|opus|m4a|aac|wav|flac|webm)$/i.test(name)))return '';
      return new URL('music/'+encodeURIComponent(name),assetBase).href;
    }
    try {const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';}catch{return '';}
  }
  const seen=new Set();
  const original=Array.isArray(window.HOOSKAI_MUSIC)?window.HOOSKAI_MUSIC:[];
  const playlist=original.reduce((list,row)=>{
    const id=typeof row?.id==='string'?row.id:'',title=label(row?.title),src=resolveSource(row?.src);
    if(!id||!title||!src||seen.has(id))return list;
    seen.add(id);
    list.push({id,title,artist:label(row.artist),src,temporary:false});return list;
  },[]);
  const sessionKey='hooskai-radio-session-v1',volumeKey='hooskai-radio-volume-v1',repeatKey='hooskai-radio-repeat-one-v1';
  function saved(){
    try{return JSON.parse(sessionStorage.getItem(sessionKey))||{};}catch{return {};}
  }
  let data=saved(),track=playlist.find(x=>x.id===data.id)||playlist[0]||null;
  let pending=track?.id===data.id?Math.max(0,Number(data.at)||0):0;
  let wanted=track?.id===data.id&&data.wanted===true, serial=0,lastSave=0,needsClick=false, error=false;
  let repeatOne=false,providerAudio=null;
  try{
    const value=localStorage.getItem(volumeKey);
    if(value!==null&&Number.isFinite(+value))audio.volume=Math.max(0,Math.min(1,+value));
    else audio.volume=.55;
  }catch{}
  try{repeatOne=localStorage.getItem(repeatKey)==='1';}catch{}
  volume.value=audio.volume;
  function reflectRepeat(){
    // Native looping prevents `ended`, leaving both queues' normal advance rules unchanged.
    audio.loop=repeatOne;
    if(providerAudio)providerAudio.loop=repeatOne;
    const label=t('单曲循环','Repeat one');
    for(const button of repeatButtons){
      button.setAttribute('aria-pressed',String(repeatOne));
      button.setAttribute('aria-label',label);
      button.title=label;
    }
  }
  for(const button of repeatButtons)button.addEventListener('click',()=>{
    repeatOne=!repeatOne;
    reflectRepeat();
    try{localStorage.setItem(repeatKey,repeatOne?'1':'0');}catch{}
  });
  const clock=seconds=>{
    if(!Number.isFinite(seconds))return '−:−−';
    const s=Math.max(0,Math.floor(seconds));
    return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  };
  function paintRail(input){
    const lo=Number(input.min)||0, hi=Number(input.max)||1;
    const ratio=hi>lo?Math.min(1,Math.max(0,(Number(input.value)-lo)/(hi-lo))):0;
    const fill=(ratio*100).toFixed(1)+'%';
    if(input.style.getPropertyValue('--range-fill')!==fill)input.style.setProperty('--range-fill',fill);
  }
  function store(){
    try{
      if(!track||track.temporary){
        sessionStorage.removeItem(sessionKey);return;
      }
      sessionStorage.setItem(sessionKey,JSON.stringify({id:track.id,at:audio.getAttribute('src')&&audio.readyState?audio.currentTime:pending,wanted}));
    }catch{}
  }
  function open(value){
    panel.hidden=!value;toggle.setAttribute('aria-expanded',String(value));
    if(value){display();close.focus({preventScroll:true});}
    else toggle.focus({preventScroll:true});
  }
  function display(){
    const live=!audio.paused&&!audio.ended;
    if(!ui.classList.contains('radio-has-provider'))ui.classList.toggle('radio-playing',live);
    e('.radio-track').textContent=track?.title||t('还没有加入歌曲','No tracks yet');
    e('.radio-artist').textContent=track?.artist||'';
    for(const button of buttons){
      button.disabled=!track;
      setIcon(button,live?'pause-fill':'play-fill');
      button.setAttribute('aria-label',live?t('暂停播放','Pause'):t('播放','Play'));
      button.title=live?t('暂停播放','Pause'):t('播放','Play');
    }
    back.disabled=next.disabled=playlist.length<2;
    const dur=audio.duration;
    const ready=Number.isFinite(dur)&&dur>0&&!error;
    seek.disabled=!ready;
    seek.max=ready?String(dur):'1';
    seek.value=ready?String(audio.currentTime):'0';
    paintRail(seek);paintRail(volume);
    e('.radio-elapsed').textContent=clock(ready?audio.currentTime:pending);
    e('.radio-length').textContent=clock(dur);
    seek.setAttribute('aria-valuetext',ready?clock(+seek.value)+' / '+clock(dur):t('未加载','Not loaded'));
    status.textContent=error?t('音频暂时无法播放，可以换一首。','This audio could not play. Try another track.'):
      needsClick?t('点播放，从上次进度继续。','Press play to resume where you left off.'):'';
    for(const node of queue.querySelectorAll('button[data-track]')){
      if(node.dataset.track===track?.id)node.setAttribute('aria-current','true');else node.removeAttribute('aria-current');
    }
  }
  function drawQueue(){
    const frag=document.createDocumentFragment();
    for(const [i,row] of playlist.entries()){
      const li=document.createElement('li'),button=document.createElement('button');
      button.type='button';button.dataset.track=row.id;
      const number=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');
      const title=document.createElement('span');title.textContent=row.title;
      button.append(number,title);li.append(button);frag.append(li);
    }
    if(!playlist.length){
      const li=document.createElement('li');li.className='radio-empty';
      li.textContent=t('可用下方按钮试听本地文件。','Use the button below to try your own audio.');
      frag.append(li);
    }
    queue.replaceChildren(frag);
  }
  function load(){
    if(!track)return;
    if(audio.getAttribute('src')!==track.src)audio.setAttribute('src',track.src);
  }
  async function play(resume=false){
    if(!track)return;
    const attempt=++serial;
    const retry=error;
    error=false;needsClick=false;wanted=true;load();
    if(retry)audio.load();
    try{
      await audio.play();
      if(attempt!==serial)return;
      wanted=true;
    }catch(reason){
      if(attempt!==serial)return;
      wanted=false;
      needsClick=resume&&reason?.name==='NotAllowedError';
      error=!needsClick&&reason?.name!=='AbortError';
    }
    store();display();
  }
  function pause(){
    ++serial;wanted=false;needsClick=false;audio.pause();store();display();
  }
  function choose(row,activate){
    if(!row)return;
    if(row!==track){
      ++serial;wanted=false;audio.pause();audio.removeAttribute('src');audio.load();
      track=row;pending=0;error=false;needsClick=false;
    }
    if(activate)play();
    else{store();display();}
  }
  function adjacent(direction){
    if(playlist.length<2)return;
    const i=playlist.indexOf(track);
    choose(playlist[(i+direction+playlist.length)%playlist.length],true);
  }

  toggle.addEventListener('click',()=>open(panel.hidden));
  close.addEventListener('click',()=>open(false));
  ui.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){event.stopPropagation();open(false);}});
  buttons.forEach(button=>button.addEventListener('click',()=>audio.paused?play():pause()));
  back.addEventListener('click',()=>adjacent(-1));
  next.addEventListener('click',()=>adjacent(1));
  queue.addEventListener('click',event=>{
    const id=event.target.closest('button[data-track]')?.dataset.track;
    if(id)choose(playlist.find(row=>row.id===id),true);
  });
  volume.addEventListener('input',()=>{
    audio.volume=+volume.value;paintRail(volume);
    try{localStorage.setItem(volumeKey,volume.value);}catch{}
  });
  seek.addEventListener('input',()=>{
    if(!seek.disabled){audio.currentTime=+seek.value;display();store();}
  });
  audio.addEventListener('loadedmetadata',()=>{
    if(pending>0&&Number.isFinite(audio.duration)){
      try{audio.currentTime=Math.min(pending,Math.max(0,audio.duration-.1));}catch{}
    }
    pending=0;display();store();
  });
  for(const event of ['play','pause','durationchange','seeking'])audio.addEventListener(event,display);
  audio.addEventListener('timeupdate',()=>{if(!panel.hidden&&!ui.classList.contains('radio-has-provider'))display();});
  audio.addEventListener('timeupdate',()=>{
    const now=performance.now();
    if(now-lastSave>=900){lastSave=now;store();}
  });
  audio.addEventListener('error',()=>{
    if(!audio.getAttribute('src'))return;
    error=true;wanted=false;store();display();
  });
  audio.addEventListener('ended',()=>{
    const nextRow=playlist[playlist.indexOf(track)+1];
    if(wanted&&nextRow){choose(nextRow,true);return;}
    wanted=false;store();display();
  });
  window.addEventListener('pagehide',()=>{store();audio.pause();});
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    data=saved();
    const old=playlist.find(row=>row.id===data.id);
    if(old){
      choose(old,false);pending=Math.max(0,Number(data.at)||0);wanted=data.wanted===true;
      if(audio.readyState>0&&Number.isFinite(audio.duration)){
        audio.currentTime=Math.min(pending,Math.max(0,audio.duration-.1));pending=0;
      }
      if(wanted&&!ui.classList.contains('radio-has-provider'))play(true);else{audio.pause();display();}
    }
  });

  const picker=e('.radio-file');
  e('.radio-local').addEventListener('click',()=>picker.click());
  picker.addEventListener('change',()=>{
    const picked=[...picker.files].filter(file=>file.type.startsWith('audio/')||/\.(mp3|m4a|aac|ogg|opus|wav|flac|webm)$/i.test(file.name));
    let first=null;
    for(const file of picked.slice(0,50)){
      const src=URL.createObjectURL(file);localURLs.push(src);
      const row={id:'temporary-'+(++localId),title:file.name.replace(/\.[^.]+$/,''),artist:t('仅本页试听 · 未上传','Local preview · not uploaded'),src,temporary:true};
      playlist.push(row);first ||= row;
    }
    picker.value='';
    if(first){drawQueue();choose(first,false);}
  });
  window.addEventListener('pagehide',event=>{
    if(!event.persisted)for(const url of localURLs)URL.revokeObjectURL(url);
  });
  const config=window.HOOSKAI_NETEASE;
  const providerId=typeof config?.id==='string' && /^[0-9]{1,20}$/.test(config.id)?config.id:'';
  if(providerId){
    const providers=e('.radio-sources'),provider=e('.radio-provider'),local=e('.radio-local-panel');
    const netButton=e('.radio-source-provider'),localButton=e('.radio-source-local');
    const nativeQuick=e('.radio-quick'),netQuick=e('.radio-provider-quick');
    const playerSlot=e('.radio-provider-player'),link=e('.radio-provider-link'),loadButton=e('.radio-provider-load');
    const note=e('.radio-provider-status'),title=()=>label(config.title)||t('网易云歌单','NetEase playlist');
    const netTitle=()=>t('打开网易云播放器','Open NetEase player');
    const playTitle=()=>t('播放网易云歌单','Play NetEase playlist');
    const pauseTitle=()=>t('暂停网易云播放','Pause NetEase playback');
    let source='provider',element=null,player=null,library=null,generation=0,timeout=0,loading=false;
    let songs=[],selected=0,lastIndex=-1,shown=0,lastTick=-1;
    const more=e('.radio-provider-more');
    const BATCH=52;
    const art=e('.radio-provider-art img'),nowTitle=e('.radio-provider-track'),nowArtist=e('.radio-provider-artist');
    const dockSong=e('.radio-dock-current'),providerSeek=e('.radio-provider-seek'),providerCurrent=e('.radio-provider-current'),providerDuration=e('.radio-provider-duration');
    const providerPlay=e('.radio-provider-play'),providerPrev=e('.radio-provider-prev'),providerNext=e('.radio-provider-next'),providerMute=e('.radio-provider-mute');
    const queueToggle=e('.radio-provider-list-toggle'),providerQueue=e('.radio-provider-queue'),providerVolume=e('.radio-provider-volume input');
    const providerTracks=e('.radio-provider-tracks'),search=e('.radio-provider-search input'),empty=e('.radio-provider-empty');
    queueToggle.disabled=true;
    const base=new URL('vendor/',assetBase).href;
    e('.radio-provider-title').textContent=title();
    link.href='https://music.163.com/playlist?id='+providerId;

    function reflectDock(){
      const active=source==='provider'&&player&&!player.audio.paused;
      const text=active?pauseTitle():player?playTitle():netTitle();
      setIcon(netQuick,active?'pause-fill':player?'play-fill':'music-2-line');
      netQuick.title=text;
      netQuick.setAttribute('aria-label',text);
      nativeQuick.hidden=source==='provider';netQuick.hidden=source!=='provider';
      if(source==='provider')ui.classList.toggle('radio-playing',!!active);
      else ui.classList.toggle('radio-playing',!audio.paused&&!audio.ended);
      const current=source==='provider'?songs[selected]?.name||'':track?.title||'';
      dockSong.hidden=!current;
      dockSong.textContent=current;
      setIcon(providerPlay,active?'pause-fill':'play-fill');
      providerPlay.setAttribute('aria-label',active?pauseTitle():playTitle());
      providerPlay.title=active?pauseTitle():playTitle();
    }
    function reflectDuration(force=false){
      if(!player||panel.hidden||source!=='provider')return;
      const media=player.audio,d=media.duration,ok=Number.isFinite(d)&&d>0;
      const pos=ok?Math.min(media.currentTime,d):0;
      const tick=Math.floor(pos*4);
      if(force!==true&&tick===lastTick)return;
      lastTick=tick;
      providerSeek.disabled=!ok;providerSeek.max=ok?String(d):'1';
      if(document.activeElement!==providerSeek||force===true)providerSeek.value=String(pos);
      const when=clock(pos),duration=clock(d);
      if(providerCurrent.textContent!==when)providerCurrent.textContent=when;
      if(providerDuration.textContent!==duration)providerDuration.textContent=duration;
      providerSeek.setAttribute('aria-valuetext',ok?when+' / '+duration:t('未加载','Not loaded'));
      paintRail(providerSeek);
    }
    function syncMute(){
      if(!player)return;
      const muted=player.audio.muted||player.audio.volume===0;
      setIcon(providerMute,muted?'volume-mute-line':'volume-up-line');
      providerMute.setAttribute('aria-pressed',String(muted));
      providerVolume.value=String(player.audio.muted?0:player.audio.volume);
      paintRail(providerVolume);
      const text=muted?t('取消静音','Unmute'):t('静音','Mute');
      providerMute.setAttribute('aria-label',text);providerMute.title=text;
    }
    function syncTrack(){
      if(!player)return;
      const index=selected;
      if(index===lastIndex)return;
      const song=songs[index];if(!song)return;
      const old=providerTracks.querySelector('[aria-current]');
      old?.removeAttribute('aria-current');
      providerTracks.querySelector('[data-song-index="'+index+'"]')?.setAttribute('aria-current','true');
      lastIndex=index;nowTitle.textContent=song.name||t('未知曲目','Unknown track');
      nowArtist.textContent=song.artist||'';
      art.hidden=true;
      if(song.cover)art.src=song.cover;else art.removeAttribute('src');
      reflectDuration(true);reflectDock();
    }
    art.addEventListener('load',()=>{art.hidden=false;});
    art.addEventListener('error',()=>{art.hidden=true;});
    function renderSongs(reset=false){
      if(providerQueue.hidden)return;
      const term=search.value.trim().toLocaleLowerCase();
      const winners=[];
      songs.forEach((song,i)=>{
        if(!term||(song.name+' '+song.artist).toLocaleLowerCase().includes(term))winners.push(i);
      });
      if(reset){
        shown=0;providerTracks.replaceChildren();providerTracks.scrollTop=0;
      }
      const frag=document.createDocumentFragment();
      for(const i of winners.slice(shown,shown+BATCH)){
        const row=songs[i];
        const li=document.createElement('li'),btn=document.createElement('button');
        btn.type='button';btn.dataset.songIndex=String(i);
        if(i===selected)btn.setAttribute('aria-current','true');
        const n=document.createElement('span'),titleNode=document.createElement('span'),artist=document.createElement('small');
        n.className='radio-song-index';titleNode.className='radio-song-title';artist.className='radio-song-artist';
        n.textContent=String(i+1).padStart(2,'0');titleNode.textContent=row.name||t('未知曲目','Unknown track');artist.textContent=row.artist||'';
        btn.append(n,titleNode,artist);li.append(btn);frag.append(li);
      }
      shown=Math.min(winners.length,shown+BATCH);
      providerTracks.append(frag);
      more.hidden=shown>=winners.length;
      empty.hidden=winners.length!==0;
    }
    function selectSong(index,playNow){
      if(!player||!songs.length||!Number.isInteger(index))return;
      const i=(index+songs.length)%songs.length;
      if(i!==selected){
        selected=i;
        // Only APlayer's current track is needed; it keeps its existing audio
        // element. The full remote playlist is managed by our windowed queue.
        player.list.clear();
        player.list.add([songs[i]]);
        syncTrack();
      }
      if(playNow)player.play();
    }
    search.addEventListener('input',()=>renderSongs(true));
    more.addEventListener('click',()=>renderSongs());
    queueToggle.addEventListener('click',()=>{
      const shown=providerQueue.hidden;
      providerQueue.hidden=!shown;queueToggle.setAttribute('aria-expanded',String(shown));
      const text=shown?t('收起歌单','Hide playlist'):t('显示歌单','Show playlist');
      queueToggle.setAttribute('aria-label',text);queueToggle.title=text;
      if(shown)renderSongs(true);else providerTracks.replaceChildren();
    });
    providerTracks.addEventListener('click',ev=>{
      const button=ev.target.closest('button[data-song-index]');
      if(button)selectSong(Number(button.dataset.songIndex),true);
    });
    providerPlay.addEventListener('click',()=>{
      if(player)player.audio.paused?player.play():player.pause();
    });
    for(const [btn,step] of [[providerPrev,-1],[providerNext,1]]){
      btn.addEventListener('click',()=>{
        if(player)selectSong(selected+step,!player.audio.paused);
      });
    }
    providerMute.addEventListener('click',()=>{
      if(!player)return;
      if(player.audio.volume===0)player.volume(.55);
      else player.audio.muted=!player.audio.muted;
      syncMute();
    });
    providerVolume.addEventListener('input',()=>{
      if(!player)return;
      const value=Number(providerVolume.value);
      player.audio.muted=false;player.volume(value,true);syncMute();
    });
    providerSeek.addEventListener('input',()=>{
      if(player&&!providerSeek.disabled)player.seek(Number(providerSeek.value));
    });
    function script(src){
      return new Promise((resolve,reject)=>{
        const tag=document.createElement('script');tag.src=src;
        tag.onload=resolve;tag.onerror=()=>{tag.remove();reject(Error('script'));};
        document.head.append(tag);
      });
    }
    function loadLibraries(){
      if(!library){
        const css=document.createElement('link');
        css.rel='stylesheet';css.href=base+'aplayer-1.10.1/APlayer.min.css';
        document.head.append(css);
        library=Promise.resolve()
          .then(()=>window.APlayer||script(base+'aplayer-1.10.1/APlayer.min.js'))
          .then(()=>customElements.get('meting-js')||script(base+'meting-2.0.1/Meting.min.js'))
          .catch(err=>{library=null;css.remove();throw err;});
      }
      return library;
    }
    function clearLoad(){
      clearTimeout(timeout);timeout=0;loading=false;
    }
    function fail(key){
      if(key!==generation)return;
      clearLoad();
      note.textContent=t('歌单暂时无法加载。可以重试，或在网易云打开。','The playlist could not load. Retry or open it in NetEase.');
      loadButton.hidden=false;
    }
    function safeMedia(value){
      try {
        if(typeof value!=='string')return '';
        const u=new URL(value);
        if(u.protocol!=='https:'||u.username||u.password)return '';
        return u.href.replace(/["'<>`]/g,c=>encodeURIComponent(c).replace(/'/g,'%27'));
      }catch{return '';}
    }
    function plain(value){
      return typeof value==='string'?value.trim().slice(0,350).replace(/[<>"']/g,c=>({'<':'‹','>':'›','"':'”',"'":'’'})[c]):'';
    }
    async function mount(){
      if(player||loading||source!=='provider')return;
      const key=++generation;
      loading=true;loadButton.hidden=true;
      note.textContent=t('正在载入歌单…','Loading playlist…');
      timeout=setTimeout(()=>fail(key),19000);
      try{
        await loadLibraries();
        if(key!==generation||!loading)return;
        const el=document.createElement('meting-js');
        Object.entries({server:'netease',type:'playlist',id:providerId,autoplay:'false',preload:'none',
          fixed:'false',loop:'none',theme:'#a33222','list-max-height':'164px','storage-name':'hooskai-meting','lrc-type':'0'})
          .forEach(([name,value])=>el.setAttribute(name,value));
        const upstream=el._loadPlayer;
        if(typeof upstream!=='function')throw Error('MetingJS unavailable');
        // Keep the documented Meting API and APlayer renderer; validate its
        // response at the boundary and expose ready/error states in our dock.
        el._loadPlayer=function(rows){
          if(key!==generation||!el.isConnected||!loading)return;
          const tracks=Array.isArray(rows)?rows.map(row=>({
            name:plain(row?.name||row?.title),artist:plain(row?.artist||row?.author),
            url:safeMedia(row?.url),cover:safeMedia(row?.cover||row?.pic)
          })).filter(row=>row.url):[];
          if(!tracks.length){fail(key);return;}
          try{
            upstream.call(el,[tracks[0]]);
            player=el.aplayer;
            if(!player||!player.audio)throw Error('APlayer unavailable');
            providerAudio=player.audio;
            reflectRepeat();
            songs=tracks;selected=0;lastIndex=-1;
          }catch{player=null;providerAudio=null;fail(key);return;}
          clearLoad();note.textContent='';loadButton.hidden=true;
          providerPlay.disabled=providerMute.disabled=providerVolume.disabled=queueToggle.disabled=false;
          providerPrev.disabled=providerNext.disabled=songs.length<2;
          if(!providerQueue.hidden)renderSongs(true);
          player.audio.addEventListener('timeupdate',()=>reflectDuration());
          for(const ev of ['durationchange','loadedmetadata','emptied','seeking'])player.audio.addEventListener(ev,()=>reflectDuration(true));
          player.audio.addEventListener('volumechange',syncMute);
          player.on('ended',()=>{if(songs.length>1)selectSong(selected+1,true);});
          syncTrack();reflectDuration(true);syncMute();
          player.on('play',()=>{
            if(source!=='provider'){player.pause();return;}
            if(!audio.paused)pause();note.textContent='';reflectDock();
          });
          player.on('pause',reflectDock);
          player.on('error',()=>{
            note.textContent=t('这首暂时无法播放，请试试其他曲目或打开网易云。','This track could not play. Try another or open NetEase.');
            reflectDock();
          });
          reflectDock();
        };
        if(element){
          // MetingJS 2.0.1 expects an APlayer in disconnectedCallback.
          // A failed request has none, so opt out of that callback before remove.
          element.lock=true;element.remove();
        }
        element=el;
        playerSlot.append(el);
      }catch{fail(key);}
    }
    function chooseSource(value,shouldLoad){
      source=value;
      const isNet=source==='provider';
      provider.hidden=!isNet;local.hidden=isNet;
      netButton.setAttribute('aria-pressed',String(isNet));
      localButton.setAttribute('aria-pressed',String(!isNet));
      ui.classList.toggle('radio-has-provider',isNet);
      if(isNet){
        if(wanted||!audio.paused)pause();
        if(shouldLoad){mount();reflectDuration(true);}
      }else player?.pause();
      reflectDock();
    }
    providers.hidden=false;
    chooseSource('provider',false);
    toggle.addEventListener('click',()=>{if(!panel.hidden&&source==='provider'){mount();reflectDuration(true);}});
    netButton.addEventListener('click',()=>chooseSource('provider',true));
    localButton.addEventListener('click',()=>chooseSource('local',false));
    loadButton.addEventListener('click',()=>{
      if(!loading&&!player){++generation;mount();}
    });
    netQuick.addEventListener('click',()=>{
      if(player){if(player.audio.paused)player.play();else player.pause();return;}
      open(true);mount();
    });
    window.addEventListener('pagehide',()=>player?.pause());
    document.addEventListener('hooskai:radio-language',()=>{
      e('.radio-provider-title').textContent=title();
      if(!player)nowTitle.textContent=t('等待选择曲目','Choose a track');
      else{reflectDuration();syncMute();}
      reflectDock();
      const text=providerQueue.hidden?t('显示歌单','Show playlist'):t('收起歌单','Hide playlist');
      queueToggle.setAttribute('aria-label',text);queueToggle.title=text;
    });
  }
  // Only relabel the persistent player chrome after a language switch.
  // Never replace an audio element, Meting host, queue, slider, or its listeners.
  document.addEventListener('hooskai:route',event=>{
    const nextLang=document.documentElement.lang;
    if(ui.lang===nextLang)return;
    ui.lang=nextLang;
    const fresh=new DOMParser().parseFromString(event.detail.radio,'text/html').querySelector('[data-radio]');
    if(!fresh)return;
    ui.setAttribute('aria-label',fresh.getAttribute('aria-label'));
    const text=['.radio-kicker h2','.radio-source-provider','.radio-source-local',
      '.radio-provider-note p','.radio-provider-link','.radio-provider-volume span','.radio-provider-load',
      '.radio-provider-empty','.radio-provider-more','.radio-meta h3','.radio-vol-wrap span','.radio-queue h3','.radio-local',
      '.radio-dock-copy > span'];
    for(const selector of text){
      const old=e(selector),translated=fresh.querySelector(selector);
      if(!old||!translated)continue;
      const value=[...translated.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('');
      for(const node of [...old.childNodes])if(node.nodeType===3)node.remove();
      old.append(document.createTextNode(value));
    }
    for(const selector of ['.radio-close','.radio-sources','.radio-prev','.radio-next','.radio-seek','.radio-volume',
      '.radio-provider-seek','.radio-provider-prev','.radio-provider-next','.radio-provider-volume input','.radio-provider-search input']){
      const old=e(selector),translated=fresh.querySelector(selector);
      for(const attr of ['aria-label','placeholder'])if(translated?.hasAttribute(attr))old?.setAttribute(attr,translated.getAttribute(attr));
    }
    display();reflectRepeat();
    document.dispatchEvent(new Event('hooskai:radio-language'));
  });
  ui.lang=document.documentElement.lang;
  document.body.classList.add('radio-ready');
  ui.hidden=false;drawQueue();display();reflectRepeat();
  if(!providerId&&wanted)play(true);
})();
