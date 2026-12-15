window.HooskaiNav.register(({on,observe,cleanup}) => {
  const content = window.HOOSKAI_FRIENDS;
  const list = document.querySelector('[data-friends-list]');
  if (!list) return;
  const en = document.documentElement.lang === 'en';
  const pick = pair => pair?.[en ? 'en' : 'zh'] || pair?.zh || pair?.en || '';
  const make = (tag,cls,text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const web = value => {
    try { const u = new URL(value); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; }
  };
  const imageSrc = value => {
    if (typeof value !== 'string') return '';
    if (/^assets\/avatars\/[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(value)) return list.dataset.assets.replace(/\/?$/, '/') + value.slice(7);
    const u = web(value); return u?.protocol === 'https:' ? u.href : '';
  };
  function bindAvatar(mark,img,remote='') {
    mark.dataset.avatarState='pending';
    const loaded=()=>{ if(img.naturalWidth>0) mark.dataset.avatarState='ready'; };
    const failed=()=>{
      if(remote && !img.dataset.retried && remote!==img.getAttribute('src')){
        img.dataset.retried='1';img.src=remote;
      }else{
        mark.dataset.avatarState='missing';img.remove();
      }
    };
    on(img,'load',loaded);
    on(img,'error',failed);
    if(img.hasAttribute('src') && img.complete) {
      if(img.naturalWidth>0) loaded(); else failed();
    }
  }
  // If the separate data file is missing, keep the statically generated list.
  if (Array.isArray(content?.friends)) {
    const rows = [];
    for (const row of content.friends) {
      const url = web(row.url);
      if (!url || !pick(row.name)) continue;
      const li = make('li','friend reveal');
      li.dataset.ambient = '';
      const a = make('a');
      a.href = row.id === 'hooskai' ? list.dataset.home : url.href;
      if (row.id === 'hooskai') a.dataset.route = '';
      else if (url.origin !== window.location.origin
        && !['hooskai.top', 'www.hooskai.top'].includes(url.hostname)) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      const mark = make('span','friend-mark');
      mark.setAttribute('aria-hidden','true');
      mark.append(make('span','friend-initial',row.mark || pick(row.name).slice(0,2)));
      const local = imageSrc(row.avatar);
      const remote = imageSrc(row.avatarSource);
      if (local || remote) {
        const img = make('img');
        img.alt = '';
        img.width = img.height = 76;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        bindAvatar(mark,img,remote);
        img.src = local || remote;
        mark.append(img);
      }
      const block = make('div');
      block.append(make('span','friend-name',pick(row.name)),make('span','friend-host',url.hostname.replace(/^www\./,'')));
      const desc = pick(row.description);
      if (desc) block.append(make('span','friend-desc',desc));
      a.append(mark,block);li.append(a);rows.push(li);
    }
    list.replaceChildren(...rows);
  } else {
    list.querySelectorAll('.friend-mark img').forEach(img=>bindAvatar(img.parentElement,img));
  }
  const a = content?.author;
  const pre = document.querySelector('#link-template');
  if (a && pre) {
    const fields = en
      ? [['Name',pick(a.name)],['URL',a.url],['Icon',a.icon],['Avatar',a.avatar],['Description',pick(a.description)]]
      : [['名称',pick(a.name)],['地址',a.url],['图标',a.icon],['头像',a.avatar],['简介',pick(a.description)]];
    pre.textContent = fields.filter(([,v])=>v).map(([k,v])=>k+': '+v).join('\n');
  }
  const copy = document.querySelector('.copy-template');
  if (copy && pre) {
    copy.hidden = false;
    const initial = copy.textContent;
    let reset;
    on(copy,'click',async()=>{
      let copied = false;
      if (navigator.clipboard?.writeText) {
        try { await navigator.clipboard.writeText(pre.textContent); copied = true; } catch {}
      }
      if (!copied) {
        const selection = getSelection();
        const range = document.createRange();
        range.selectNodeContents(pre);
        selection.removeAllRanges();selection.addRange(range);
        try { copied = document.execCommand('copy'); } catch {}
        if (copied) selection.removeAllRanges();
      }
      copy.textContent = copied ? copy.dataset.success : copy.dataset.selected;
      document.querySelector('#copy-status').textContent = copy.textContent;
      clearTimeout(reset);reset=setTimeout(()=>{copy.textContent=initial;},2200);
    });
  }
  const cfg = content?.giscus;
  const guest = document.querySelector('#comments');
  if (!cfg || !guest || !/^[\w.-]+\/[\w.-]+$/.test(cfg.repo) || !/^\d+$/.test(cfg.discussion)) return;
  const note = document.querySelector('#guestbook-note');
  if (!/^https?:$/.test(location.protocol)) {
    note.textContent = en ? 'Open this site over HTTP(S) to load the embedded guestbook, or use the GitHub discussion link.' : '通过 HTTP(S) 打开站点即可加载内嵌留言区；本地文件仍可点链接查看 GitHub 原讨论。';
    return;
  }
  const mount=guest.querySelector('.giscus');
  const custom=new URL(guest.dataset.themePath,document.baseURI);
  const theme=custom.protocol==='https:'?custom.href:'light';
  let live=true,started=false;
  cleanup(()=>{live=false;mount.replaceChildren();});
  async function load(){
    if(started||!live)return;
    started=true;
    try{
      // The official web component removes its global message listener when
      // detached. The old script installed a new, permanent one on every visit.
      await import(new URL('vendor/giscus-widget/giscus-widget.mjs',custom).href);
      if(!live||!mount.isConnected)return;
      const widget=document.createElement('giscus-widget');
      Object.assign(widget,{
        repo:cfg.repo,repoId:cfg.repoId,category:cfg.category,categoryId:cfg.categoryId,
        mapping:'number',term:String(cfg.discussion),strict:'1',reactionsEnabled:'1',
        emitMetadata:'0',inputPosition:'top',theme,lang:en?'en':'zh-CN',loading:'lazy'
      });
      mount.replaceChildren(widget);
    }catch{
      if(live)note.textContent=en?'The embed did not load here. See the original discussion on GitHub.':'内嵌评论未能加载，可点上方链接前往 GitHub 原讨论。';
    }
  }
  if(new URL(location.href).searchParams.has('giscus')||!('IntersectionObserver'in window))load();
  else observe(IntersectionObserver,entries=>{
    if(entries.some(entry=>entry.isIntersecting))load();
  },{rootMargin:'150px 0px'}).observe(guest);
});
