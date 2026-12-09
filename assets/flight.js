window.HooskaiNav.register(({on,observe,cleanup}) => {
  const root=document.documentElement;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const artwork=document.querySelector('.orbit');
  const plane=artwork?.querySelector('.orbit-aircraft');
  const planet=artwork?.querySelector('.orbit-world');
  const ink=artwork?.querySelector('.orbit-ink');
  const hero=artwork?.closest('.hero');
  const off=()=>reduce.matches||root.classList.contains('motion-off')||document.hidden;

  if(hero&&plane&&planet&&ink){
    let frame=0, previous=0, bounds=null, point=null, leaving=false, visible=false;
    let x=0,y=0;
    const zero='translate3d(0px,0px,0px)';
    const clamp=n=>Math.max(-1,Math.min(1,n));
    const project=(px,py)=>'translate3d('+px.toFixed(2)+'px,'+py.toFixed(2)+'px,0px)';
    const stop=()=>{
      if(frame)cancelAnimationFrame(frame);
      frame=0;previous=0;point=null;x=0;y=0;
      plane.style.transform=zero;planet.style.transform=zero;ink.style.transform=zero;
    };
    function paint(now){
      frame=0;
      if(off()||!visible){stop();return;}
      const dt=previous?Math.min(40,Math.max(0,now-previous)):1000/60;
      previous=now;
      let tx=0,ty=0;
      if(point){
        const b=bounds ||= hero.getBoundingClientRect();
        if(b.width&&b.height){
          tx=clamp(2*(point.x-b.left)/b.width-1)*25;
          ty=clamp(2*(point.y-b.top)/b.height-1)*15;
        }
      }
      // Short catch-up while tracking; a longer settle only when leaving.
      const blend=1-Math.exp(-dt/(leaving?52:19));
      x+=(tx-x)*blend;y+=(ty-y)*blend;
      const settled=Math.abs(x-tx)+Math.abs(y-ty)<.07;
      if(settled){x=tx;y=ty;}
      plane.style.transform=project(x,y);
      planet.style.transform=project(-x*.31,-y*.27);
      ink.style.transform=project(x*.30,y*.24);
      if(!settled)frame=requestAnimationFrame(paint);
      else previous=0;
    }
    const wake=()=>{if(!frame)frame=requestAnimationFrame(paint);};
    const leave=()=>{if(!off()&&visible){point=null;leaving=true;wake();}else stop();};
    on(hero,'pointermove',e=>{
      if(off()||!visible||e.pointerType!=='mouse')return;
      point={x:e.clientX,y:e.clientY};leaving=false;wake();
    },{passive:true});
    on(hero,'pointerenter',()=>{bounds=null;},{passive:true});
    on(hero,'pointerleave',leave,{passive:true});
    on(hero,'pointercancel',leave,{passive:true});
    const invalidate=()=>{bounds=null;};
    on(window,'resize',invalidate,{passive:true});
    on(window,'scroll',invalidate,{passive:true});
    on(window,'blur',stop);
    if('ResizeObserver'in window)observe(ResizeObserver,invalidate).observe(hero);
    cleanup(stop);
    const sync=()=>{if(off())stop();};
    on(reduce,'change',sync);
    on(document,'visibilitychange',sync);
    observe(MutationObserver,sync).observe(root,{attributes:true,attributeFilter:['class']});
    const show=v=>{
      visible=v;artwork.classList.toggle('poster-live',v);
      if(!v){stop();invalidate();}
    };
    if('IntersectionObserver'in window){
      observe(IntersectionObserver,([e])=>{
        if(!e.isIntersecting)show(false);
        else if(e.intersectionRatio>=.12)show(true);
      },{threshold:[0,.12]}).observe(artwork);
    }else show(true);
  }

  document.querySelectorAll('.catalog .exhibit,.type-display,.friend,.discipline,.detail .plate').forEach((node,i)=>{
    node.style.setProperty('--cue',Math.min(i%3,2)*65+'ms');
    node.style.setProperty('--glide-phase',-(i%5)*1.28+'s');
  });
});
