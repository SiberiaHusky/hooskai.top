(() => {
  const root=document.documentElement;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(any-pointer:fine) and (any-hover:hover)');
  const interactive='a[href],button:not(:disabled),summary,[role=button]';
  const native='input,textarea,select,[contenteditable],iframe,a[download],button:disabled';
  const pointers=new Map();
  let releaseCount=0;
  const off=()=>reduce.matches||root.classList.contains('motion-off');

  function burst(x,y,action) {
    if(releaseCount>=5 || off())return;
    const node=document.createElement('span');
    node.className='flight-spark'+(action?' is-action':'');
    node.setAttribute('aria-hidden','true');
    node.style.left=x+'px';node.style.top=y+'px';
    for(let i=0;i<6;i++){
      const bit=document.createElement('i');
      const a=i*(Math.PI/3)-.26;
      const radius=(action?24:17)+(i%3)*4;
      bit.style.setProperty('--bit-x',Math.round(Math.cos(a)*radius)+'px');
      bit.style.setProperty('--bit-y',Math.round(Math.sin(a)*radius)+'px');
      bit.style.setProperty('--bit-a',(Math.round(a*180/Math.PI))+'deg');
      node.append(bit);
    }
    releaseCount++;
    (document.querySelector('dialog[open]')||document.body).append(node);
    setTimeout(()=>{node.remove();releaseCount--;},520);
  }
  document.addEventListener('pointerdown',e=>{
    if(off()||e.button!==0||!e.isPrimary||!(e.target instanceof Element)||e.target.closest(native))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,at:performance.now(),action:!!e.target.closest(interactive)});
    if(e.pointerType==='mouse' && fine.matches)root.classList.add('flight-press');
  },{passive:true});
  document.addEventListener('pointerup',e=>{
    root.classList.remove('flight-press');
    const started=pointers.get(e.pointerId);pointers.delete(e.pointerId);
    if(!started||off()||performance.now()-started.at>610||Math.hypot(e.clientX-started.x,e.clientY-started.y)>11)return;
    if(e.pointerType==='mouse'&&window.getSelection()?.toString())return;
    burst(e.clientX,e.clientY,started.action);
  },{passive:true});
  document.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);root.classList.remove('flight-press');},{passive:true});
  window.addEventListener('blur',()=>{pointers.clear();root.classList.remove('flight-press');});

  // Equivalent motion feedback for keyboard buttons; never intercept activation.
  document.addEventListener('click',e=>{
    if(e.detail!==0||!(e.target instanceof Element)||e.target.closest(native))return;
    const trigger=e.target.closest(interactive);
    if(!trigger || !trigger.matches(':focus-visible'))return;
    const b=trigger.getBoundingClientRect();
    burst(b.left+b.width/2,b.top+b.height/2,true);
  });
})();
