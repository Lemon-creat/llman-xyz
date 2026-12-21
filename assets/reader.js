'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const paths={save:'M6 3H18V21L12 17L6 21Z',search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',moon:'M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15Z',sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5',lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17'};
const icon=(k,filled=false)=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
let issues=[],list=[],issue,view='latest',active,db,book=new Set(),size=17;
const get=k=>{try{return localStorage.getItem(k)}catch{}};
function put(k,v){try{localStorage.setItem(k,v)}catch{}}
try{book=new Set(JSON.parse(get('stars')||'[]'))}catch{}
size=Number(get('size'))||17;
function theme(dark){document.body.classList.toggle('dark',dark);$('theme').innerHTML=icon(dark?'sun':'moon');put('theme',dark?'dark':'light')}
theme(get('theme')==='dark');$('theme').onclick=()=>theme(!document.body.classList.contains('dark'));
$('glass').innerHTML=icon('search');$('lock').innerHTML=icon('lock');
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
async function unlock(key,stored=false){
 $('message').textContent='正在打开档案…';
 try{
 if(!window.crypto.subtle)throw Error('请使用 HTTPS 打开网站。');
 if(!stored){
 if(!/^[a-f\d]{64}$/i.test(key))throw Error('需要 64 位阅读密钥，请重新选择密钥文件。');
 key=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 }
 let bytes;
 try{const r=await fetch('/library.bin?ts='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error();bytes=new Uint8Array(await r.arrayBuffer())}catch{throw Error('无法读取档案，请检查网络后重试。')}
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12)).catch(()=>{throw Error('密钥不匹配或档案不完整，请核对后重试。')});
 issues=JSON.parse(new TextDecoder().decode(raw));issue=issues[0];
 list=issues.flatMap(i=>i.articles.map((a,n)=>Object.assign(a,{id:i.date+'-'+n,n,date:i.date,num:i.num,words:a.body.join('').length})));
 enrich();
 if(!stored&&$('remember').checked)await savedKey('set',key).catch(()=>alert('浏览器未能保存密钥，本次仍可阅读。'));
 $('message').textContent='';$('access').hidden=$('seal').hidden=true;
 $('hero').classList.remove('locked');for(let id of ['nav','shelf','lock','lead','edition'])$(id).hidden=false;
 $('note').textContent='私人档案　/　收藏仅保存在当前浏览器';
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
function study(a){
 const g=a.guide;if(!g)return '';
 const labels=fieldLabels[g.kind],canCopy=g.kind==='技能';
 let s='<section class="guide"><div class="guideTop">'+esc(g.kind)+'　/　'+esc(a.slug)+'</div>';
 s+=g.fields.map((v,i)=>'<div class="part"><b>'+labels[i]+'</b><p>'+esc(v)+'</p>'+(canCopy&&i===1?'<button id="copyExample">复制任务示例</button>':'')+'</div>').join('')+'</section>';
 if(g.trial){
  const t=g.trial;
  s+='<section class="evidence"><h3>读懂关键对照</h3><a class="paperRef" href="'+esc(t[1])+'" rel="noreferrer" target="_blank">'+esc(t[0])+' ↗</a><p>'+esc(t[2])+'</p><div class="table"><table>'+t.slice(3,-2).map((r,i)=>{const c=i?'td':'th';return '<tr>'+r.map(v=>'<'+c+'>'+esc(v)+'</'+c+'>').join('')+'</tr>'}).join('')+'</table></div><p>'+esc(t.at(-2))+'</p><div class="caution"><b>结论边界</b> '+esc(t.at(-1))+'</div></section>';
 }else if(['导读','快览'].includes(g.kind))s+='<p class="fine">按论文摘要或已核对片段导读，未做完整实验复核。</p>';
 else s+='<p class="fine">依据项目资料整理，操作为使用建议，未在本机试跑。</p>';
 return s+'<h3 class="subhead">'+({技能:'结合实例看用法',项目:'项目说明',工作流:'案例复盘',工具:'操作细节'}[g.kind]||'方法与延伸')+'</h3>'
}
let chart='daily',topic='',term='',sort='relevance',snapIndex=0;
let following=new Set();try{following=new Set(JSON.parse(get('watch')||'[]'))}catch{}
const num=x=>Number.isFinite(x)?x.toLocaleString('en-US'):'—';
function board(){
 const editions=issues.filter(i=>i.github);
 if(!editions.length){$('board').textContent='本期尚无榜单快照。';return}
 const it=editions[snapIndex]||editions[0],g=it.github;
 const tabs={daily:'日榜',weekly:'周榜',monthly:'月榜',topics:'关键词发现',new:'新项目',watch:'我的追踪'};
 const kw=chart==='topics', watch=chart==='watch',recent=chart==='new';
 const all=new Map();
 for(const group of g.groups)for(const r of group.rows){
  if(!all.has(r.name))all.set(r.name,{...r,tags:[]});
  all.get(r.name).tags.push(group.label);
 }
 const byRepo=gg=>new Map([...Object.values(gg.charts).flat(),...gg.groups.flatMap(x=>x.rows)].map(a=>[a.name,a]));
 const current=byRepo(g);
 let rows=[],help='';
 if(watch){
  for(const name of following){
   const history=editions.slice(snapIndex).map(i=>[i.date,byRepo(i.github).get(name)]).filter(r=>r[1]);
   const [seen,r]=history[0]||['',{}],diff=history.length>1?r.stars-history[1][1].stars:null;
   rows.push({...r,name,seen,history:diff==null?'尚无两期记录':'较 '+history[1][0]+' '+(diff>=0?'+':'')+diff+' ★'});
  }
  help='仅保存在此浏览器。用每日收录的快照对比，未再次收录时显示上次见到的数据。';
 }else if(kw||recent){
  rows=[...all.values()].filter(r=>!topic||r.tags.includes(topic));
  if(recent||sort==='new')rows.sort((a,b)=>b.created.localeCompare(a.created));
  else if(sort==='stars')rows.sort((a,b)=>b.stars-a.stars);
  else rows.sort((a,b)=>Number(!!it.reviews?.[b.name])-Number(!!it.reviews?.[a.name]));
  help='近 30 天创建的公开仓库，每组最多取 15 条。命中词可能只在 README 中，标有“选读”的项目已查看原件。日期按 UTC。';
 }else{
  rows=g.charts[chart].map((o,i)=>({...o,place:i+1}));
  help='保留 GitHub Trending 采集时的顺序。右侧显示所选周期新增星标，累计星标写在项目名下方。';
 }
 const total=rows.length, query=term.trim().toLowerCase();
 if(query)rows=rows.filter(r=>query.split(/\s+/).every(t=>[r.name,r.description,r.language,it.reviews?.[r.name],...(r.tags||[])].join(' ').toLowerCase().includes(t)));
 const drawBtn=(key,id,label,on)=>'<button data-'+key+'="'+esc(id)+'" aria-pressed="'+on+'">'+esc(label)+'</button>';
 const time=new Date(g.time).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false});
 $('board').innerHTML='<div class="boardTitle"><div><div class="eyebrow">GITHUB　 /　'+it.date+'　'+time+' 北京时间</div><h1>开源发现</h1></div><select id="asof" aria-label="榜单日期">'+editions.map((i,k)=>'<option value="'+k+'" '+(k===snapIndex?'selected':'')+'>'+i.date+'</option>').join('')+'</select></div>'+
 '<div class="strip ranking">'+Object.entries(tabs).map(([k,v])=>drawBtn('chart',k,v,chart===k)).join('')+'</div>'+
 ((kw||recent)?'<div class="tabs">'+drawBtn('topic','','全部 '+all.size,!topic)+g.groups.map(o=>drawBtn('topic',o.label,o.label+' '+o.rows.length,topic===o.label)).join('')+'</div>':'')+
 '<div class="rankControls"><label class="search">'+icon('search')+'<input type="search" id="findRepo" aria-label="查找项目" placeholder="项目、技术、语言" value="'+esc(term)+'"></label>'+
 (kw?'<select id="ordering" aria-label="排序">'+[['relevance','选读优先'],['new','最新创建'],['stars','星标最多']].map(([k,v])=>'<option value="'+k+'" '+(sort===k?'selected':'')+'>'+v+'</option>').join('')+'</select>':'')+
 '<span>'+rows.length+' / '+total+' 个项目</span></div><p class="fine">'+help+'</p>'+
 ((kw||recent)?'<details class="queries"><summary>查看  '+g.groups.length+' 组关键词和来源状态</summary>'+g.groups.map(o=>'<a rel="noreferrer" target="_blank" href="https://github.com/search?type=repositories&amp;q='+encodeURIComponent(o.q)+'">'+esc(o.label)+' · '+esc(o.status)+' ↗ <code>'+esc(o.q)+'</code></a>').join('')+'</details>':'')+
 '<div id="rankRows">'+(rows.map((r,index)=>{
 const review=it.reviews?.[r.name],saved=following.has(r.name);
 const meta=[r.language,'★ '+num(r.stars),r.created?'创建 '+r.created:'',r.updated?'推送 '+r.updated:'',r.license&&r.license!=='NOASSERTION'?r.license:'',r.seen?'快照 '+r.seen:'',...(r.tags||[])].filter(Boolean).join('  ·  ');
 return '<section class="project"><div class="position">'+(r.place||String(index+1).padStart(2,'0'))+'</div><div class="repoInfo"><a target="_blank" rel="noreferrer" href="https://github.com/'+esc(r.name)+'">'+esc(r.name)+' ↗</a><div class="fine">'+esc(meta)+'</div>'+
 (review?'<p class="insight"><b>选读</b> '+esc(review)+'</p>':'')+
 (r.description?'<p>'+esc(r.description)+'</p>':review?'':'<p class="fine">仓库未提供简介，请查看原件。</p>')+'</div><div class="rankSide">'+(r.place?'<strong>'+(Number.isFinite(r.gain)?'+'+num(r.gain)+' ★':'—')+'</strong>':watch?'<span>'+esc(r.history)+'</span>':'')+drawBtn('watch',r.name,saved?'已追踪':'＋ 追踪',saved)+'</div></section>'
 }).join('')||'<p class="empty">'+(term?'当前列表没有匹配项。':watch?'在榜单或关键词结果里点「＋ 追踪」即可加入。':'此快照暂无结果，请查看来源状态。')+'</p>')+'</div>';
 $('findRepo').oninput=e=>{if(e.isComposing)return;term=e.target.value;const p=e.target.selectionStart;board();$('findRepo').focus({preventScroll:true});$('findRepo').setSelectionRange(p,p)};
 $('asof').onchange=e=>{snapIndex=+e.target.value;topic='';board()};
 if($('ordering'))$('ordering').onchange=e=>{sort=e.target.value;board()};
}
$('board').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.chart){chart=b.dataset.chart;term='';topic='';sort='relevance';prev='discover/'+chart;history.replaceState(null,'','#'+prev)}
 if(b.hasAttribute('data-topic')){topic=b.dataset.topic;term=''}
 if(b.dataset.watch){const n=b.dataset.watch;if(following.has(n))following.delete(n);else following.add(n);put('watch',JSON.stringify([...following]))}
 board()
};
let toRead=new Set(),libDate='',libTopic='',libQuery='',queued=false;
try{toRead=new Set(JSON.parse(get('queue')||'[]'))}catch{}
function library(){
 const from=issues.filter(i=>i.candidates?.length),unique=new Map();
 for(const i of from)if(!libDate||i.date===libDate)for(const p of i.candidates)if(!unique.has(p.id))unique.set(p.id,{...p,date:i.date});
 const items=[...unique.values()],topics=[...new Set(items.flatMap(p=>p.hits.map(h=>h[0])))];
 $('library').innerHTML='<div class="boardTitle"><div><div class="eyebrow">PAPERS　 /　ARXIV</div><h1>候选论文库</h1></div><select aria-label="收录日期" id="libDate"><option value="">全部日期</option>'+from.map(i=>'<option '+(libDate===i.date?'selected':'')+'>'+i.date+'</option>').join('')+'</select></div>'+
 '<p class="fine">按标题或摘要关键词初筛，未逐篇精读。每期排除已入选正文的论文，跨主题按编号去重。待阅仅保存在此浏览器。</p>'+
 '<div class="rankControls"><label class="search">'+icon('search')+'<input type="search" id="libSearch" aria-label="查找候选论文" placeholder="论文名、主题或编号" value="'+esc(libQuery)+'"></label><select id="libTopic" aria-label="主题"><option value="">全部主题</option>'+topics.map(t=>'<option value="'+esc(t)+'" '+(t===libTopic?'selected':'')+'>'+esc(t)+' · '+items.filter(p=>p.hits.some(h=>h[0]===t)).length+'</option>').join('')+'</select><button id="queueOnly" aria-pressed="'+queued+'">只看待阅</button><span id="libCount"></span></div><div id="libraryRows"></div>';
 function draw(){
  const words=libQuery.trim().toLowerCase().split(/\s+/);
  const rows=items.filter(p=>(!queued||toRead.has(p.id))&&(!libTopic||p.hits.some(h=>h[0]===libTopic))&&words.every(w=>[p.title,p.id,...p.hits.flat()].join(' ').toLowerCase().includes(w)));
  $('libCount').textContent=rows.length+' / '+items.length+' 篇';
  $('libraryRows').innerHTML=rows.map((p,i)=>'<section class="project"><div class="position">'+String(i+1).padStart(2,'0')+'</div><div class="repoInfo"><div class="fine">'+p.date+' 收录　·　arXiv '+esc(p.id)+'</div><a rel="noreferrer" target="_blank" href="https://arxiv.org/abs/'+esc(p.id)+'">'+esc(p.title)+' ↗</a><div class="labels">'+p.hits.map(([label,match])=>'<span>'+esc(label)+' · '+esc(match)+'</span>').join('')+'</div></div><div class="rankSide"><button data-queue="'+esc(p.id)+'" aria-pressed="'+toRead.has(p.id)+'">'+(toRead.has(p.id)?'移出待阅':'＋ 待阅')+'</button></div></section>').join('')||'<p class="empty">'+(queued?'当前范围没有待阅论文。':'没有匹配的候选论文。')+'</p>';
 }
 $('libSearch').oninput=e=>{libQuery=e.target.value;draw()};
 $('libTopic').onchange=e=>{libTopic=e.target.value;draw()};
 $('libDate').onchange=e=>{libDate=e.target.value;libTopic='';library()};
 $('queueOnly').onclick=e=>{queued=!queued;e.target.setAttribute('aria-pressed',queued);draw()};
 $('libraryRows').onclick=e=>{const id=e.target.closest('button')?.dataset.queue;if(!id)return;if(toRead.has(id))toRead.delete(id);else toRead.add(id);put('queue',JSON.stringify([...toRead]));draw()};
 draw()
}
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
function render(){
 const discovering=view==='discover',inLibrary=view==='library';$('library').hidden=!inLibrary;
 $('board').hidden=!discovering;$('shelf').hidden=discovering||inLibrary;
 for(const b of document.querySelectorAll('[data-view]'))b.classList.toggle('current',b.dataset.view===view);
 if(inLibrary){$('hero').hidden=$('edition').hidden=$('coverage').hidden=true;library();return}
 if(discovering){$('hero').hidden=$('edition').hidden=$('coverage').hidden=true;board();return}
 const q=$('query').value.trim().toLowerCase(),first=issue.articles[0],home=view==='latest'&&!q;
 const cover=home&&!kind&&!selected.size&&['all','picks'].includes(scope);
 $('edition').hidden=!home;$('hero').hidden=!cover;
 const count=issue.articles.length,top=issue.articles.filter(a=>a.priority>=0).length;
 $('edition').innerHTML='<span><i></i>第 '+esc(issue.num)+' 期　 /　'+issue.date.replaceAll('-','.')+'　周'+'日一二三四五六'[new Date(issue.date+'T12:00:00').getDay()]+'</span><span>精选 '+top+'　·　共 '+count+' 条</span>';
 $('lead').innerHTML='<div class="eyebrow"><i></i>本期焦点　 /　'+esc(first.tag)+'</div><h1>'+esc(first.title).replace(/^(.{4,8}，)(?=.{4,9}$)/,s=>s+'<br>')+'</h1><p>'+esc(first.summary)+'</p><div class="row"><a class="btn" href="#read/'+first.id+'">阅读专题　→</a>'+save(first)+'</div>';
 document.querySelector('figure').hidden=issue.date!=='2026-12-21';
 $('hero').classList.toggle('noart',issue.date!=='2026-12-21');
 for(const b of document.querySelectorAll('[data-view]'))b.classList.toggle('current',b.dataset.view===view);
 const tiers=['精读','重点解读','快览'];
 const paperCounts=tiers.map(k=>[k,issue.articles.filter(a=>a.guide?.kind===k).length]);
 $('edition').querySelector('span:last-child').title=paperCounts.map(([k,n])=>k+' '+n).join(' · ');
 $('coverage').hidden=!home||!issue.coverage;
 $('coverage').querySelector('p').textContent=issue.coverage||'';
 const base=view==='saved'?list.filter(a=>book.has(a.id)):view==='archive'||q?list:issue.articles;
 const matches=q?base.filter(a=>q.split(/\s+/).every(t=>a.search.includes(t))):base;
 const modes=[['all','全部信息',()=>true],['picks','精选',a=>a.priority>=0],['papers','论文',a=>['精读','重点解读','快览','导读'].includes(a.guide?.kind)],['repos','GitHub',a=>a.tags.includes('GitHub')],['skills','Skills',a=>a.tags.includes('Skills')]];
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
 $('clear').hidden=!selected.size&&!kind&&!q;
 $('count').textContent=archive?issues.length+' 期 · '+list.length+' 条':ordered.length+' 条'+(cover?'（含上方焦点）':'')+(selected.size?' · 同时包含 '+[...selected].join(' + '):' · 可组合选择多个标签');
 if(archive){
 $('feed').innerHTML=issues.map(i=>'<a class="archive" href="#issue/'+i.date+'"><small>'+i.date+'　/　VOL. '+esc(i.num)+'</small><strong>'+esc(i.articles[0].title)+'</strong><span>'+i.articles.length+' 条　→</span></a>').join('');return
 }
 const rows=ordered.filter(a=>!cover||a!==first);
 $('feed').innerHTML=rows.map((a,i)=>'<div class="entry"><a href="#read/'+a.id+'"><span class="no">'+String(i+(cover?2:1)).padStart(2,'0')+'</span><div><div class="meta">'+(a.priority>=0?'<strong>精选</strong>':'')+'<b>'+esc(a.guide?.kind||a.tag)+'</b><span>'+esc(a.source)+'</span><span>'+mins(a)+'</span></div><h3>'+esc(a.title)+'</h3><p>'+esc(a.summary)+'</p><div class="labels">'+a.tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div></div><small>'+(home?esc(a.slug):a.date)+'　↗</small></a>'+save(a)+'</div>').join('')||'<p class="empty">'+(q||selected.size?'没有匹配的文章，试试其他关键词。':view==='saved'?'点文章旁的书签，就能在这里回看。':cover?'本期文章已列在上方。':'本期暂无这类信息。')+'</p>'
}
function refresh(){render();$('shelf').scrollIntoView({block:'start'})}
$('clear').onclick=()=>{$('query').value='';reset();refresh()};
function story(a){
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
 $('article').innerHTML='<small>VOL. '+esc(a.num)+'　 /　'+a.date+'</small><h2 id="headline">'+esc(a.title)+'</h2>'+title(a)+(a.guide?.byline?'<p class="fine byline">'+esc(a.guide.byline)+'</p>':'')+'<p class="abstract">'+esc(a.summary)+'</p>'+study(a)+html+'<h3>原文与资料</h3>'+a.links.filter(l=>l[1].startsWith('https://')).map(([l,u])=>'<a class="src" href="'+esc(u)+'" target="_blank" rel="noreferrer">'+esc(l)+' ↗</a>').join('')+(nxt?'<a class="next" href="#read/'+nxt.id+'">下一篇　'+esc(nxt.title)+' →</a>':'<button class="next" id="end">回到目录 ↑</button>');
 if(a.guide?.kind==='精读'){
  const headings=[...$('article').querySelectorAll('h3:not(.subhead)')];
  const links=document.createElement('details');links.className='chapters';
  links.innerHTML='<summary>章节导航　·　'+headings.length+' 节</summary>'+headings.map((h,i)=>'<button data-chapter="'+i+'">'+String(i+1).padStart(2,'0')+'　'+esc(h.textContent)+'</button>').join('');
  links.onclick=e=>{if(e.target.dataset.chapter){links.open=false;headings[+e.target.dataset.chapter].scrollIntoView({block:'start'})}};
  $('article').querySelector('.abstract').after(links)
 }
 if($('copyExample'))$('copyExample').onclick=async e=>{try{await navigator.clipboard.writeText(a.guide.fields[1]);e.target.textContent='已复制'}catch{e.target.textContent='请长按示例复制'}};
 if($('end'))$('end').onclick=back;
 savedIcon();zoom(0);if(!d.open)d.showModal();d.scrollTop=0;document.body.classList.add('reading')
}
function savedIcon(){$('fav').innerHTML=icon('save',book.has(active.id));$('fav').setAttribute('aria-pressed',book.has(active.id))}
function toggle(id){if(book.has(id))book.delete(id);else book.add(id);put('stars',JSON.stringify([...book]));render();if(active)savedIcon()}
function zoom(n){size=Math.min(23,Math.max(15,size+n));$('article').style.fontSize=size+'px';put('size',size)}
let prev='',ret='';
function route(){
 if(!issues.length)return;
 const hash=location.hash.slice(1),[dest,x]=hash.split('/');
 const a=dest==='read'&&list.find(it=>it.id===x);
 if(a){if(!$('reader').open){ret=prev;if(!$('feed').children.length)render()}story(a);return}
 $('reader').close();active=null;document.body.classList.remove('reading');
 if(prev===hash&&$('feed').children.length&&dest!=='discover'){render();return}
 if(dest==='discover') {chart=['topics','new','watch','monthly','weekly'].includes(x)?x:'daily';term='';topic=''}
 prev=hash;view=['archive','saved','discover','library'].includes(dest)?dest:'latest';
 issue=issues.find(it=>dest==='issue'&&it.date===x)||issues[0];
 reset();$('query').value='';render();scrollTo(0,0)
}
function back(){location.hash=ret||''}
$('close').onclick=back;$('reader').oncancel=e=>{e.preventDefault();back()};
$('reader').onclick=e=>{if(e.target===$('reader')&&(e.clientX<e.target.getBoundingClientRect().left||e.clientX>e.target.getBoundingClientRect().right))back()};
$('larger').onclick=()=>zoom(1);$('smaller').onclick=()=>zoom(-1);$('fav').onclick=()=>toggle(active.id);
window.onhashchange=route;
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-kind')){kind=b.dataset.kind;selected.clear();refresh()}
 if(b.dataset.scope){kind='';scope=b.dataset.scope;selected.clear();refresh()}
 if(b.dataset.tag){const t=b.dataset.tag;if(t==='全部')selected.clear();else if(selected.has(t))selected.delete(t);else selected.add(t);refresh()}
 if(b.dataset.id)toggle(b.dataset.id);
 if(b.dataset.view){snapIndex=0;prev='!';location.hash=b.dataset.view==='latest'?'':b.dataset.view;route()}
});
$('query').oninput=()=>{reset();render();if(!$('query').value)scrollTo(0,0)};
savedKey('get').then(k=>{if(k)unlock(k,true)}).catch(()=>{});
