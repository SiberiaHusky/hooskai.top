(() => {
  'use strict';
  const box = document.querySelector('#rows');
  const feedback = document.querySelector('#feedback');
  const existing = window.HOOSKAI_FRIENDS;
  let state = existing ? structuredClone(existing) : {author:null,friends:[],giscus:null};
  let dirty = false;
  const specs = [
    ['name.zh','中文名称'],['name.en','英文名称'],['url','网址（http 或 https）'],['mark','头像加载失败时显示的简称'],
    ['avatar','头像（本地路径或 HTTPS）'],['avatarSource','备用头像（HTTPS，可选）'],['description.zh','中文简介'],['description.en','英文简介']
  ];
  function get(x,path) {return path.split('.').reduce((a,k)=>a?.[k],x) || '';}
  function set(x,path,v) {
    const [a,b]=path.split('.');
    if(b) (x[a]??={})[b]=v; else x[a]=v;
  }
  const nameOf=(r,i)=>get(r,'name.zh')||get(r,'name.en')||('未命名 '+(i+1));
  const validUrl=(value,secure=false)=>{try{return (secure?['https:']:['http:','https:']).includes(new URL(value).protocol);}catch{return false;}};
  function validate(data) {
    if (!data || !Array.isArray(data.friends) || !data.author || !data.giscus) throw Error('资料表格式不对，请打开交付目录中的原始 friends-data.js。');
    const ids=new Set();
    data.friends.forEach((row,i)=>{
      if(!row || typeof row!=='object' || !/^[a-z0-9][a-z0-9-]*$/.test(row.id)||ids.has(row.id)) throw Error('第 '+(i+1)+' 条友链编号为空或重复。');
      ids.add(row.id);
      for (const key of ['name','description']) if(row[key] && (typeof row[key]!=='object' || Array.isArray(row[key]))) throw Error('第 '+(i+1)+' 条名称或简介字段不正确。');
      for(const [key] of specs){const value=get(row,key);if(typeof value!=='string')throw Error('第 '+(i+1)+' 条字段须为文本。');}
      const label=nameOf(row,i);
      if(!(get(row,'name.zh')||get(row,'name.en')).trim()) throw Error('第 '+(i+1)+' 条没有填写名称。');
      if(!validUrl(row.url)) throw Error(label+' 的链接须使用 http 或 https。');
      if(row.avatar && !validUrl(row.avatar,true) && !/^assets\/avatars\/[\w.-]+\.(?:avif|gif|jpe?g|png|webp)$/i.test(row.avatar)) throw Error(label+' 的头像路径无效。');
      if(row.avatarSource && !validUrl(row.avatarSource,true)) throw Error(label+' 的备用头像须使用 HTTPS。');
    });
  }
  function display() {
    box.replaceChildren();
    state.friends.forEach((row,i)=>{
      const group=document.createElement('fieldset'), legend=document.createElement('legend');
      legend.textContent=(i+1)+'. '+nameOf(row,i); group.append(legend);
      const cols=document.createElement('div');cols.className='cols';
      for(const [key,label] of specs){
        const l=document.createElement('label'), input=document.createElement('input');
        l.textContent=label;input.value=get(row,key);input.dataset.field=key;
        input.addEventListener('input',()=>{set(row,key,input.value.trim());dirty=true;legend.textContent=(i+1)+'. '+nameOf(row,i);});
        l.append(input);cols.append(l);
      }
      const tools=document.createElement('div');tools.className='row-tools';
      for(const [label,delta] of [['上移',-1],['下移',1],['删除',0]]){
        const btn=document.createElement('button');btn.type='button';btn.textContent=label;
        btn.disabled=delta!==0 && (i+delta<0||i+delta>=state.friends.length);
        btn.addEventListener('click',()=>{
          if(delta===0){
            if(!confirm('从草稿中删除「'+nameOf(row,i)+'」？')) return;
            state.friends.splice(i,1);
          }else [state.friends[i],state.friends[i+delta]]=[state.friends[i+delta],state.friends[i]];
          dirty=true;display();box.children[Math.min(i+delta,box.children.length-1)]?.querySelector('input')?.focus();
        });
        tools.append(btn);
      }
      group.append(cols,tools);box.append(group);
    });
  }
  let serial=0;
  document.querySelector('#add').addEventListener('click',()=>{
    state.friends.push({id:'friend-'+Date.now().toString(36)+'-'+(++serial),mark:'',name:{zh:'',en:''},url:'',description:{zh:'',en:''},avatar:'',avatarSource:''});
    dirty=true;display();box.lastElementChild.querySelector('input').focus();
  });
  document.querySelector('#load').addEventListener('change',async e=>{
    const file=e.target.files[0];
    if(!file)return;
    if(dirty&&!confirm('打开另一份资料表会替换当前未导出的草稿，继续？')){e.target.value='';return;}
    try{
      const raw=(await file.text()).trim();
      const match=raw.match(/^window\.HOOSKAI_FRIENDS\s*=\s*([\s\S]*?);?$/);
      const data=JSON.parse(match?match[1].trim().replace(/;$/,''):raw);
      validate(data);
      state=data;dirty=false;display();feedback.textContent='已读取 '+state.friends.length+' 条友链。';
    }catch(error){feedback.textContent=error.message;}
    e.target.value='';
  });
  document.querySelector('#save').addEventListener('click',()=>{
    try{
      validate(state);
      const url=URL.createObjectURL(new Blob(['window.HOOSKAI_FRIENDS = '+JSON.stringify(state,null,2)+';\n'],{type:'text/javascript;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='friends-data.js';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);dirty=false;
      feedback.textContent='已导出 '+state.friends.length+' 条友链。请把文件放回 data/。';
    }catch(error){feedback.textContent=error.message;}
  });
  display();
})();
