'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const paths={save:'M6 3H18V21L12 17L6 21Z',search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',moon:'M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15Z',sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5',lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17'};
Object.assign(paths,{
 latest:'M3 4h14v16H5a2 2 0 0 1-2-2ZM17 9h4v9a2 2 0 0 1-2 2h-3M7 8h5m-5 4h6m-6 4h4',
 topics:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15m6-12v15',
 library:'M4 4v16m4-16v16m4-16v16m3-15 5 14',
 discover:'M6 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm0 0v8m12-8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm0 0c0 5-12 2-12 8m0 5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
 desk:'M3 4h7v6H3zm11 0h7v10h-7zM3 14h7v6H3zm11 4h7v2h-7z',
 archive:'M3 4h18v5H3ZM5 9v11h14V9m-9 4h4'
});
const icon=(k,filled=false)=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
let issues=[],list=[],issue,view='latest',active,book=new Set(),size=17;
const get=k=>{try{return localStorage.getItem(k)}catch{}};
function put(k,v){try{localStorage.setItem(k,v)}catch{}}
book=loadSet('stars');
size=Number(get('size'))||17;
function theme(dark){document.body.classList.toggle('dark',dark);$('theme').innerHTML=icon(dark?'sun':'moon');put('theme',dark?'dark':'light')}
theme(get('theme')==='dark');$('theme').onclick=()=>theme(!document.body.classList.contains('dark'));
$('glass').innerHTML=icon('search');$('lock').innerHTML=icon('lock');
$('lookup').innerHTML=icon('search');$('archiveBtn').innerHTML=icon('archive');
for(const b of document.querySelectorAll('nav button'))b.innerHTML=icon(b.dataset.view)+'<span>'+b.textContent+'</span>';
function savedKey(action,value){
 return new Promise((ok,bad)=>{
 const r=indexedDB.open('llman-reader',1);r.onupgradeneeded=()=>r.result.createObjectStore('vault');
 r.onerror=()=>bad(r.error);r.onsuccess=()=>{
 const db=r.result,t=db.transaction('vault','readwrite'),s=t.objectStore('vault');
 const p=action==='set'?s.put(value,'key'):action==='del'?s.delete('key'):s.get('key');
 t.oncomplete=()=>{ok(p.result);db.close()};t.onabort=()=>{db.close();bad(t.error)}
 }
 })
}
async function archiveClient(key){
 async function decode(url,name,hash){
  const response=await fetch(url,{cache:name==='index.bin'?'no-store':'default'}).catch(()=>null);
  if(!response?.ok)throw Error('无法读取档案，请检查网络后重试。');
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(hash){
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(actual.slice(0,hash.length)!==hash)throw Error('档案校验失败，请刷新重试。');
  }
  const params={name:'AES-GCM',iv:bytes.slice(0,12)};
  if(name)params.additionalData=new TextEncoder().encode('llman/issues/v1/'+name);
  const raw=await crypto.subtle.decrypt(params,key,bytes.slice(12)).catch(()=>{throw Error('密钥不匹配或档案不完整，请核对后重试。')});
  return JSON.parse(new TextDecoder().decode(raw));
 }
 const path='/issues/v1/';
 const index=await decode(path+'index.bin?ts='+Date.now(),'index.bin');
 if(index.version!==1||!index.rows?.length||index.rows[0].date!==index.latest||!/^[a-f0-9]{16}$/.test(index.discoveryHash)||
  !index.rows.every(({date,hash},i)=>/^\d{4}-\d\d-\d\d$/.test(date)&&(!i||date<index.rows[i-1].date)&&/^[a-f0-9]{64}$/.test(hash)))throw Error('档案目录无效');
 const load=async({date,hash,count,num})=>{
  const name=date+'.bin',data=await decode(path+name+'?h='+hash.slice(0,16),name,hash);
  if(data.date!==date||!data.articles?.length||data.articles.length!==count||data.num!==num)throw Error('期号不符');
  return data;
 };
 const snapshot=async()=>{
  const data=await decode(path+'discovery.bin?h='+index.discoveryHash,'discovery.bin',index.discoveryHash);
  if(data.stamp!==index.latest)throw Error('快照日期不符');
  return data;
 };
 const asset=ref=>{
  if(!/^[0-9a-f]{16}$/.test(ref))throw Error('图版索引无效');
  return decode('/assets/v6/'+ref+'.bin');
 };
 return {index,load,snapshot,asset};
}
async function unlock(key,stored=false){
 $('message').textContent='正在打开档案…';
 try{
 if(!window.crypto.subtle)throw Error('请使用 HTTPS 打开网站。');
 if(!stored){
 if(!/^[a-f\d]{64}$/i.test(key))throw Error('需要 64 位阅读密钥，请重新选择密钥文件。');
 key=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 }
 const client=await archiveClient(key);
 issues=await Promise.all(client.index.rows.map(client.load));issue=issues[0];
 list=issues.flatMap(i=>i.articles.map((a,n)=>Object.assign(a,{id:i.date+'-'+n,n,date:i.date,num:i.num,words:a.body.join('').length})));
 enrich();indexArchive();
 if(!stored&&$('remember').checked)await savedKey('set',key).catch(()=>alert('浏览器未能保存密钥，本次仍可阅读。'));
 $('message').textContent='';$('access').hidden=$('seal').hidden=true;
 $('hero').hidden=true;document.body.classList.add('opened');
 for(let id of ['nav','shelf','lock','archiveBtn','lookup'])$(id).hidden=false;
 $('note').textContent='私人档案　/　进度与偏好保存在此浏览器';
 route()
 }catch(e){$('message').textContent=e.message}
}
$('manual').onclick=()=>{$('paste').hidden=!$('paste').hidden;if(!$('paste').hidden)$('secret').focus()};
$('paste').onsubmit=e=>{e.preventDefault();const s=$('secret').value.trim();$('secret').value='';unlock(s)};
$('choose').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}};
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>1024){$('message').textContent='请选择阅读密钥文本文件。';return}unlock((await f.text()).trim())};
$('lock').onclick=async()=>{try{await savedKey('del')}catch{alert('无法访问设备存储，请在浏览器中清除此站点的数据。')}location.replace('/')};
const mins=a=>Math.max(1,Math.ceil(a.words/320))+' 分钟';
function save(a){return '<button class="pin" aria-label="收藏文章" aria-pressed="'+book.has(a.id)+'" data-id="'+a.id+'">'+icon('save',book.has(a.id))+'</button>'}
function title(a){return '<div class="meta"><b>'+esc(a.guide?.kind||a.tag)+'</b><span>'+esc(a.source)+'</span><span>'+mins(a)+'</span></div>'}
const fieldLabels={
 精读:['研究背景','核心方法','先看哪条证据'],
 重点解读:['研究背景','方法拆解','关键证据'],
 快览:['要解决的问题','核心思路','值得追问'],
 导读:['问题从哪里来','方法思路','阅读时要核对'],
 项目:['适用场景','从哪里上手','采用条件'],
 工具:['要解决的麻烦','输入与操作','怎么验收'],
 技能:['适合什么时候调用','可复制的任务示例','验收与权限'],
 工作流:['常见遗漏','执行顺序','失败时怎么判断']
};
let kind='',scope='all',selected=new Set(),ordered=[];
function enrich(){
 for(const i of issues){
  const picks=i.picks||i.articles.slice(0,6).map(a=>a.slug);
  for(const a of i.articles){
   a.guide=i.notes?.[a.slug];
   if(i.github&&a.source.startsWith('GitHub 日榜 #'))a.source='选稿时 · '+a.source;
   if(a.guide?.revision)a.body[a.body.length-1]=a.guide.revision;
   if(a.guide)a.words+=a.guide.fields.join('').length+(a.guide.trial?.flat().join('').length||0);
   a.tags=[...new Set([a.tag,...(a.labels||i.facets?.[a.slug]||[])])];
   a.priority=picks.indexOf(a.slug);
   a.search=[a.title,a.slug,a.summary,a.source,a.date,a.guide?.byline,a.guide?.kind,...(a.guide?.fields||[]),...(a.guide?.trial?.flat()||[]),...a.tags,...a.body,...a.links.flat()].join(' ').toLowerCase();
  }
 }
}
function reset(){kind='';scope='all';selected.clear()}
function study(a){
 const g=a.guide;if(!g)return '';
 const labels=fieldLabels[g.kind],canCopy=g.kind==='技能';
 let s='<section class="guide" id="guide"><div class="guideTop">'+esc(g.kind)+'　/　'+esc(a.slug)+'</div>';
 s+=g.fields.map((v,i)=>'<div class="part"><b>'+labels[i]+'</b><p>'+esc(v)+'</p>'+(canCopy&&i===1?'<button id="copyExample">复制任务示例</button>':'')+'</div>').join('')+'</section>';
 s+=methodPanel(a);
 if(g.trial){
  const t=g.trial;
  s+='<section class="evidence" id="evidence"><h3>读懂关键对照</h3><a class="paperRef" href="'+esc(t[1])+'" rel="noreferrer" target="_blank">'+esc(t[0])+' ↗</a><p>'+esc(t[2])+'</p>'+contrastFigure(a)+'<div class="table"><table>'+t.slice(3,-2).map((r,i)=>{const c=i?'td':'th';return '<tr>'+r.map(v=>'<'+c+'>'+esc(v)+'</'+c+'>').join('')+'</tr>'}).join('')+'</table></div><p>'+esc(t.at(-2))+'</p><div class="caution"><b>结论边界</b> '+esc(t.at(-1))+'</div></section>';
 }else if(['导读','快览'].includes(g.kind))s+='<p class="fine">按论文摘要或已核对片段导读，未做完整实验复核。</p>';
 else s+='<p class="fine">依据项目资料整理，操作为使用建议，未在本机试跑。</p>';
 return s+'<h3 class="subhead" id="text">'+({技能:'结合实例看用法',项目:'项目说明',工作流:'案例复盘',工具:'操作细节'}[g.kind]||'方法与延伸')+'</h3>'
}

