window.HooskaiNav.register(({on,observe,cleanup}) => {
  const root=document.documentElement;
  const mq=matchMedia('(max-width: 720px)');
  const dialog=document.querySelector('#flight-menu');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const toggle=document.querySelector('.mast .menu-toggle');
  const close=dialog?.querySelector('.menu-close');
  const nav=document.querySelector('.mast nav');
  const controls=document.querySelector('.mast .controls');

  if (dialog?.showModal && toggle && close && nav && controls) {
    const navMarker=document.createComment('nav');
    const controlsMarker=document.createComment('controls');
    nav.before(navMarker);controls.before(controlsMarker);
    let closeTimer=0;
    const finishClose=()=>{
      clearTimeout(closeTimer);
      closeTimer=0;
      if(dialog.open)dialog.close();
      delete dialog.dataset.menuPhase;
      dialog.style.removeProperty('--flight-menu-from');
      toggle.setAttribute('aria-expanded','false');
      root.classList.remove('flight-menu-open');
    };
    const dismiss=()=>{
      if(!dialog.open||dialog.dataset.menuPhase==='closing')return;
      if(reduce.matches||root.classList.contains('motion-off')){finishClose();return;}
      dialog.style.setProperty('--flight-menu-from',getComputedStyle(dialog).opacity);
      dialog.dataset.menuPhase='closing';
      // Animationend is preferred; the timeout also handles interrupted CSS animations.
      closeTimer=setTimeout(finishClose,260);
    };
    const mobile=()=>{
      if(mq.matches){
        dialog.querySelector('[data-menu-links]').append(nav);
        dialog.querySelector('[data-menu-controls]').append(controls);
        toggle.hidden=false;
      }else{
        if(dialog.open)finishClose();
        toggle.hidden=true;
        navMarker.after(nav);controlsMarker.after(controls);
      }
    };
    on(toggle,'click',()=>{
      if(!mq.matches||dialog.open)return;
      dialog.dataset.menuPhase='entering';
      dialog.showModal();
      toggle.setAttribute('aria-expanded','true');
      root.classList.add('flight-menu-open');
      close.focus({preventScroll:true});
    });
    on(close,'click',dismiss);
    on(dialog,'cancel',e=>{e.preventDefault();dismiss();});
    on(dialog,'animationend',e=>{
      if(e.animationName==='flight-menu-exit'&&e.target===dialog&&dialog.dataset.menuPhase==='closing')finishClose();
      if(e.animationName==='flight-menu-scan'&&e.pseudoElement==='::after'&&dialog.dataset.menuPhase==='entering')
        delete dialog.dataset.menuPhase;
    });
    on(dialog,'close',()=>{
      if(dialog.open)return;
      finishClose();
      if(mq.matches&&!toggle.hidden)toggle.focus({preventScroll:true});
    });
    on(dialog,'click',e=>{
      if(dialog.dataset.menuPhase==='closing'){e.preventDefault();e.stopPropagation();return;}
      const link=e.target.closest('a[href]');
      // Route links close synchronously so soft navigation never races an outgoing dialog.
      if(link && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey)finishClose();
    });
    on(mq,'change',mobile);
    on(reduce,'change',()=>{if(reduce.matches&&dialog.dataset.menuPhase==='closing')finishClose();});
    on(window,'pagehide',finishClose);
    cleanup(finishClose);
    mobile();
  }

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
