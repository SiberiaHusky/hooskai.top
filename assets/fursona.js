window.HooskaiNav.register(({on,cleanup}) => {
  const frame=document.querySelector('[data-fursona]');
  const data=window.HOOSKAI_FURSONA;
  if(!frame||!data)return;
  const en=document.documentElement.lang==='en';
  const label=v=>typeof v==='string'?v:(v?.[en?'en':'zh']||v?.zh||v?.en||'');
  function resolve(src){
    if(typeof src!=='string'||!src.trim())return;
    const path=src.trim();
    try{
      if(path.startsWith('assets/portraits/')){
        const filename=path.slice('assets/portraits/'.length);
        if(/[\\/#?\u0000-\u001f]/.test(filename)||!(/\.(avif|webp|png|jpe?g|gif|svg)$/i.test(filename)))return;
        const base=new URL(frame.dataset.assets.replace(/\/?$/,'/'),window.HooskaiNav.current());
        return new URL('portraits/'+encodeURIComponent(filename),base).href;
      }
      const remote=new URL(path);
      if(remote.protocol==='https:'&&!remote.username&&!remote.password)return remote.href;
    }catch{}
  }
  const entry=v=>{
    const picture=typeof v==='string'?{src:v}:v;
    const url=resolve(picture?.src);
    return url?{...picture,url}:null;
  };
  const pictures=Array.isArray(data.images)?data.images.map(entry).filter(Boolean):[];
  if(!pictures.length){
    const legacy=entry(data);
    if(legacy)pictures.push(legacy);
  }
  if(!pictures.length)return;

  let current=0,img=frame.querySelector('.fursona-stage img'),pending;
  const template=img.cloneNode(false), waiting=frame.querySelector('.fursona-await');
  const caption=frame.querySelector('[data-fursona-caption]'),credit=frame.querySelector('[data-fursona-credit]');
  const status=frame.querySelector('[data-fursona-status]'),defaultCaption=caption.textContent;
  const controls=frame.querySelector('.fursona-controls'),count=frame.querySelector('[data-fursona-count]');
  const announcement=frame.querySelector('[data-fursona-announcement]');
  function show(index,announce=false){
    current=(index+pictures.length)%pictures.length;
    const {url,alt,caption:title,artist}=pictures[current];
    const description=label(title)||label(data.caption)||defaultCaption;
    caption.textContent=description;
    const attribution=label(artist)||label(data.artist);
    credit.hidden=!attribution;
    credit.textContent=attribution?(en?'Art: ':'插画：')+attribution:'';
    count.textContent=(current+1)+' / '+pictures.length;
    if(announce)announcement.textContent=en
      ? 'Image '+(current+1)+' of '+pictures.length+': '+description
      : '第 '+(current+1)+' 张，共 '+pictures.length+' 张：'+description;

    pending?.abort();
    pending=new AbortController();
    const next=template.cloneNode(false);
    next.alt=label(alt)||label(data.alt)||template.alt;
    waiting.hidden=false;
    status.textContent=status.dataset.loading;
    function reveal(){if(next.naturalWidth)waiting.hidden=true;}
    next.addEventListener('load',reveal,{once:true,signal:pending.signal});
    next.addEventListener('error',()=>{
      next.hidden=true;
      status.textContent=status.dataset.missing;
      if(announce)announcement.textContent=status.dataset.missing;
    },{once:true,signal:pending.signal});
    next.hidden=false;
    if(announce)next.loading='eager';
    img.replaceWith(next);
    img=next;
    next.src=url;
    if(next.complete&&next.naturalWidth)reveal();
  }
  cleanup(()=>pending?.abort());
  if(pictures.length>1){
    controls.hidden=false;
    on(frame.querySelector('[data-fursona-prev]'),'click',()=>show(current-1,true));
    on(frame.querySelector('[data-fursona-next]'),'click',()=>show(current+1,true));
    on(controls,'keydown',e=>{
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();
      show(current+(e.key==='ArrowRight'?1:-1),true);
    });
  }
  show(0);
});
