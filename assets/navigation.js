/* HOOSKAI clean-route preview */
(() => {
  'use strict';
  const root=document.documentElement;
  const file=location.protocol==='file:';
  const clean=root.dataset.siteClean==='true';
  const physical=new URL(location.href);
  const startKey=root.dataset.siteRoute;
  const home=new URL(root.dataset.siteRoot.replace(/\/?$/,'/'),physical);
  const manifestURL=new URL(root.dataset.siteManifest,physical);
  const modules=[],positions=new Map();
  const keys=new Set(['index.html','works.html','about.html','friends.html','fonts.html',
    ...['roe-elements-kit','hooskai-chamfered-square','texts-moving','furski','wordcraft'].map(k=>'projects/'+k+'.html')]);
  for(const key of [...keys])keys.add('en/'+key);
  const paths=new Map(),byPath=new Map();
  if(clean)for(const key of keys){
    const path=key.replace(/(^|\/)index\.html$/, '$1')
      .replace(/(^|\/)fonts\.html$/, '$1fonts/')
      .replace(/\.html$/, '/');
    paths.set(key,path);
    byPath.set(path,key);
    byPath.set(path+'index.html',key);
    if(path)byPath.set(path.slice(0,-1),key);
  }
  let scope,book,virtual=new URL(physical),routeKey=startKey,seat=0,currentSeat=0,serial=0;
  let scheduled=0,queued=null,lastCommit=-Infinity,quietTimer=0;
  const known=u=>{
    if(u.protocol!==home.protocol || u.host!==home.host || !u.pathname.startsWith(home.pathname))return '';
    let k=u.pathname.slice(home.pathname.length);
    if(k===''||k==='en/')k+='index.html';
    return keys.has(k)?k:(byPath.get(k)||'');
  };
  const parse=()=>{
    const u=new URL(location.href);
    if(file&&u.hash.startsWith('#view=')){
      const params=new URLSearchParams(u.hash.slice(1)), key=params.get('view');
      if(keys.has(key)){
        const dest=new URL(key,home);
        dest.search=params.get('q')||'';dest.hash=params.get('at')||'';
        return dest;
      }
    }
    return normalized(u);
  };
  function toRoute(u,path){
    const dest=new URL(path||'./',home);
    dest.search=u.search;dest.hash=u.hash;
    return dest;
  }
  function normalized(u){
    const k=clean&&known(u);
    return k?toRoute(u,k):u;
  }
  function displayURL(u,key=known(u)){
    if(!clean||!key)return u;
    return toRoute(u,paths.get(key)+(file?'index.html':''));
  }
  const bookmark=(u,k)=>{
    if(!file)return displayURL(u,k).href;
    if(k===startKey&&!u.search){
      const same=new URL(physical);same.search=u.search;same.hash=u.hash;return same.href;
    }
    const base=new URL(physical);base.search='';
    const h=new URLSearchParams({view:k});
    if(u.search)h.set('q',u.search);if(u.hash)h.set('at',u.hash);
    base.hash=h.toString();return base.href;
  };
  function rebase(shell,u){
    for(const name of ['href','src','data-home','data-assets','data-theme-path']){
      for(const el of shell.querySelectorAll('['+name+']')){
        const raw=el.getAttribute(name);
        if(!raw||raw.startsWith('#'))continue;
        try{
          const url=new URL(raw,u);
          el.setAttribute(name,(name==='href'||name==='data-home'?displayURL(url):url).href);
        }catch{}
      }
    }
  }
  function manifest(){
    if(window.HOOSKAI_PAGES)return Promise.resolve(window.HOOSKAI_PAGES);
    if(!book)book=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      const fail=()=>{tag.remove();book=null;reject(new Error('Page list unavailable'));};
      const timer=setTimeout(fail,11000);
      tag.src=manifestURL.href;
      tag.onload=()=>{clearTimeout(timer);window.HOOSKAI_PAGES?resolve(window.HOOSKAI_PAGES):fail();};
      tag.onerror=()=>{clearTimeout(timer);fail();};
      document.head.append(tag);
    });
    return book;
  }
  function mount(){
    scope=new AbortController();
    const signal=scope.signal;
    const on=(target,event,listener,options={})=>target?.addEventListener(event,listener,{...options,signal});
    const cleanup=fn=>signal.addEventListener('abort',fn,{once:true});
    const observe=(Ctor,...args)=>{const o=new Ctor(...args);cleanup(()=>o.disconnect());return o;};
    for(const init of modules){try{init({on,observe,cleanup});}catch(err){console.error('Page setup',err);}}
  }
  function setMeta(name,value){
    let m=document.head.querySelector('meta[name="'+name+'"]');
    if(!value){m?.remove();return;}
    if(!m){m=document.createElement('meta');m.name=name;document.head.append(m);}m.content=value;
  }
  function syncSEO(record){
    const seo=record.seo;
    if(!seo)return;
    const canon=document.head.querySelector('link[rel="canonical"]');
    if(canon)canon.href=seo.canonical;
    for(const alt of document.head.querySelectorAll('link[rel="alternate"][hreflang]')){
      if(seo.alternates[alt.hreflang])alt.href=seo.alternates[alt.hreflang];
    }
    setMeta('description',seo.description);
    for(const [name,value] of Object.entries({
      'og:site_name':seo.siteName,'og:title':record.title,'og:description':seo.description,
      'og:url':seo.canonical,'og:locale':seo.locale,'og:locale:alternate':seo.otherLocale,
      'og:image':seo.image,'og:image:alt':seo.imageAlt
    })){
      const meta=document.head.querySelector('meta[property="'+name+'"]');
      if(meta)meta.content=value;
    }
    const graph=document.head.querySelector('script[data-site-seo]');
    if(graph)graph.textContent=JSON.stringify(seo.graph);
  }
  function scroll(next,restore,moveFocus,backTop=false){
    const main=document.getElementById('main');
    let target=null;
    try{if(next.hash)target=document.getElementById(decodeURIComponent(next.hash.slice(1)));}catch{}
    if(moveFocus)(target?.matches('a,button,[tabindex]')?target:main)?.focus({preventScroll:true});
    if(restore)window.scrollTo({left:restore[0],top:restore[1],behavior:'instant'});
    else if(backTop&&next.hash==='#top'){
      const reduced=root.classList.contains('motion-off')||matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({top:0,left:0,behavior:reduced?'instant':'smooth'});
    }
    else if(target)target.scrollIntoView({block:'start',behavior:'instant'});
    else window.scrollTo({top:0,left:0,behavior:'instant'});
  }
  function remember(){
    positions.set(currentSeat,[window.scrollX,window.scrollY]);
    if(positions.size>120)positions.delete(positions.keys().next().value);
  }
  function suppressTrail(){
    root.classList.add('route-swapping');
    clearTimeout(quietTimer);
    quietTimer=setTimeout(()=>root.classList.remove('route-swapping'),190);
  }
  function request(next,options={}){
    ++serial;queued={next,options};
    // One committed page per short window; intermediate clicks never build DOM.
    if(scheduled)clearTimeout(scheduled);
    const delay=options.pop?0:Math.max(14,74-(performance.now()-lastCommit));
    scheduled=setTimeout(()=>{
      scheduled=0;
      const job=queued;queued=null;
      go(job.next,job.options);
    },delay);
  }
  async function go(next,{pop=false,focus=true,backTop=false}={}){
    const key=known(next);
    if(!key)return;
    next=normalized(next);
    const id=++serial;
    const changed=key!==routeKey||next.search!==virtual.search;
    if(!pop&&!changed&&next.hash===virtual.hash){if(next.hash)scroll(next,null,focus,backTop);return;}
    const navigatorStatus=document.getElementById('route-status');
    let record=null;
    if(changed){
      try {record=(await manifest())[key];if(!record)throw new Error('Unknown page');}
      catch{
        if(id===serial)navigatorStatus.textContent=root.lang==='en'?'Could not open that page. Playback has not been interrupted.':'这个页面暂时打不开，播放没有中断。';
        return;
      }
    }
    if(id!==serial)return;
    navigatorStatus.textContent='';
    lastCommit=performance.now();
    suppressTrail();
    if(!pop){
      remember();
      currentSeat=++seat;
      history.pushState({hooskai:currentSeat},'',bookmark(next,key));
    }else currentSeat=history.state?.hooskai??0;
    virtual=new URL(next);routeKey=key;
    if(record){
      scope?.abort();
      root.lang=record.lang;root.dataset.page=record.page;root.dataset.scene=record.scene;
      document.title=record.title;
      syncSEO(record);
      setMeta('giscus:backlink',record.page==='friends'?new URL(record.lang==='en'?'en/friends/':'friends/',home).href:'');
      const shell=document.getElementById('page-shell');
      const draft=document.createElement('template');
      draft.innerHTML=record.shell;rebase(draft.content,virtual);
      shell.replaceChildren(draft.content);
      mount();
      document.dispatchEvent(new CustomEvent('hooskai:route',{detail:{radio:window.HOOSKAI_RADIOS?.[record.lang]||''}}));
    }else window.dispatchEvent(new Event('hashchange'));
    scroll(next,pop?positions.get(currentSeat):null,focus,!pop&&!changed&&backTop);
  }
  window.HooskaiNav={
    register(fn){modules.push(fn);},
    current(){return new URL(virtual);},
    canNavigate(href){try{return Boolean(known(new URL(href,virtual)));}catch{return false;}},
    navigate(href){const next=new URL(href,virtual);if(known(next))request(next);},
    replaceURL(u){
      if(!known(u))return;
      virtual=normalized(new URL(u));
      history.replaceState({hooskai:currentSeat},'',bookmark(virtual,routeKey));
    }
  };
  document.addEventListener('DOMContentLoaded',()=>{
    // Keep global CSS at its initial address, even after navigating to a nested route.
    document.head.querySelectorAll(clean?'link[href]':'link[rel="stylesheet"]').forEach(link=>{link.href=link.href;});
    history.scrollRestoration='manual';
    currentSeat=Number(history.state?.hooskai)||0;seat=currentSeat;
    const restored=parse();
    const initialKey=known(restored);
    history.replaceState({hooskai:currentSeat},'',clean&&!file&&initialKey?bookmark(restored,initialKey):location.href);
    if(file&&known(restored)!==startKey)go(restored,{pop:true,focus:false});
    else{virtual=restored;rebase(document.getElementById('page-shell'),clean?physical:virtual);mount();if(restored.hash)scroll(restored,null,false);}
    document.addEventListener('click',e=>{
      if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      const a=e.target.closest?.('a[href]');
      if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
      let next;
      try{next=new URL(a.getAttribute('href'),virtual);}catch{return;}
      if(!known(next))return;
      e.preventDefault();request(next,{backTop:a.hasAttribute('data-back-top')});
    });
    window.addEventListener('popstate',()=>{remember();request(parse(),{pop:true});});
  },{once:true});
})();
