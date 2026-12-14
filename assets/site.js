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
  const bento = document.querySelector('details.personal-bento');
  const bentoSummary = bento?.querySelector('summary');
  const bentoGrid = bento?.querySelector('.personal-bento-grid');
  let bentoFX = null;
  function finishBentoFX(settle=true) {
    if (!bentoFX) return;
    const {canvas,frame,opening} = bentoFX;
    bentoFX=null;
    cancelAnimationFrame(frame);
    canvas.remove();
    delete bento.dataset.bentoFx;
    bentoGrid.style.removeProperty('--bento-solid');
    if(settle && !opening)bento.open=false;
  }
  function playBentoFX(opening) {
    if(opening)bento.open=true;
    const box=bentoGrid.getBoundingClientRect(), outer=bento.getBoundingClientRect();
    if(!box.width||!box.height){bento.open=opening;return;}
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    if(!ctx){bento.open=opening;return;}
    const summary=bentoSummary.getBoundingClientRect();
    const chrome=getComputedStyle(bentoSummary), icon=getComputedStyle(bentoSummary,'::after');
    const cssPx=value=>parseFloat(value)||0;
    const iconWidth=cssPx(icon.width)+(icon.boxSizing==='border-box'?0:cssPx(icon.borderLeftWidth)+cssPx(icon.borderRightWidth));
    const pad=12, canvasTop=summary.top-pad, canvasLeft=box.left-pad;
    const width=Math.ceil(box.width+2*pad), height=Math.ceil(box.bottom-canvasTop+pad);
    const ox=summary.right-cssPx(chrome.borderRightWidth)-cssPx(chrome.paddingRight)-iconWidth/2-canvasLeft;
    const oy=(summary.top+summary.bottom+cssPx(chrome.borderTopWidth)-cssPx(chrome.borderBottomWidth))/2-canvasTop;
    const px=Math.min(2,window.devicePixelRatio||1,1800/Math.max(width,height));
    canvas.width=Math.ceil(width*px);canvas.height=Math.ceil(height*px);
    canvas.className='bento-mosaic';canvas.setAttribute('aria-hidden','true');
    Object.assign(canvas.style,{left:canvasLeft-outer.left+'px',top:canvasTop-outer.top+'px',width:width+'px',height:height+'px'});
    ctx.setTransform(px,0,0,px,0,0);
    const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
    const step=Math.max(11,Math.sqrt(box.width*box.height/(innerWidth<650?440:690)));
    const groups=[...bentoGrid.querySelectorAll('.bento-card')].map((card,no)=>{
      const rect=card.getBoundingClientRect(), fill=getComputedStyle(card).backgroundColor;
      const left=rect.left-box.left+pad, top=rect.top-canvasTop;
      const cols=Math.max(1,Math.round(rect.width/step)), rows=Math.max(1,Math.round(rect.height/step));
      const dx=rect.width/cols, dy=rect.height/rows, specks=[];
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const x=left+(col+.5)*dx,y=top+(row+.5)*dy;
        // A stable curve per tile lets the closing flight follow the same route backwards.
        const seed=(row+1)*127.1+(col+1)*311.7+no*74.7;
        const rand=n=>{const v=Math.sin(seed+n*18.9)*43758.5453;return v-Math.floor(v);};
        const fan=(rand(1)-.52)*Math.min(160,width*.27);
        const cx=clamp(ox+(x-ox)*.34+fan,2,width-2);
        const cy=clamp(oy+(y-oy)*.17+(rand(2)-.35)*54,2,height-2);
        specks.push({x,y,cx,cy,dx,dy,delay:rand(3)*.18+no*.020,spark:(row+col)%5===0});
      }
      return {fill,specks};
    });
    bentoFX={canvas,frame:0,opening};
    bento.dataset.bentoFx=opening?'assemble':'disperse';
    bentoGrid.style.setProperty('--bento-solid','0');
    bento.append(canvas);
    const start=performance.now(), duration=opening?720:490;
    function draw(now) {
      if(!bentoFX||bentoFX.canvas!==canvas)return;
      const t=clamp((now-start)/duration);
      const handoff=opening?clamp((t-.73)/.27):0;
      if(opening&&handoff>0)bentoGrid.style.setProperty('--bento-solid',String(handoff));
      ctx.clearRect(0,0,width,height);
      for(const {fill,specks} of groups){
        for(const p of specks){
          const q=opening?clamp((t-p.delay)/.65):clamp((1-t-p.delay)/.65);
          const flight=q*q*(3-2*q), remaining=1-flight;
          const x=remaining*remaining*ox+2*remaining*flight*p.cx+flight*flight*p.x;
          const y=remaining*remaining*oy+2*remaining*flight*p.cy+flight*flight*p.y;
          const size=.10+.90*Math.pow(q,1.25);
          const visibility=.18+.82*clamp(q*5);
          ctx.globalAlpha=visibility*(opening?(.65+.35*q)*(1-handoff):Math.min(1,(1-t)*6));
          ctx.fillStyle=p.spark&&q<.53?'#ad8646':fill;
          ctx.fillRect(x-p.dx*size/2,y-p.dy*size/2,p.dx*size+.16,p.dy*size+.16);
        }
      }
      if(t<1)bentoFX.frame=requestAnimationFrame(draw);
      else finishBentoFX();
    }
    draw(start);
  }
  if(bentoSummary&&bentoGrid){
    on(bentoSummary,'click',event=>{
      if(disabled()||document.hidden){finishBentoFX();return;}
      event.preventDefault();
      const opening=bentoFX?!bentoFX.opening:!bento.open;
      finishBentoFX(false);
      playBentoFX(opening);
    });
    on(window,'resize',()=>finishBentoFX());
    on(document,'visibilitychange',()=>{if(document.hidden)finishBentoFX();});
    cleanup(()=>finishBentoFX(false));
  }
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
    if (disabled()) { hero?.classList.remove('play'); stopDemo(); setInteraction(null,null); finishBentoFX(); }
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
