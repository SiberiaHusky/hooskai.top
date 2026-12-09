window.HooskaiNav.register(({on,observe,cleanup}) => {
  const root=document.documentElement;
  const mq=matchMedia('(max-width: 720px)');
  const dialog=document.querySelector('#flight-menu');
  const toggle=document.querySelector('.mast .menu-toggle');
  const close=dialog?.querySelector('.menu-close');
  const nav=document.querySelector('.mast nav');
  const controls=document.querySelector('.mast .controls');

  if (dialog?.showModal && toggle && close && nav && controls) {
    const navMarker=document.createComment('nav');
    const controlsMarker=document.createComment('controls');
    nav.before(navMarker);controls.before(controlsMarker);
    const mobile=()=>{
      if(mq.matches){
        dialog.querySelector('[data-menu-links]').append(nav);
        dialog.querySelector('[data-menu-controls]').append(controls);
        toggle.hidden=false;
      }else{
        if(dialog.open)dialog.close();
        toggle.hidden=true;
        navMarker.after(nav);controlsMarker.after(controls);
      }
    };
    on(toggle,'click',()=>{
      if(!mq.matches||dialog.open)return;
      dialog.showModal();
      toggle.setAttribute('aria-expanded','true');
      root.classList.add('flight-menu-open');
      close.focus({preventScroll:true});
    });
    on(close,'click',()=>dialog.close());
    on(dialog,'close',()=>{
      toggle.setAttribute('aria-expanded','false');
      root.classList.remove('flight-menu-open');
      if(mq.matches&&!toggle.hidden)toggle.focus({preventScroll:true});
    });
    on(dialog,'click',e=>{
      const link=e.target.closest('a[href]');
      if(link && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey)dialog.close();
    });
    on(mq,'change',mobile);
    on(window,'pagehide',()=>{if(dialog.open)dialog.close();});
    cleanup(()=>{if(dialog.open)dialog.close();root.classList.remove('flight-menu-open');});
    mobile();
  }

  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0,y0=window.scrollY,t0=performance.now(),velocity=0,phase=0;
  const off=()=>reduce.matches||document.hidden||root.classList.contains('motion-off')||root.classList.contains('route-swapping')||dialog?.open;
  function publish(next){
    if(next===phase)return;
    phase=next;
    if(!next){
      root.removeAttribute('data-scroll-trail');
      root.style.removeProperty('--trail-y');
      root.style.removeProperty('--trail-y2');
    }else{
      root.setAttribute('data-scroll-trail',next>0?'down':'up');
      root.style.setProperty('--trail-y',next+'px');
      root.style.setProperty('--trail-y2',Math.round(next*1.75)+'px');
    }
  }
  function reset(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;velocity=0;y0=window.scrollY;t0=performance.now();
    publish(0);
  }
  function sample(now){
    raf=0;
    if(off()){reset();return;}
    const y=window.scrollY,dy=y-y0,dt=Math.max(8,now-t0);
    y0=y;t0=now;
    if(Math.abs(dy)>.1){
      // Cap large jumps; one update per paint, independent of scroll event rate.
      const instant=Math.max(-6,Math.min(6,dy/Math.min(40,dt)));
      velocity=Math.sign(instant)!==Math.sign(velocity)?instant:velocity*.36+instant*.64;
    }else{
      velocity*=Math.exp(-dt/44);
    }
    const speed=Math.abs(velocity);
    publish(speed<.86?0:Math.sign(velocity)*Math.min(7,2+Math.round((speed-.86)*1.17)));
    if(speed>.42)raf=requestAnimationFrame(sample);
    else velocity=0;
  }
  on(window,'scroll',()=>{
    if(off()){reset();return;}
    if(!raf)raf=requestAnimationFrame(sample);
  },{passive:true});
  cleanup(reset);
  on(reduce,'change',reset);
  on(document,'visibilitychange',reset);
  observe(MutationObserver,()=>{if(off())reset();}).observe(root,{attributes:true,attributeFilter:['class']});
});
