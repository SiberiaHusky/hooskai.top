window.HooskaiNav.register(({on,observe,cleanup}) => {
  const root = document.documentElement;
  const en = root.lang === 'en';
  const url = window.HooskaiNav.current();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.hero');
  const motion = document.querySelector('.motion');
  const intro = document.querySelector('.replay');
  const demo = document.querySelector('.letter-demo');
  const replayDemo = document.querySelector('.demo-replay');
  const filters = document.querySelector('.filters');
  const buttons = filters ? [...filters.querySelectorAll('[data-filter]')] : [];
  const cards = filters ? [...document.querySelectorAll('.exhibit')] : [];
  let paused = url.searchParams.get('motion') === 'off';
  if (!url.searchParams.has('motion')) {
    try { paused = localStorage.getItem('hooskai-motion') === 'off'; } catch {}
  }
  let filter = 'all', stopDemo = () => {};
  let hot = null, pressed = null;
  const reactive = '.hero,.page-head,.exhibit,.detail .plate,.friend,.font-sheet,.observatory';
  const routes = [...document.querySelectorAll('a[data-route]')].map(a => [a,a.getAttribute('href')]);
  const disabled = () => paused || reduce.matches;
  function syncLinks() {
    for (const [a, original] of routes) {
      const next = new URL(original, window.HooskaiNav.current());
      const params = new URLSearchParams(next.search);
      if (paused) params.set('motion','off'); else params.delete('motion');
      if (a.hasAttribute('data-language') && filter !== 'all') params.set('filter',filter);
      const search = params.size ? '?' + params : '';
      const hash = a.hasAttribute('data-language') && /^#(hcs|crition|friends-directory|submit-links|comments)$/.test(window.HooskaiNav.current().hash) ? window.HooskaiNav.current().hash : next.hash;
      a.setAttribute('href', original.split(/[?#]/)[0] + search + hash);
    }
  }
  function setParams() {
    if (paused) url.searchParams.set('motion','off'); else url.searchParams.delete('motion');
    if (filters && filter !== 'all') url.searchParams.set('filter',filter); else url.searchParams.delete('filter');
    url.hash = window.HooskaiNav.current().hash;
    window.HooskaiNav.replaceURL(url);
  }
  function playIntro() {
    if (!hero || disabled()) return;
    hero.classList.remove('play');
    void hero.offsetWidth;
    hero.classList.add('play');
  }
  function syncMotion() {
    root.classList.toggle('motion-off',disabled());
    motion.hidden = reduce.matches;
    motion.setAttribute('aria-pressed',String(paused));
    const motionLabel=motion.querySelector('.motion-label');
    (motionLabel||motion).textContent=paused ? motion.dataset.off : motion.dataset.on;
    motion.querySelector('use')?.setAttribute('href',paused?'#ri-play-fill':'#ri-pause-fill');
    if (intro) intro.hidden = disabled();
    if (replayDemo) replayDemo.hidden = disabled();
    if (disabled()) { hero?.classList.remove('play'); stopDemo(); setInteraction(null,null); }
    syncLinks();
  }
  on(motion,'click',() => {
    paused = !paused;
    try { localStorage.setItem('hooskai-motion',paused ? 'off' : 'on'); } catch {}
    setParams(); syncMotion();
  });
  on(reduce,'change',syncMotion);
  on(intro,'click',() => {
    if(disabled()) return;
    hero.scrollIntoView({block:'start',behavior:'instant'});
    playIntro();
  });

  function showFilter(value, interactive = false) {
    filter = buttons.some(b => b.dataset.filter === value) ? value : 'all';
    let count = 0;
    for (const b of buttons) b.setAttribute('aria-pressed',String(b.dataset.filter === filter));
    for (const card of cards) {
      card.hidden = filter !== 'all' && card.dataset.category !== filter;
      if (!card.hidden) {
        count++;
        if (interactive && !disabled()) {
          card.classList.remove('arrived'); void card.offsetWidth; card.classList.add('arrived');
        }
      }
    }
    document.querySelector('#filter-status').textContent = en
      ? count + (count === 1 ? ' project shown' : ' projects shown')
      : '显示 ' + count + ' 件作品';
    if (interactive) setParams();
    syncLinks();
  }
  if (filters) {
    filters.hidden = false;
    showFilter(url.searchParams.get('filter'));
    on(filters,'click',e => {
      const button = e.target.closest('button[data-filter]');
      if (button) showFilter(button.dataset.filter, true);
    });
  }
  function stageOf(node) {
    const area = node instanceof Element ? node.closest(reactive) : null;
    return area?.matches('[data-ambient]') ? area : area?.querySelector('[data-ambient]') || null;
  }
  function tune(node,rate) {
    if (!node) return;
    for (const animation of node.getAnimations({subtree:true})) {
      if (animation.effect?.getTiming().iterations !== Infinity) continue;
      if (typeof animation.updatePlaybackRate === 'function') animation.updatePlaybackRate(rate);
      else animation.playbackRate = rate;
    }
  }
  function setInteraction(nextHot,nextPressed) {
    if(nextHot===hot&&nextPressed===pressed)return;
    const set = new Set([hot,pressed,nextHot,nextPressed]);
    hot = nextHot; pressed = nextPressed;
    for (const node of set) {
      if (!node) continue;
      node.classList.toggle('hot-motion',node===hot);
      node.classList.toggle('pressed-motion',node===pressed);
      tune(node,node===pressed?2.15:node===hot?1.48:1);
    }
  }
  on(document,'pointerover',e=>{
    if (disabled() || e.pointerType==='touch') return;
    const now=stageOf(e.target), before=stageOf(e.relatedTarget);
    if(now!==before) setInteraction(now,pressed);
  });
  on(document,'pointerout',e=>{
    if(disabled()||e.pointerType==='touch') return;
    const after=stageOf(e.relatedTarget);
    if(stageOf(e.target)!==after) setInteraction(after,pressed);
  });
  on(document,'pointerdown',e=>{
    if(!disabled() && e.button===0) setInteraction(e.pointerType==='touch'?null:hot,stageOf(e.target));
  });
  for(const kind of ['pointerup','pointercancel']) on(window,kind,()=>setInteraction(hot,null));
  on(document,'focusin',e=>{if(!disabled()) setInteraction(stageOf(e.target),null);});
  on(document,'focusout',e=>{if(!disabled() && e.relatedTarget instanceof Element) setInteraction(stageOf(e.relatedTarget),null);});
  on(document,'keydown',e=>{
    if((e.key===' '||e.key==='Enter') && !disabled() && e.target instanceof Element && e.target.matches('button,a')) setInteraction(hot,stageOf(e.target));
  });
  on(document,'keyup',e=>{if(e.key===' '||e.key==='Enter') setInteraction(hot,null);});
  on(window,'blur',()=>setInteraction(null,null));
  syncMotion(); playIntro();
  on(window,'hashchange',syncLinks);
  for (const input of document.querySelectorAll('[data-font-input]')) {
    const specimen = document.querySelector('[data-preview="' + input.dataset.fontInput + '"]');
    if (specimen) on(input,'input', () => { specimen.textContent = input.value || input.dataset.default; });
  }

  const spec = document.querySelector('#specimen-input');
  on(spec,'input',()=>{document.querySelector('#specimen').textContent = spec.value || 'AgЯ';});
  function tabState() { root.classList.toggle('tab-hidden',document.hidden); }
  on(document,'visibilitychange',tabState);
  tabState();
  const ambientNodes = document.querySelectorAll('[data-ambient]');
  if ('IntersectionObserver' in window) {
    const idleObserver = observe(IntersectionObserver,entries => {
      for (const {target,isIntersecting} of entries) target.classList.toggle('ambient-live',isIntersecting);
    });
    ambientNodes.forEach(node => idleObserver.observe(node));
    const ambient = observe(IntersectionObserver,entries => {
      for (const {target,isIntersecting} of entries) target.classList.toggle('in-view',isIntersecting);
    });
    document.querySelectorAll('.hero,.about-page').forEach(e=>ambient.observe(e));
    // Rearm only after a complete exit. Partial threshold changes do not
    // restart elements already playing, and content remains readable offscreen.
    const airfield = new WeakMap();
    const reveal = observe(IntersectionObserver,entries => {
      for (const {target,isIntersecting,intersectionRatio,time} of entries) {
        const state=airfield.get(target) || {entered:false,exitAt:-Infinity};
        if(!isIntersecting) {
          state.exitAt=time;
        } else if(intersectionRatio>=.105 && !target.hidden){
          if(!state.entered || time-state.exitAt>=105) {
            if(target.classList.contains('arrived') && !disabled()){
              target.classList.remove('arrived');
              void target.offsetWidth;
            }
            target.classList.add('arrived');
            state.entered=true;
          }
          state.exitAt=Infinity;
        }
        airfield.set(target,state);
      }
    },{threshold:[0,.105]});
    document.querySelectorAll('.reveal').forEach(e=>reveal.observe(e));
  } else { ambientNodes.forEach(node => node.classList.add('ambient-live')); }

  // A restored page (Back/Forward cache) keeps its scroll and controls.
  // Replay only the visible introductions, not the entire document or data.
  on(window,'pageshow',event=>{
    if(!event.persisted || disabled()) return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const inFrame=element=>{
        const r=element.getBoundingClientRect();
        return r.bottom>0 && r.top<innerHeight && r.height>0;
      };
      if(hero && inFrame(hero)) playIntro();
      const visible=[...document.querySelectorAll('.reveal.arrived,.page-head-copy')].filter(inFrame);
      for(const e of visible) for(const animation of e.getAnimations()) {
        if(['card-in','letter-cut','motion-card-fade'].includes(animation.animationName)) {
          animation.currentTime=0;animation.play();
        }
      }
    }));
  });

  cleanup(()=>{setInteraction(null,null);stopDemo();});
  if (!demo) return;
  const canvas = demo.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) { replayDemo.hidden = true; return; }
  const letters = [...demo.querySelectorAll('.demo-word span')];
  const font = demo.querySelector('.demo-word');
  const vectors = [[-142,42],[-114,-53],[-72,50],[-35,-63],[55,52],[110,-38],[134,55]];
  let frame, start = 0;
  stopDemo = () => {
    cancelAnimationFrame(frame); frame = 0;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    letters.forEach(el=>{el.style.transform=''; el.style.opacity='';});
  };
  function pose(age, delay) { return (1 - Math.min(1,Math.max(0,(age-delay)/735))) ** 3; }
  function paint(now) {
    const age = now-start;
    if (age > 1240 || disabled() || document.hidden) { stopDemo(); return; }
    const bounds = demo.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio||1,2);
    const w = Math.round(demo.clientWidth*ratio), ht=Math.round(demo.clientHeight*ratio);
    if (canvas.width!==w || canvas.height!==ht) {canvas.width=w;canvas.height=ht;}
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,ht);
    const st=getComputedStyle(font);
    ctx.font=[st.fontWeight,st.fontSize,st.fontFamily].join(' ');
    ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillStyle=st.color;
    const scale=Math.min(1,demo.clientWidth/560);
    letters.forEach((el,i)=>{
      const box=el.getBoundingClientRect();
      const mx=ctx.measureText(el.textContent);
      const lettersY=(mx.fontBoundingBoxAscent-mx.fontBoundingBoxDescent)/2 || 0;
      const previousX=Number(el.dataset.dx||0),previousY=Number(el.dataset.dy||0);
      const x=box.left-bounds.left+box.width/2-previousX;
      const y=box.top-bounds.top+box.height/2-previousY+lettersY;
      const delay=i*47;
      const p=pose(age,delay);
      const [dx,dy]=vectors[i].map(v=>v*scale);
      const a=Math.max(0,Math.min(1,(age-delay+50)/230));
      for (let j=20;j>0;j--){
        const q=pose(age-j*6,delay);
        if (Math.hypot(dx*(q-p),dy*(q-p))<1.5) continue;
        ctx.globalAlpha=(1-j/22)**2*.34*a;
        ctx.fillText(el.textContent,x+dx*q,y+dy*q);
      }
      el.dataset.dx=dx*p;el.dataset.dy=dy*p;
      el.style.transform='translate('+dx*p+'px,'+dy*p+'px)';
      el.style.opacity=String(.35+a*.65);
    });
    ctx.globalAlpha=1;
    frame=requestAnimationFrame(paint);
  }
  function demoPlay() {
    if (disabled()) return;
    stopDemo(); letters.forEach(el=>{el.dataset.dx='0';el.dataset.dy='0';});
    start=performance.now(); frame=requestAnimationFrame(paint);
  }
  on(replayDemo,'click',demoPlay);
  on(document,'visibilitychange',()=>{if(document.hidden) stopDemo();});
  if ('IntersectionObserver' in window) {
    let played=false,introTimer=0;
    const cancel=()=>{clearTimeout(introTimer);introTimer=0;};
    cleanup(cancel);
    observe(IntersectionObserver,([entry])=>{
      if (!entry.isIntersecting){cancel();stopDemo();}
      else if(!played&&!disabled()&&!introTimer){
        introTimer=setTimeout(()=>{introTimer=0;if(!demo.isConnected||disabled())return;played=true;demoPlay();},360);
      }
    },{threshold:.38}).observe(demo);
  }
});
