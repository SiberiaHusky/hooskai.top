(() => {
  const q=s=>document.querySelector(s);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const scope=q('.flight-scope'), sweep=q('.scope-sweep'), plot=q('[data-flight]');
  const motion=q('[data-motion]'), language=q('[data-language]');
  const copy={
    zh:{title:'页面未找到 - 胡斯凯的足迹',brand:'胡斯凯的足迹',signal:'航线信号丢失',heading:'这条航线不在地图上。',copy:'这个页面可能已搬家，或者地址输错了。返回首页重新起航，或直接去作品展台。',home:'返回首页',works:'查看作品',radar:'雷达 · ASCII 3D',tagline:'用无数设计，留下我的足迹',pause:'暂停动效',play:'播放动效'},
    en:{title:'Page not found - Husky’s Footprints',brand:'Husky’s Footprints',signal:'FLIGHT SIGNAL LOST',heading:'This route is off the map.',copy:'This page may have moved, or the address may be wrong. Head back to base or pick a new destination in the portfolio.',home:'Back to home',works:'Browse works',radar:'RADAR · ASCII 3D',tagline:'With countless designs, I leave my footprints',pause:'Pause motion',play:'Play motion'}
  };
  const param=new URL(location.href).searchParams.get('lang');
  let en=param==='en'||(param!=='zh'&&(/^\/en(?:\/|$)/).test(location.pathname));
  let paused=false;
  try{paused=localStorage.getItem('hooskai-motion')==='off';}catch{}
  let visible=true,raf=0,last=0,t=0;
  function sync(){
    const words=copy[en?'en':'zh'];
    document.documentElement.lang=en?'en':'zh-CN';
    document.title=words.title;
    document.querySelectorAll('[data-t]').forEach(el=>{el.textContent=words[el.dataset.t];});
    document.querySelectorAll('[data-home]').forEach(el=>{el.href=en?'/en/index.html':'/';});
    q('.field-brand').setAttribute('aria-label',words.brand);
    q('[data-works]').href=en?'/en/works.html':'/works.html';
    language.textContent=en?'中文':'English';
    language.lang=en?'zh-CN':'en';
    motion.hidden=reduce.matches;
    motion.textContent=paused?words.play:words.pause;
    motion.setAttribute('aria-pressed',String(paused));
  }
  const edges=[];
  function line(a,b){edges.push([a,b]);}
  const nose=[0,-7,0], tail=[0,6,0], bodyL=[-1,2,0],bodyR=[1,2,0];
  const left=[-9,4,0],right=[9,4,0], keel=[0,5,2.4];
  [bodyL,bodyR].forEach(body=>{line(nose,body);line(body,tail);});
  line(nose,tail);line(nose,keel);line(keel,tail);
  [[left,bodyL,-1],[right,bodyR,1]].forEach(([tip,body,side])=>{
    line([side*.65,-1.4,0],tip);line(tip,body);
    line(tip,[side*.8,3.8,0]);
    line([side*.65,3.8,0],[side*3.4,6,0]);
    line([side*3.4,6,0],tail);
  });
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,b=(i+1)*Math.PI/18;
    if(i%3!==2)line([Math.cos(a)*10.6,Math.sin(a)*10.6,-2.3],[Math.cos(b)*10.6,Math.sin(b)*10.6,-2.3]);
  }
  const points=edges.flatMap(([a,b])=>Array.from({length:25},(_,i)=>a.map((v,j)=>v+(b[j]-v)*i/24)));
  const width=37,height=21;
  const ink=' .:+*#%@';
  function draw(time){
    const cells=Array.from({length:height},()=>Array(width).fill(' '));
    const depths=new Float32Array(width*height).fill(-100);
    const roll=time*.46-.43,pitch=.24+Math.sin(time*.56)*.47;
    const cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch);
    for(const [x,y,z] of points){
      const ax=x*cr-z*sr, az=x*sr+z*cr;
      const ay=y*cp-az*sp, depth=y*sp+az*cp;
      const p=24/(24-depth),col=Math.round(18+ax*p*1.43),row=Math.round(10+ay*p*.79);
      if(col<0||col>=width||row<0||row>=height)continue;
      const k=row*width+col;
      if(depth<=depths[k])continue;
      depths[k]=depth;
      cells[row][col]=ink[Math.min(7,Math.max(1,Math.round(4+depth*.41)))];
    }
    plot.textContent=cells.map(row=>row.join('')).join('\n');
    sweep.style.transform='rotate('+(time/7)+'turn)';
  }
  function tick(now){
    raf=0;
    if(paused||reduce.matches||document.hidden||!visible)return;
    if(!last||now-last>=66){
      t+=last?Math.min(now-last,100)/1000:0;
      last=now;draw(t);
    }
    raf=requestAnimationFrame(tick);
  }
  function refresh(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;last=0;
    if(!paused&&!reduce.matches&&!document.hidden&&visible)raf=requestAnimationFrame(tick);
  }
  language.hidden=false;
  language.addEventListener('click',()=>{en=!en;sync();});
  motion.addEventListener('click',()=>{paused=!paused;sync();refresh();});
  document.addEventListener('visibilitychange',refresh);
  reduce.addEventListener('change',()=>{sync();refresh();});
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();}).observe(scope);
  }
  sync();draw(0);refresh();
})();
