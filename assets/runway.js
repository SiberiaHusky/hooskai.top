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
    const marker=name=>document.createComment(name);
    const navMarker=marker('nav'),controlsMarker=marker('controls'),toggleMarker=marker('menu-button');
    nav.before(navMarker);controls.before(controlsMarker);toggle.before(toggleMarker);
    const menuLabel=toggle.textContent.trim(),closeLabel=close.textContent.trim();
    close.hidden=true;
    close.removeAttribute('autofocus');
    toggle.classList.add('menu-switch');
    const icon=document.createElement('span'),label=document.createElement('span');
    icon.className='menu-switch-icon';
    icon.setAttribute('aria-hidden','true');
    icon.append(...Array.from({length:3},()=>document.createElement('i')));
    label.className='menu-switch-label';
    label.textContent=menuLabel;
    toggle.replaceChildren(icon,label);
    let closeTimer=0,pending=null;
    const noMotion=()=>reduce.matches||root.classList.contains('motion-off');
    const setSwitch=open=>{
      toggle.setAttribute('aria-expanded',String(open));
      label.textContent=open?closeLabel:menuLabel;
    };
    const finishClose=(follow=false)=>{
      const next=follow?pending:null;
      pending=null;
      clearTimeout(closeTimer);closeTimer=0;
      if(dialog.open)dialog.close();
      delete dialog.dataset.menuPhase;
      dialog.style.removeProperty('--flight-menu-from');
      dialog.style.removeProperty('--flight-menu-from-transform');
      toggleMarker.after(toggle);
      setSwitch(false);
      root.classList.remove('flight-menu-open');
      if(next)window.HooskaiNav.navigate(next);
    };
    const dismiss=()=>{
      if(!dialog.open||dialog.dataset.menuPhase==='closing')return;
      if(noMotion()){finishClose(true);return;}
      const frame=getComputedStyle(dialog);
      dialog.style.setProperty('--flight-menu-from',frame.opacity);
      dialog.style.setProperty('--flight-menu-from-transform',frame.transform);
      dialog.dataset.menuPhase='closing';
      setSwitch(false);
      closeTimer=setTimeout(()=>finishClose(true),330);
    };
    const mobile=()=>{
      if(mq.matches){
        dialog.querySelector('[data-menu-links]').append(nav);
        dialog.querySelector('[data-menu-controls]').append(controls);
        toggle.hidden=false;
      }else{
        if(dialog.open)finishClose(true);
        toggle.hidden=true;
        navMarker.after(nav);controlsMarker.after(controls);
      }
    };
    on(toggle,'click',()=>{
      if(!mq.matches)return;
      if(dialog.open){dismiss();return;}
      close.before(toggle);
      if(!noMotion())dialog.dataset.menuPhase='entering';
      dialog.showModal();
      root.classList.add('flight-menu-open');
      // Establish the hamburger pose in the top layer before reversing its lines.
      if(!noMotion())void icon.offsetWidth;
      setSwitch(true);
      toggle.focus({preventScroll:true});
    });
    on(dialog,'cancel',e=>{e.preventDefault();dismiss();});
    on(dialog,'animationend',e=>{
      if(e.animationName==='flight-menu-exit'&&e.target===dialog&&dialog.dataset.menuPhase==='closing')finishClose(true);
      if(e.animationName==='flight-menu-scan'&&e.pseudoElement==='::after'&&dialog.dataset.menuPhase==='entering')
        delete dialog.dataset.menuPhase;
    });
    on(dialog,'close',()=>{
      if(dialog.open)return;
      if(toggle.parentNode!==toggleMarker.parentNode)finishClose();
      if(mq.matches&&!toggle.hidden)toggle.focus({preventScroll:true});
    });
    on(dialog,'click',e=>{
      const link=e.target.closest('a[href]');
      if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||link.download||(link.target&&link.target!=='_self'))return;
      if(dialog.dataset.menuPhase==='closing'){e.preventDefault();return;}
      if(!window.HooskaiNav.canNavigate(link.href))return;
      e.preventDefault();
      pending=link.href;
      dismiss();
    });
    on(mq,'change',mobile);
    const settle=()=>{
      if(!noMotion())return;
      if(dialog.dataset.menuPhase==='closing')finishClose(true);
      else delete dialog.dataset.menuPhase;
    };
    on(reduce,'change',settle);
    observe(MutationObserver,settle).observe(root,{attributes:true,attributeFilter:['class']});
    on(window,'pagehide',()=>finishClose());
    cleanup(()=>finishClose());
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
