'use strict';
let chart='daily',topic='',term='',sort='relevance',snapIndex=0,includeMuted=false,freshOnly=false,eventKind='all';
const following=loadSet('watch'),toRead=loadSet('queue');
const num=x=>Number.isFinite(x)?x.toLocaleString('en-US'):'—';
const normRepo=x=>x.toLowerCase();
const watches=name=>[...following].some(n=>normRepo(n)===normRepo(name));
const followBtn=name=>control('watch',name,watches(name)?'已追踪':'＋ 追踪',watches(name));
const boardTabs={daily:'日榜',weekly:'周榜',monthly:'月榜',topics:'关键词发现',new:'新项目',activity:'项目动态',watch:'我的追踪'};
const githubView=()=>issues.filter(i=>i.github);
function groupRows(g){
 const all=new Map();
 for(const group of g?.groups||[])for(const r of group.rows){
  const id=normRepo(r.name);if(!all.has(id))all.set(id,{...r,tags:[]});
  all.get(id).tags.push(group.label)
 }
 return [...all.values()]
}
const mapRows=items=>new Map(items.map((a,i)=>[normRepo(a.name),{...a,place:i+1}]));
const lookupRepo=(it,n)=>[...groupRows(it.github),...Object.values(it.github.charts).flat()].find(r=>normRepo(r.name)===normRepo(n));
const matchesTokens=(str,q)=>q.trim().toLowerCase().split(/\s+/).every(t=>str.toLowerCase().includes(t));
const selectBox=(id,heading,items,current)=>'<select id="'+id+'" aria-label="'+heading+'">'+items.map(([k,v])=>'<option value="'+esc(k)+'" '+(String(k)===String(current)?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';
const kindTitle={commits:'提交',releases:'版本',pulls:'合并'};
function focusedEvent(it,entry){
 const [url,type,title,content,id]=entry,r=it.desk.signals.rows.find(y=>y.url===url),a=byID.get(id);
 if(!r||!a)return '';
 return '<section class="event"><div class="eventLabel"><b>'+esc(type)+'</b> '+esc(r.repo)+'　·　'+dateTime(r.at)+'</div><h3>'+external(title,url)+'</h3><p>'+esc(content)+'</p><div class="eventTail">'+go(a,'回看解读 · '+a.slug)+(r.pull?external('合并请求',r.pull):'')+followBtn(r.repo)+'</div></section>'
}
function activityView(it){
 const d=it.desk,s=d?.signals;
 if(!s)return '<p class="blank">这期没有项目动态快照。榜单和关键词结果仍可查阅。</p>';
 const grouped=[...new Set(s.status.map(x=>x.repo))];
 const chosen=(d.changes||[]).filter(c=>matchesTokens(c.slice(0,4).join(' '),term));
 const kinds=[['all','全部动态'],['releases','版本发布'],['pulls','已合并'],['commits','提交'],['following','追踪中']];
 const selected=s.rows.filter(r=>matchesTokens([r.title,r.repo,kindTitle[r.kind]].join(' '),term)&&(eventKind==='all'||eventKind===r.kind||eventKind==='following'&&watches(r.repo)||eventKind==='pulls'&&r.pull));
 const merged=s.rows.filter(r=>r.pull).length,omitted=s.rawCount-s.rows.length-merged;
 return '<p class="fine">北京时间 '+dateTime(s.since)+' 至 '+dateTime(s.time)+' · 固定追踪 '+grouped.length+' 个公开仓库。提交和合并按源站时间，版本含预发布。未在本机运行这些改动。</p>'+
 '<div class="eventGrid">'+chosen.map(c=>focusedEvent(it,c)).join('')+'</div>'+
 '<details class="queries"><summary>采集范围与缺失 · '+s.status.filter(x=>x.ok).length+' / '+s.status.length+' 次成功'+(s.status.some(x=>x.limited)?' · 部分达到上限':'')+'</summary><p>'+s.rawCount+' 条原始记录，合并 '+merged+' 对同一变更的提交与请求，'+omitted+' 条未通过文本过滤。上限为每个仓库最近 10 个版本、50 个请求、35 次提交。榜单的追踪按钮只在当前设备过滤已收录的内容。</p>'+
 grouped.map(repo=>'<div class="sourceStat"><b>'+esc(repo)+'</b><span>'+s.status.filter(o=>o.repo===repo).map(o=>kindTitle[o.kind]+' '+(o.ok?o.count+(o.limited?'（达上限）':''):'失败')).join(' · ')+'</span></div>').join('')+'</details>'+
 '<div class="tabbar">'+kinds.map(([k,label])=>control('eventkind',k,label,eventKind===k)).join('')+'<span>'+selected.length+' 条</span></div>'+
 '<div id="rankRows">'+(selected.map(r=>'<section class="rawEvent"><div><span class="fine">'+dateTime(r.at)+'　·　'+esc(r.repo)+'　·　'+kindTitle[r.kind]+(r.pull?' / 合并':'')+'</span><div>'+external(r.title,r.url)+(r.pull?'　'+external('PR',r.pull,'lineRef'):'')+'</div></div>'+followBtn(r.repo)+'</section>').join('')||'<p class="blank">所选范围内没有记录。可在上方查看覆盖范围。</p>')+'</div>';
}
function drawRank(it,editions){
 const g=it.github,prevIssue=editions[snapIndex+1],old=prevIssue?.github;
 const kw=['topics','new'].includes(chart),watch=chart==='watch';
 const groups=groupRows(g),previousGroups=groupRows(old);
 const fromGroup=(r)=>!topic||r.tags.includes(topic);
 const muted=it.desk?.muted||{};
 let help='',rows=[],data='',partial=false;
 if(watch){
  for(const name of following){
   const hits=editions.slice(snapIndex).map(i=>[i.date,lookupRepo(i,name)]).filter(r=>r[1]);
   const [seen,r]=hits[0]||['',{}];
   const diff=hits.length>1&&Number.isFinite(r.stars)&&Number.isFinite(hits[1][1].stars)?r.stars-hits[1][1].stars:null;
   const found=it.desk?.signals?.rows.filter(s=>normRepo(s.repo)===normRepo(name))||[];
   rows.push({...r,name,seen,events:found,history:diff==null?'没有两期星标数据':'较 '+hits[1][0]+' '+(diff>=0?'+':'')+num(diff)+' ★'});
  }
  help='只在此浏览器保存。星标变化来自两次实际收录，不代表代码更新。未进入本期榜单的项目显示最近记录。只有动态采集范围内的仓库才有提交和版本。';
 }else{
  rows=kw?groups.filter(fromGroup):g.charts[chart].map((r,index)=>({...r,place:index+1}));
  const earlier=kw?previousGroups.filter(fromGroup):old?.charts[chart]||[],past=mapRows(earlier);
  const ready=!!old&&(kw?old.groups.some(c=>(!topic||c.label===topic)&&c.status!=='读取失败'):earlier.length>0);
  partial=kw?[g,old].filter(Boolean).some(x=>x.groups.some(c=>(!topic||topic===c.label)&&c.status!=='可用')):[g,old].filter(Boolean).some(x=>x.chartStatus?.[chart]&&x.chartStatus[chart]!=='可用');
  rows=rows.map(r=>{
   const last=past.get(normRepo(r.name));
   const move=last&&!kw?last.place-r.place:0;
   const state=!ready?'':!last?'本期新见':move>0?'↑ '+move:move<0?'↓ '+(-move):kw?'上期也有':'名次不变';
   return {...r,fresh:ready&&!last,move,state}
  });
  const total=rows.length,overlap=rows.filter(x=>past.has(normRepo(x.name))).length;
  const mutedCount=kw?rows.filter(r=>muted[r.name]).length:0;
  if(kw){
   data+='<div class="tabs topics">'+control('topic','','全部 '+groups.length,!topic)+g.groups.map(o=>control('topic',o.label,o.label+' '+o.rows.length,topic===o.label)).join('')+'</div>';
   if(!includeMuted)rows=rows.filter(r=>!muted[r.name]);
   if(chart==='new'||sort==='new')rows.sort((a,b)=>(b.created||'').localeCompare(a.created||''));
   else if(sort==='stars')rows.sort((a,b)=>b.stars-a.stars);
   else rows.sort((a,b)=>Number(!!it.reviews?.[b.name])-Number(!!it.reviews?.[a.name])||Number(b.fresh)-Number(a.fresh));
   help='近 30 天创建，每组最多 15 条。日期按 UTC，命中词也可能只出现在 README。新见只比较相邻两期同一范围，和仓库创建日期分开看。';
  }else help='按 GitHub Trending 当时的名次排列。右侧为榜单周期内新增星标，项目下方为累计星标。新见仅指上期同榜未出现。';
  data+='<div class="snapshot"><div><b>'+total+'</b> '+(kw?'去重项目':'上榜项目')+'</div>'+(ready?'<div><b>'+overlap+'</b> 上期也有</div><div><b>'+(total-overlap)+'</b> 本期新见</div><small>对比 '+prevIssue.date+'</small>':'<small>暂无可比上期</small>')+'</div>';
  data+='<div class="tabbar">'+(ready?control('fresh','1','只看新见',freshOnly):'')+(mutedCount?control('noise','1',(includeMuted?'收起':'显示')+'已折叠 '+mutedCount+' 项',includeMuted):'')+(kw?selectBox('ordering','排序',[['relevance','选读优先'],['new','最新创建'],['stars','星标最多']],chart==='new'?'new':sort):'')+'</div>';
  if(ready&&freshOnly)rows=rows.filter(r=>r.fresh);
 }
 const total=rows.length;
 if(term.trim())rows=rows.filter(r=>matchesTokens([r.name,r.description,r.language,it.reviews?.[r.name],...(r.tags||[])].join(' '),term));
 data+='<p class="fine">'+rows.length+' / '+total+' 个项目　'+help+(partial?' 部分来源有缺失或使用当日缓存，差异仅供核对。':'')+'</p>';
 if(kw)data+='<details class="queries"><summary>查看 '+g.groups.length+' 组关键词和来源状态</summary>'+g.groups.map(o=>'<a rel="noreferrer" target="_blank" href="https://github.com/search?type=repositories&amp;q='+encodeURIComponent(o.q)+'">'+esc(o.label)+' · '+esc(o.status)+' ↗ <code>'+esc(o.q)+'</code></a>').join('')+'</details>';
 data+='<div id="rankRows">'+(rows.map((r,k)=>{
  const review=it.reviews?.[r.name];
  const info=[r.language,Number.isFinite(r.stars)?'★ '+num(r.stars):'',r.created?'创建 '+r.created:'',r.updated?'推送 '+r.updated:'',r.license&&r.license!=='NOASSERTION'?r.license:'',r.seen?'快照 '+r.seen:'',...(r.tags||[])].filter(Boolean).join(' · ');
  return '<section class="project"><div class="position">'+(r.place||String(k+1).padStart(2,'0'))+'</div><div class="repoInfo">'+external(r.name,'https://github.com/'+r.name)+(r.state?'<small class="flag'+(r.fresh?' fresh':'')+'">'+r.state+'</small>':'')+
   '<div class="fine">'+esc(info)+'</div>'+(review?'<p class="insight"><b>选读</b> '+esc(review)+'</p>':'')+
   (kw&&muted[r.name]?'<div class="fine">折叠原因 · '+esc(muted[r.name])+'</div>':'')+(r.description?'<p>'+esc(r.description)+'</p>':'')+
   (r.events?.length?'<p class="insight">本期收录 '+r.events.length+' 条动态　'+external(r.events[0].title,r.events[0].url)+'</p>':'')+
   '</div><div class="rankSide">'+(r.place?'<strong>'+(Number.isFinite(r.gain)?'+'+num(r.gain)+' ★':'—')+'</strong>':watch?'<span>'+esc(r.history)+'</span>':'')+followBtn(r.name)+'</div></section>'
 }).join('')||'<p class="blank">'+(term?'当前范围没有匹配项。':watch?'在榜单或动态上点「＋ 追踪」即可加入。':freshOnly?'本期这个范围没有新见项目。':'此范围暂无结果，请查看来源状态。')+'</p>')+'</div>';
 return data;
}
function clearBoardFilters(){
 term='';topic='';sort='relevance';includeMuted=freshOnly=false;eventKind='all'
}
function board(){
 const editions=githubView(),it=editions[snapIndex]||editions[0];if(!it){$('board').textContent='本期没有榜单快照。';return}
 const g=it.github,at=chart==='activity'&&it.desk?.signals?.time||g.time;
 $('board').innerHTML='<div class="boardTitle"><div><div class="micro">GITHUB　/　'+it.date+'　'+dateTime(at).slice(-5)+' 北京时间</div><h1>开源发现</h1></div>'+selectBox('asof','榜单日期',editions.map((i,k)=>[k,i.date]),snapIndex)+'</div>'+
 '<div class="strip ranking">'+Object.entries(boardTabs).map(([k,v])=>control('chart',k,v,chart===k)).join('')+'</div>'+
 '<div class="rankControls"><label class="search">'+icon('search')+'<input type="search" id="findRepo" aria-label="查找项目" placeholder="查项目、语言或动态" value="'+esc(term)+'"></label></div><div id="drawArea"></div>';
 $('findRepo').oninput=e=>{term=e.target.value;refreshBoard()};
 $('asof').onchange=e=>{snapIndex=+e.target.value;clearBoardFilters();board()};
 refreshBoard()
}
function refreshBoard(){
 const editions=githubView(),it=editions[snapIndex]||editions[0];
 const x=$('drawArea').querySelector('.tabs')?.scrollLeft||0;
 $('drawArea').innerHTML=chart==='activity'?activityView(it):drawRank(it,editions);
 const topics=$('drawArea').querySelector('.tabs');if(topics)topics.scrollLeft=x;
 if($('ordering'))$('ordering').onchange=e=>{
  sort=e.target.value;if(chart==='new'&&sort!=='new'){chart='topics';prev='discover/topics';history.replaceState(null,'','#'+prev);board()}else refreshBoard()
 };
}
function boardClick(b){
 const key=b.dataset;
 if(key.chart){chart=key.chart;clearBoardFilters();prev='discover/'+chart;history.replaceState(null,'','#'+prev);board();return}
 if(key.topic!==undefined){topic=key.topic;freshOnly=false;includeMuted=false;term='';$('findRepo').value=''}
 if(key.watch){
  if(watches(key.watch)){for(const n of following)if(normRepo(n)===normRepo(key.watch))following.delete(n)}
  else following.add(key.watch);storeSet('watch',following);
 }
 if(key.eventkind)eventKind=key.eventkind;
 if(key.fresh)freshOnly=!freshOnly;
 if(key.noise)includeMuted=!includeMuted;
 refreshBoard();
}
let libDate='',libTopic='',libQuery='',libScope='all';
function library(){
 const from=issues.filter(i=>i.candidates?.length),unique=new Map();
 for(const i of from)if(!libDate||i.date===libDate)for(const p of i.candidates)if(!unique.has(p.id))unique.set(p.id,{...p,date:i.date});
 const items=[...unique.values()],topics=[...new Set(items.flatMap(p=>p.hits.map(h=>h[0])))];
 $('library').innerHTML='<div class="boardTitle"><div><div class="micro">PAPERS　/　ARXIV</div><h1>候选论文库</h1></div>'+
 selectBox('libDate','收录日期',[['','全部日期'],...from.map(i=>[i.date,i.date])],libDate)+'</div>'+
 '<p class="fine">保留原始收录日期，按 arXiv 编号关联后续解读。初筛由题名或摘要命中，不等于阅读全文。待阅只留在这个浏览器。</p><div class="tabbar" id="libraryTabs"></div>'+
 '<div class="rankControls"><label class="search">'+icon('search')+'<input type="search" id="libSearch" aria-label="查找候选论文" placeholder="题名、主题、编号或解读" value="'+esc(libQuery)+'"></label>'+
 selectBox('libTopic','主题',[['','全部主题'],...topics.map(t=>[t,t+' · '+items.filter(p=>p.hits.some(h=>h[0]===t)).length])],libTopic)+'<span id="libCount"></span></div><div id="libraryRows"></div>';
 function draw(){
  const exists=p=>published.has(p.id),queued=p=>toRead.has(p.id);
  const filters=[['all','全部',()=>true],['published','已有解读',exists],['pending','仅候选',p=>!exists(p)],['queue','待阅',queued]];
  $('libraryTabs').innerHTML=filters.map(([id,name,fn])=>control('lib',id,name+' '+items.filter(fn).length,id===libScope)).join('');
  $('libraryTabs').querySelector('[data-lib=queue]').id='queueOnly';
  const use=filters.find(f=>f[0]===libScope)[2];
  const rows=items.filter(p=>use(p)&&(!libTopic||p.hits.some(h=>h[0]===libTopic))&&matchesTokens([p.title,p.id,...p.hits.flat(),published.get(p.id)?.slug,published.get(p.id)?.title].join(' '),libQuery)).sort((a,b)=>Number(queued(b))-Number(queued(a))||Number(exists(b))-Number(exists(a)));
  $('libCount').textContent=rows.length+' / '+items.length+' 篇';
  $('libraryRows').innerHTML=rows.map((p,i)=>{
   const a=published.get(p.id);
   return '<section class="project"><div class="position">'+String(i+1).padStart(2,'0')+'</div><div class="repoInfo"><div class="fine">'+p.date+' 收录　·　arXiv '+esc(p.id)+'</div>'+external(p.title,'https://arxiv.org/abs/'+p.id)+
   (a?'<a class="promoted" href="#read/'+a.id+'"><b>'+a.date+'　'+esc(a.guide?.kind||'解读')+'</b><span>'+esc(a.title)+' →</span></a>':'')+
   '<div class="labels">'+p.hits.map(([label,m])=>'<span>'+esc(label)+' · '+esc(m)+'</span>').join('')+'</div></div><div class="rankSide">'+control('queue',p.id,queued(p)?'移出待阅':'＋ 待阅',queued(p))+'</div></section>'
  }).join('')||'<p class="blank">'+(libScope==='queue'?'当前范围没有待阅论文。':'没有匹配的候选论文。')+'</p>';
 }
 $('libSearch').oninput=e=>{libQuery=e.target.value;draw()};
 $('libTopic').onchange=e=>{libTopic=e.target.value;draw()};
 $('libDate').onchange=e=>{libDate=e.target.value;libTopic='';library()};
 $('libraryTabs').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  libScope=b.dataset.lib;prev='library/'+libScope;history.replaceState(null,'','#'+prev);draw()
 };
 $('libraryRows').onclick=e=>{
  const id=e.target.closest('button')?.dataset.queue;if(!id)return;
  if(toRead.has(id))toRead.delete(id);else toRead.add(id);storeSet('queue',toRead);draw()
 };
 draw()
}