// Port of the title / author / text ranking in arxiv-sanity-lite's
// serve.py. Require every query term to be present, then rank locally.
// Also match the editorial short name and date in this archive.
/*
MIT License

Copyright (c) 2021 Andrej

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
function searchRank(items,q){
 const terms=q.toLowerCase().trim().split(/\s+/);
 const score=(a,t)=>20*Number((a.title+' '+a.slug).toLowerCase().includes(t))+
  10*Number([a.guide?.byline||'',a.source].join(' ').toLowerCase().includes(t))+Math.min(3,a.search.split(t).length-1);
 return items.filter(a=>terms.every(t=>a.search.includes(t))).map(a=>[a,terms.reduce((s,t)=>s+score(a,t),0)]).sort((a,b)=>b[1]-a[1]).map(([a])=>a)
}
function render(){
 const deskPage=['topics','compare','desk'].includes(view),inShelf=['latest','saved','archive'].includes(view);
 for(const b of document.querySelectorAll('[data-view]')){
  const on=b.dataset.view===view||view==='compare'&&b.dataset.view==='topics'||view==='saved'&&b.dataset.view==='desk';
  b.classList.toggle('current',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
 }
 for(const id of ['hero','edition','lead','hub','coverage'])$(id).hidden=true;
 $('shelf').hidden=!inShelf;$('workspace').hidden=!deskPage;$('library').hidden=view!=='library';$('board').hidden=view!=='discover';
 if(view==='library')return library();
 if(view==='discover')return board();
 if(view==='topics')return topics();
 if(view==='desk')return workspace();
 if(view==='compare')return compare();
 const q=$('query').value.trim().toLowerCase(),home=view==='latest'&&!q;
 if(home){
  $('edition').hidden=false;overview(issue);
  $('coverage').hidden=!issue.coverage;$('coverage').querySelector('p').textContent=issue.coverage||'';
 }
 const base=view==='saved'?list.filter(a=>book.has(a.id)):view==='archive'||q?list:issue.articles;
 const matches=q?searchRank(base,q):base;
 const modes=[['all','全部信息',()=>true],['picks','精选',a=>a.priority>=0],['papers','论文',isPaper],['repos','GitHub',a=>a.tags.includes('GitHub')],['skills','Skills',a=>a.tags.includes('Skills')],['unread','未读',a=>!progressOf(a.id).done]];
 $('strip').hidden=!home;
 $('strip').innerHTML=modes.map(([id,name,fn])=>'<button data-scope="'+id+'" aria-pressed="'+(scope===id)+'">'+name+' <b>'+matches.filter(fn).length+'</b></button>').join('');
 const chosen=home?matches.filter(modes.find(m=>m[0]===scope)[2]):matches;
 const kinds=Object.keys(fieldLabels).filter(k=>chosen.some(a=>a.guide?.kind===k));
 $('types').innerHTML=kinds.length?'<span>内容类型</span>'+['',...kinds].map(k=>'<button data-kind="'+k+'" aria-pressed="'+(k===kind)+'">'+((k||'不限')+' '+chosen.filter(a=>!k||a.guide?.kind===k).length)+'</button>').join(''):'';
 const pool=chosen.filter(a=>!kind||a.guide?.kind===kind);
 const labels=[...new Set(pool.flatMap(a=>a.tags))].filter(t=>!home||scope==='all'||scope==='picks'||t!==modes.find(m=>m[0]===scope)[1]);
 const test=a=>[...selected].every(t=>a.tags.includes(t));
 ordered=pool.filter(test);
 if(home&&scope==='picks')ordered.sort((a,b)=>a.priority-b.priority);
 if(home&&['papers','repos','skills'].includes(scope))ordered.sort((a,b)=>(a.rank||1e6)-(b.rank||1e6));
 const choose=(t,on,ct)=>'<button data-tag="'+esc(t)+'" aria-pressed="'+on+'" '+(ct===0&&!on?'disabled':'')+'>'+esc(t)+(ct===undefined?'':' <em>'+ct+'</em>')+'</button>';
 $('tags').innerHTML=choose('全部',!selected.size)+labels.map(t=>choose(t,selected.has(t),ordered.filter(a=>a.tags.includes(t)).length)).join('');
 const archive=view==='archive'&&!q&&!kind&&!selected.size;
 $('title').textContent=q?'搜索结果':view==='saved'?'我的收藏':view==='archive'?'历史归档':'本期阅读';
 $('filterHead').textContent=[kind,...selected].filter(Boolean).join(' + ')||'按类型和标签筛选';
 $('clear').hidden=!selected.size&&!kind&&!q;
 $('count').textContent=archive?issues.length+' 期 · '+list.length+' 条':ordered.length+' 条'+(selected.size?' · 同时包含 '+[...selected].join(' + '):' · 可组合选择多个标签');
 if(archive){
 $('feed').innerHTML=issues.map(i=>'<a class="archive" href="#issue/'+i.date+'"><small>'+i.date+'　/　VOL. '+esc(i.num)+'</small><strong>'+esc(i.articles[0].title)+'</strong><span>'+i.articles.length+' 条　→</span></a>').join('');return
 }
 const rows=ordered;
 $('feed').innerHTML=rows.map((a,i)=>'<div class="entry"><a href="#read/'+a.id+'"><span class="no">'+String(i+1).padStart(2,'0')+'</span><div><div class="meta">'+(readState(a)?'<span class="readBadge">'+readState(a)+'</span>':'')+(a.priority>=0?'<strong>精选</strong>':'')+'<b>'+esc(a.guide?.kind||a.tag)+'</b><span>'+esc(a.source)+'</span><span>'+mins(a)+'</span></div><h3>'+esc(a.title)+'</h3><p>'+esc(a.summary)+'</p><div class="labels">'+a.tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div></div><small>'+(home?esc(a.slug):a.date)+'　↗</small></a>'+save(a)+'</div>').join('')||'<p class="empty">'+(q||selected.size?'没有匹配的文章，试试其他关键词。':view==='saved'?'点文章旁的书签，就能在这里回看。':'本期暂无这类信息。')+'</p>'
}
function refresh(){render();$('shelf').scrollIntoView({block:'start'})}
$('clear').onclick=()=>{$('query').value='';reset();refresh()};
function story(a,destination){
 if(active)captureProgress();
 if($('map').closest('#reader'))$('hero').append($('map').closest('figure'));
 holdProgress=true;
 active=a;const d=$('reader');let table=false,html='';
 for(const line of a.body){
 if(line.startsWith('|')){
 const cell=table?'td':'th';if(!table){html+='<div class="table"><table>';table=true}
 html+='<tr>'+line.slice(1).split('|').map(x=>'<'+cell+'>'+esc(x)+'</'+cell+'>').join('')+'</tr>';continue
 }
 if(table){html+='</table></div>';table=false}
 html+=line.startsWith('### ')?'<h3>'+esc(line.slice(4))+'</h3>':'<p>'+esc(line)+'</p>'
 }
 if(table)html+='</table></div>';
 if(a.guide?.extend)html='<details class="extraRead"><summary>展开补充说明与例子</summary>'+html+'</details>';
 const pos=ordered.indexOf(a),nxt=pos<0?null:ordered[pos+1];
 const links=a.links.filter(l=>l[1].startsWith('https://')).map(([l,u])=>external(l,u,'src')).join('');
 const guided=!!a.guide, headings=guided?[['guide','导读'],a.lens&&['visual','图解'],findTrial(a)&&['evidence','证据'],['text','正文'],['sources','原件']].filter(Boolean):[];
 const sourceChecks=isPaper(a)?availability(a):'';
 const prompt=a.lens?.ask?'<details class="ask"><summary>带着问题继续查原文</summary><p id="followup">'+esc(a.lens.ask)+'<br>'+esc(a.guide.trial[1])+'</p><button id="copyQuestion">复制给 Codex</button></details>':'';
 const candidate=inboxPapers.get(a.paperID);
 $('article').innerHTML='<small>VOL. '+esc(a.num)+'　 /　'+a.date+(candidate?'　·　'+candidate.date+' 收入候选':'')+'</small><h2 id="headline">'+esc(a.title)+'</h2>'+title(a)+(a.guide?.byline?'<p class="fine byline">'+esc(a.guide.byline)+'</p>':'')+'<p class="abstract">'+esc(a.summary)+'</p>'+
 (headings.length?'<div class="jump">'+headings.map(([id,text])=>'<button data-jump="'+id+'">'+text+'</button>').join('')+'</div>':'')+
 '<section id="prefPanel">'+selections(a)+'</section>'+study(a)+html+
 (a.lens?.test?'<section class="hypothesis"><h3>可以怎样验证</h3><p>'+esc(a.lens.test)+'</p><small>迁移假设 · 尚未实测</small></section>':'')+
 '<h3 id="sources">原文与资料</h3>'+sourceChecks+
 (a.lens?.resources?'<p class="fine">入口核对截至 '+a.date+'，不代表已下载、运行或复现论文结果。</p>':'')+
 links+'<div id="watchPanel">'+watchPanel(a)+'</div>'+prompt+connections(a)+relatedBlock(a)+
 '<div class="endRow">'+control('react','done',progressOf(a.id).done?'已读 ✓':'标为已读',!!progressOf(a.id).done)+'<button data-jump="start">回到开头 ↑</button></div>'+
 (nxt?'<a class="next" href="#read/'+nxt.id+'">下一篇　'+esc(nxt.title)+' →</a>':'<button class="next" id="end">返回目录 ↑</button>');
 if(a.lens?.art==='grid'&&$('visual')){
  const more=document.createElement('details');more.className='example';
  more.innerHTML='<summary>试一试　切换立交桥与平面路口</summary>';
  more.append($('map').closest('figure'));$('visual').append(more)
 }
 if(a.guide?.kind==='精读'){
  const hs=[...$('article').querySelectorAll('h3:not(.subhead)')];
  const links=document.createElement('details');links.className='chapters';
  links.innerHTML='<summary>章节导航　·　'+hs.length+' 节</summary>'+hs.map((h,i)=>'<button data-chapter="'+i+'">'+String(i+1).padStart(2,'0')+'　'+esc(h.textContent)+'</button>').join('');
  links.onclick=e=>{if(e.target.dataset.chapter!==undefined){links.open=false;const h=hs[+e.target.dataset.chapter],parent=h.closest('details');if(parent)parent.open=true;h.scrollIntoView({block:'start'})}};
  $('article').querySelector('.jump').after(links);
 }
 if($('copyExample'))$('copyExample').onclick=e=>copyText(e.target,a.guide.fields[1]);
 if($('copyQuestion'))$('copyQuestion').onclick=e=>copyText(e.target,a.lens.ask+'\n'+a.guide.trial[1]);
 if($('end'))$('end').onclick=back;
 savedIcon();zoom(0);if(!d.open)d.showModal();d.scrollTop=0;document.body.classList.add('reading');
 const last=progressOf(a.id);
 if(['guide','visual','evidence','text','sources'].includes(destination)&&$(destination))jumpTo(destination);
 else if(!last.done&&last.ratio>.015&&last.ratio<.97)d.scrollTop=Math.round((d.scrollHeight-d.clientHeight)*last.ratio);
 holdProgress=false;captureProgress(true);
}
async function copyText(button,value){
 try{await navigator.clipboard.writeText(value);button.textContent='已复制'}catch{button.textContent='请长按上方文字复制'}
}
function jumpTo(id){
 if(id==='start')$('reader').scrollTop=0;
 else if($(id))$(id).scrollIntoView({block:'start'});
}
let holdProgress=false,scrollTimer;
function captureProgress(opening=false){
 if(!active||holdProgress||!$('reader').open)return;
 const d=$('reader'),ratio=Math.min(1,Math.max(0,d.scrollTop/Math.max(1,d.scrollHeight-d.clientHeight)));
 const pct=Math.round(ratio*100);
 $('readBar').value=pct;
 if(!$('pageMark').firstChild)$('pageMark').innerHTML='<button data-jump="start" title="回到开头"></button>';
 $('pageMark').firstChild.textContent=pct+'% ↑';
 const last=progressOf(active.id),done=last.done||(!opening&&ratio>=.985&&last.ratio<.985);
 if(opening||done!==last.done||Math.abs(ratio-(last.ratio||0))>.002)saveProgress(active,ratio,!!done);
 for(const button of d.querySelectorAll('[data-react=done]')){
  button.textContent=done?'已读 ✓':'标为已读';button.setAttribute('aria-pressed',!!done);
 }
}
$('reader').onscroll=()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>captureProgress(),80)};
window.addEventListener('pagehide',()=>captureProgress());
$('reader').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||!active)return;const k=b.dataset;
 if(k.jump)jumpTo(k.jump);
 if(k.step!==undefined&&active.lens){
  $('sketchBody').innerHTML=stepView(active.lens,+k.step);
  for(const t of document.querySelectorAll('.steps button'))t.setAttribute('aria-pressed',t.dataset.step===k.step)
 }
 if(k.plot!==undefined){
  $('plot').outerHTML=contrastFigure(active,+k.plot);
  $('plot').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
 }
 if(k.react){
  actionFeedback(active,k.react);
  const end=$('article').querySelector('.endRow [data-react=done]');
  end.setAttribute('aria-pressed',!!progressOf(active.id).done);end.textContent=progressOf(active.id).done?'已读 ✓':'标为已读'
 }
});
function savedIcon(){$('fav').innerHTML=icon('save',book.has(active.id));$('fav').setAttribute('aria-pressed',book.has(active.id))}
function toggle(id){if(book.has(id))book.delete(id);else book.add(id);put('stars',JSON.stringify([...book]));if(active)savedIcon();else render()}
function zoom(n){size=Math.min(23,Math.max(15,size+n));$('article').style.fontSize=size+'px';put('size',size)}
let prev='',ret='',returnY=0;
function route(force=false){
 if(!issues.length)return;
 const hash=location.hash.slice(1),[dest,x,y]=hash.split('/');
 const a=dest==='read'&&byID.get(x);
 if(a){
  if(!$('reader').open){
   ret=prev;returnY=scrollY;
   if(!$('lead').children.length&&view==='latest')render()
  }
  story(a,y);return
 }
 const closing=$('reader').open;
 if(closing){captureProgress();$('reader').close();active=null;document.body.classList.remove('reading');clearTimeout(scrollTimer)}
 if(hash===prev&&closing&&!force){render();scrollTo(0,returnY);return}
 if(dest==='discover'){
  chart=Object.hasOwn(boardTabs,x)?x:'daily';clearBoardFilters();snapIndex=0
 }
 if(dest==='library'){libDate=libTopic=libQuery='';libScope=['queue','pending','published'].includes(x)?x:'all'}
 if(dest==='topics')category=x||'';
 if(dest==='compare')comparison=[x,y];
 if(dest==='desk')deskScope='reading';
 prev=hash;view=['archive','saved','discover','library','topics','compare','desk'].includes(dest)?dest:'latest';
 issue=issues.find(it=>dest==='issue'&&it.date===x)||issues[0];
 reset();homeMode='brief';$('query').value='';$('filters').open=false;render();scrollTo(0,0);
 if(dest==='search')$('query').focus()
}
function back(){location.hash=ret||''}
$('close').onclick=back;$('reader').oncancel=e=>{e.preventDefault();back()};
$('reader').onclick=e=>{if(e.target===$('reader')&&(e.clientX<e.target.getBoundingClientRect().left||e.clientX>e.target.getBoundingClientRect().right))back()};
$('larger').onclick=()=>zoom(1);$('smaller').onclick=()=>zoom(-1);$('fav').onclick=()=>toggle(active.id);
window.onhashchange=()=>route();
const navigate=v=>{const target=v==='latest'?'':v;if(location.hash.slice(1)===target)route(true);else location.hash=target};
$('board').onclick=e=>{const b=e.target.closest('button');if(b)boardClick(b)};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-kind')){kind=b.dataset.kind;selected.clear();refresh()}
 if(b.dataset.scope){kind='';scope=b.dataset.scope;selected.clear();refresh()}
 if(b.dataset.tag){const t=b.dataset.tag;if(t==='全部')selected.clear();else if(selected.has(t))selected.delete(t);else selected.add(t);refresh()}
 if(b.dataset.monitor||b.dataset.ack)monitorResource(b.dataset.monitor||b.dataset.ack,!!b.dataset.ack);
 if(b.dataset.id)toggle(b.dataset.id);
 if(b.dataset.view)navigate(b.dataset.view);
 if(b.dataset.desk){deskScope=b.dataset.desk;workspace()}
 if(b.dataset.modeview){homeMode=b.dataset.modeview;reset();$('query').value='';render();scrollTo(0,0)}
});
function openSearch(){
 if(!issues.length||active)return;
 if(view!=='archive'){history.replaceState(null,'','#archive');route(true)}
 $('query').focus();$('query').select();$('query').scrollIntoView({block:'center'})
}
$('lookup').onclick=openSearch;
document.addEventListener('keydown',e=>{if(issues.length&&!active&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch()}});
$('query').oninput=()=>{reset();render();if(!$('query').value)scrollTo(0,0)};
savedKey('get').then(k=>{if(k)unlock(k,true)}).catch(()=>{});
