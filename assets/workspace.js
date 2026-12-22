'use strict';
// The browser persists opaque issue identifiers and UI state. No preference,
// search query or reading history is sent to a server.
const getJSON=(k,f)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??f}catch{return f}};
const loadSet=k=>new Set([getJSON(k,[])].flat().filter(x=>typeof x==='string'));
const chosenIDs=k=>[...k].map(id=>byID.get(id)).filter(Boolean);
const storeSet=(key,set)=>put(key,JSON.stringify([...set]));
const progressMap=new Map(Object.entries(getJSON('readerProgress',{})));
const moreSet=loadSet('moreLike'),lessSet=loadSet('lessLike');
const byID=new Map(),published=new Map(),inboxPapers=new Map(),pathsByTopic=new Map();
const months=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai'});
let homeMode='brief',category='',comparison=[],deskScope='reading';
const progressOf=id=>progressMap.get(id)||{};
const readState=a=>progressOf(a.id).done?'已读':progressOf(a.id).ratio>0?'读至 '+Math.min(99,Math.round(progressOf(a.id).ratio*100))+'%':'';
const dateTime=iso=>new Date(Date.parse(iso)+8*3600000).toISOString().slice(5,16).replace('T',' ');
const external=(label,url,cls='')=>/^https:\/\/[^\s]+$/.test(url)?'<a rel="noreferrer noopener" class="'+cls+'" target="_blank" href="'+esc(url)+'">'+esc(label)+' ↗</a>':'';
const join=(chunks)=>chunks.filter(Boolean).join('');
const go=(a,caption='',section='')=>'<a href="#read/'+a.id+(section?'/'+section:'')+'">'+esc(caption||a.title)+'</a>';
const control=(key,id,label,on=false,css='')=>'<button class="'+css+'" data-'+key+'="'+esc(id)+'" aria-pressed="'+on+'">'+esc(label)+'</button>';
const findTrial=a=>!!a?.guide?.trial;
const isPaper=a=>['精读','重点解读','导读','快览'].includes(a?.guide?.kind);
function indexArchive(){
 const arxiv=u=>u.match(/^https:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?=v\d+|\.pdf|$|[/?#])/i)?.[1];
 for(const i of issues){
  for(const p of i.candidates||[])if(!inboxPapers.has(p.id))inboxPapers.set(p.id,{...p,date:i.date});
  for(const p of i.desk?.paths||[])if(!pathsByTopic.has(p[0]))pathsByTopic.set(p[0],p);
  for(const a of i.articles){
   const d=i.desk;
   byID.set(a.id,a);
   a.lens=d?.lenses?.[a.n];
   a.similar=d?.similar?.[a.n]||[];
   a.subjects=Object.entries(d?.themes||{}).filter(([k,ns])=>ns.includes(a.n)).map(([k])=>k);
   a.paperID=arxiv(a.links?.[0]?.[1]||'');
   if(a.paperID&&isPaper(a)&&!published.has(a.paperID))published.set(a.paperID,a);
   a.search+=' '+[a.lens?.question,a.lens?.test,...(a.lens?.resources||[]).flat(),...(a.lens?.steps||[]).flat()].join(' ').toLowerCase();
  }
 }
}
function saveProgress(a,ratio,done){
 const state=progressOf(a.id);
 progressMap.set(a.id,{ratio:Math.min(1,Math.max(0,ratio)),done:done??state.done??false,at:Date.now()});
 put('readerProgress',JSON.stringify(Object.fromEntries(progressMap)));
}
function recentItems(){
 return list.filter(a=>progressOf(a.id).at).sort((a,b)=>progressOf(b.id).at-progressOf(a.id).at)
}
function recommend(){
 const likes=chosenIDs(moreSet),dislikes=chosenIDs(lessSet);
 if(!likes.length)return [];
 const related=(x,y)=>x.similar.includes(y.id)||y.similar.includes(x.id);
 const bits=(x,y)=>x.subjects.filter(k=>y.subjects.includes(k));
 const score=(a,b)=>Number(related(a,b))*5+bits(a,b).length+(isPaper(a)===isPaper(b)?.3:0);
 const items=[];
 for(const a of list){
  if(lessSet.has(a.id)||moreSet.has(a.id)||progressOf(a.id).done)continue;
  const b=likes.slice().sort((x,y)=>score(a,y)-score(a,x))[0];
  const value=score(a,b)-Math.max(0,...dislikes.map(x=>score(a,x)));
  if(value<1)continue;
  const why=bits(a,b).map(k=>pathsByTopic.get(k)?.[1]).filter(Boolean);
  items.push({a,value,reason:'因为你选择了 '+b.slug+' · '+(related(a,b)?'论文内容相近':why[0]||'方向相近')});
 }
 return items.sort((x,y)=>y.value-x.value||Number(findTrial(y.a))-Number(findTrial(x.a))).slice(0,5);
}
function briefOf(it){
 return it.desk?.brief||it.articles.slice(0,3).map((a,n)=>[n,a.tag,a.title,a.summary,['grid','wave','forest'][n]])
}
function compareHref(a,b){
 return '#compare/'+a.id+'/'+b.id
}
function smallPost(a,info='',withPin=true){
 if(!a)return '';
 return '<div class="miniPost"><a href="#read/'+a.id+'"><span class="fine">'+esc(info||[a.date,a.guide?.kind,readState(a)].filter(Boolean).join('　·　'))+'</span><strong>'+esc(a.title)+'</strong></a>'+(withPin?save(a):'')+'</div>'
}
function overview(it){
 const brief=briefOf(it),d=it.desk,day=months.format(new Date(it.date+'T12:00:00Z'));
 const options=[['brief','3 分钟速览'],['guided','15 分钟选读'],['full','完整日报 '+it.articles.length]];
 const route=d?.route||[];
 $('edition').innerHTML='<div class="dateline"><a href="#archive"><i></i>VOL. '+esc(it.num)+'</a><span>'+day+'</span></div><div class="switch">'+options.filter(([k])=>k!=='guided'||route.length).map(([k,v])=>control('modeview',k,v,k===homeMode)).join('')+'</div>';
 $('lead').hidden=homeMode!=='brief';
 $('hub').hidden=homeMode==='full';
 if(homeMode==='full')return;
 if(homeMode==='brief'){
  $('lead').innerHTML=brief.map(([n,tag,headline,note,art],i)=>{
   const a=it.articles[n],title=i?'h2':'h1';
   return '<a class="coverPiece piece'+i+'" href="#read/'+a.id+'"><div class="artWindow">'+illustrations.plate(art)+'</div><div class="coverCopy"><div class="kicker"><b>0'+(i+1)+'</b>'+esc(tag)+'<span>'+esc(readState(a)||a.guide?.kind||'')+'</span></div><'+title+'>'+esc(headline)+'</'+title+'><p>'+esc(note)+'</p></div></a>'
  }).join('');
 }else{
  $('hub').innerHTML='<div class="readingPath"><div><div class="micro">GUIDED READING</div><h1>这一刻钟，带着问题读</h1><p>直接跳到相应段落。时间为建议分配，按需往回读全文。</p></div><ol>'+route.map(([n,section,t,h])=>'<li><a href="#read/'+it.articles[n].id+'/'+section+'"><span>'+t+' 分钟</span><div><b>'+esc(h)+'</b><small>'+esc(it.articles[n].slug)+'　↗</small></div></a></li>').join('')+'</ol></div>';
  return
 }
 const resume=recentItems().find(a=>readState(a)&&!progressOf(a.id).done);
 const pairing=it.articles.find(a=>a.lens?.see?.some(([id])=>findTrial(byID.get(id))&&byID.get(id).date!==a.date));
 const other=pairing&&byID.get(pairing.lens.see.find(([id])=>findTrial(byID.get(id))&&byID.get(id).date!==pairing.date)[0]);
 const pick=d?.changes?.[0],tip=pick&&d.signals?.rows.find(r=>r.url===pick[0]);
 const promoted=it.articles.filter(a=>a.paperID&&inboxPapers.get(a.paperID)?.date<it.date);
 const hubLink=(href,caption,name,desc)=>'<a class="hubLink" href="'+href+'"><small>'+esc(caption)+'<span>↗</span></small><b>'+esc(name)+'</b><span>'+esc(desc)+'</span></a>';
 $('hub').innerHTML=join([
  resume?'<a class="resume" href="#read/'+resume.id+'"><span>继续阅读　'+readState(resume)+'</span><b>'+esc(resume.title)+'</b><span>→</span></a>':'',
  '<div class="hubGrid">',
  pairing?hubLink(compareHref(pairing,other),'两篇对读',pairing.slug+' × '+other.slug,'并排核对任务、对照与局限'):hubLink('#topics','研究专题','跨期阅读路线','沿问题回看已有证据'),
  tip?hubLink('#discover/activity',pick[1]+'更新 · '+dateTime(tip.at).slice(-5),pick[2],tip.repo):hubLink('#discover','开源发现','GitHub Trending','展开当期项目和关键词'),
  promoted.length?hubLink('#library/published','候选追踪',promoted.length+' 篇进入本期正文','从候选题名直接打开本期解读'):hubLink('#library','待阅论文','查看候选库','题名和命中线索可检索'),'</div>']);
}
function workspace(){
 const host=$('workspace'),archive=list.filter(a=>progressOf(a.id).at),queued=[...inboxPapers.values()].filter(p=>toRead.has(p.id)),saved=list.filter(a=>book.has(a.id));
 const current=recentItems().filter(a=>!progressOf(a.id).done);
 const up=queued.filter(p=>published.has(p.id));
 const events=issues[0].desk?.signals?.rows.filter(r=>[...following].some(n=>n.toLowerCase()===r.repo.toLowerCase()))||[];
 const curated=recommend(),seen=archive.filter(a=>progressOf(a.id).done);
 const tabs=[['reading','继续读 '+current.length],['saved','收藏 '+saved.length],['read','已读 '+seen.length],['profile','兴趣反馈 '+(moreSet.size+lessSet.size)]];
 const rows=deskScope==='saved'?saved:deskScope==='read'?recentItems().filter(a=>progressOf(a.id).done):deskScope==='profile'?[...chosenIDs(moreSet),...chosenIDs(lessSet)]:current;
 const blank=deskScope==='reading'?'阅读后会在这里保留上一处位置。':deskScope==='saved'?'点文章旁的书签即可收藏。':deskScope==='read'?'读到末尾或手动标记后会出现在这里。':'在文章中点「多看类似」或「少看类似」，调整这里的推荐。';
 const panels=['<div class="pageHead"><div class="micro">MY DESK</div><h1>我的工作台</h1><p>阅读记录和偏好留在当前浏览器。换设备可以读同一份日报，进度各自保留。</p></div>',
 '<div class="workGrid"><div><div class="tabbar">'+tabs.map(([id,s])=>control('desk',id,s,id===deskScope)).join('')+'</div><div id="readingList">',
 rows.map(a=>smallPost(a,deskScope==='profile'?moreSet.has(a.id)?'多看类似':'少看类似':'')).join('')||'<p class="blank">'+blank+'<a href="#">去读日报 →</a></p>',
 '</div></div><aside class="rail"><div class="micro">待跟进</div><a href="#library/queue">待阅论文 <strong>'+queued.length+' →</strong></a>',
 up.length?'<small>'+up.length+' 篇已有解读</small>'+up.slice(0,3).map(p=>smallPost(published.get(p.id),'arXiv '+p.id,false)).join(''):'',
 '<a href="#discover/watch">追踪仓库 <strong>'+following.size+' →</strong></a>',
 events.length?'<small>本期活动命中 '+events.length+' 条</small>':'',
 '<a href="#compare">论文对读 <strong>↗</strong></a><a href="#saved" data-view="saved">收藏检索 <strong>↗</strong></a><a href="#archive">全部往期 <strong>'+issues.length+' →</strong></a></aside></div>'];
 panels.push(watchShelf());
 if(curated.length)panels.push('<div class="blockTitle"><h2>按你的反馈推荐</h2><span>已读自动略过</span></div><div class="twoCols">'+curated.map(({a,reason})=>smallPost(a,reason)).join('')+'</div>');
 else panels.push('<div class="blockTitle"><h2>从一个问题开始</h2><a href="#topics">全部专题 →</a></div><div class="twoCols">'+[...pathsByTopic.values()].slice(0,4).map(p=>'<a class="suggest" href="#topics/'+p[0]+'">'+esc(p[2])+' →</a>').join('')+'</div>');
 host.innerHTML=join(panels)
}
function topics(){
 const keys=[...pathsByTopic.keys()];
 const rows=k=>list.filter(a=>a.subjects.includes(k));
 const host=$('workspace');
 if(!pathsByTopic.has(category)){
  const pathCards=[...pathsByTopic.values()].map(([key,name,question,seq],i)=>{
   const a=byID.get(seq[0][0]);
   return '<a class="topicTile" href="#topics/'+key+'"><div class="tileArt">'+illustrations.plate(['junction','grid','wave','cloud','filament','forest'][i%6])+'</div><div><small>0'+(i+1)+'　/　'+rows(key).length+' 条</small><h2>'+esc(name)+'</h2><p>'+esc(question)+'</p><span>'+seq.length+' 步阅读路线　→</span></div></a>'
  });
  host.innerHTML='<div class="pageHead"><div class="micro">RESEARCH TRAILS</div><h1>研究专题</h1><p>跨期追一个问题。先沿着精选路线读，再查同方向的论文、代码和工具。</p></div><div class="topicTiles">'+pathCards.join('')+'</div><a class="resume" href="#compare"><b>选两篇有原始证据的论文，并排读</b><span>→</span></a>';
  return;
 }
 const [key,name,question,seq]=pathsByTopic.get(category);
 const route=seq.filter(([id])=>byID.has(id)),items=rows(key);
 const papers=[...new Set([...route.map(([id])=>byID.get(id)),...items])].filter(findTrial);
 host.innerHTML='<div class="pageHead"><a class="micro" href="#topics">← 全部专题</a><h1>'+esc(name)+'</h1><p>'+esc(question)+'</p></div><div class="workGrid"><div><div class="micro">按问题阅读</div><ol class="track">'+route.map(([id,why],n)=>{
  const a=byID.get(id);
  return '<li><a href="#read/'+id+'"><span>0'+(n+1)+'</span><div><small>'+esc([a.date,a.slug,readState(a)].filter(Boolean).join(' · '))+'</small><b>'+esc(why)+'</b><p>'+esc(a.title)+'</p></div></a></li>'
 }).join('')+'</ol></div><aside class="rail">'+(papers.length>=2?'<a href="'+compareHref(papers[0],papers[1])+'">并排读两篇论文　↗</a>':'')+'<div class="micro">切换专题</div>'+keys.filter(k=>k!==key).map(k=>'<a href="#topics/'+k+'">'+esc(pathsByTopic.get(k)[1])+' →</a>').join('')+'</aside></div><div class="blockTitle"><h2>相关内容</h2><span>按主题匹配 · '+items.length+' 条</span></div><div class="twoCols">'+items.map(a=>smallPost(a)).join('')+'</div>';
}
function availability(a,compact=false){
 const src=a.lens?.resources,repo=a.links.find(l=>/^https:\/\/github.com\/[^/]+\/[^/]+/i.test(l[1]));
 if(!src)return repo?external('附仓库链接 · 可运行性未核',repo[1],'lineRef'):'<p class="fine">本篇未逐项核查代码、权重与数据。</p>';
 return '<div class="'+(compact?'smallResources':'resources')+'">'+src.map(([name,detail,u],i)=>'<div><small>'+['代码','权重','数据'][i]+'</small>'+external(name,u)+(compact?'':'<p>'+esc(detail)+'</p>')+'</div>').join('')+'</div>'
}
function compare(){
 const trials=list.filter(findTrial);
 const first=trials.find(a=>a.id===comparison[0])||trials[0];
 const second=trials.find(a=>a.id===comparison[1]&&a!==first)||trials.find(a=>first?.lens?.see?.some(([id])=>id===a.id)&&a!==first)||trials.find(a=>a!==first);
 const host=$('workspace');
 if(!first||!second){host.innerHTML='<p class="blank">至少需要两篇有实验对照的文章。</p>';return}
 comparison=[first.id,second.id];
 const pair=[first,second],picker=(a,n)=>'<div><small>'+['A','B'][n]+'　·　'+a.date+'</small><select aria-label="对读论文 '+(n+1)+'" id="paper'+n+'">'+trials.map(p=>'<option value="'+p.id+'"'+(a===p?' selected':p===pair[1-n]?' disabled':'')+'>'+esc(p.slug)+'</option>').join('')+'</select></div>';
 const block=(name,f)=>'<section class="comparisonRow"><h3>'+esc(name)+'</h3><div>'+pair.map(a=>'<div>'+f(a,a.guide,a.guide.trial)+'</div>').join('')+'</div></section>';
 host.innerHTML='<div class="pageHead"><a class="micro" href="#topics">← 研究专题</a><h1>论文对读</h1><p>选两篇核过原表的论文。数据集、输入输出或评测口径不同，表里的绝对分数不能直接排高低。</p></div><div class="comparePick">'+pair.map(picker).join('')+'</div>'+
 block('各自在解决什么',a=>'<h4>'+go(a)+'</h4><p>'+esc(a.summary)+'</p>')+
 block('关键机制',(a,g)=>'<p>'+esc(g.fields[1])+'</p>')+
 block('最有用的对照',(a,g,t)=>external(t[0],t[1],'lineRef')+'<p>'+esc(t.at(-2))+'</p>'+go(a,'展开原表 →','evidence'))+
 block('证据边界',(a,g,t)=>'<p>'+esc(t.at(-1))+'</p>')+
 block('复现入口',a=>availability(a,true))+
 block('接着查什么',(a,g)=>'<p>'+esc(a.lens?.test||g.fields[2])+'</p>'+go(a,'回到全文 →'));
 pair.forEach((a,n)=>$('paper'+n).onchange=e=>{
   comparison[n]=e.target.value;history.replaceState(null,'','#compare/'+comparison.join('/'));prev=location.hash.slice(1);compare()
 })
}
function relatedBlock(a){
 const hand=new Map(a.lens?.see||[]);
 const auto=a.similar.filter(id=>!hand.has(id)&&byID.has(id)).slice(0,2);
 const backlinks=list.filter(x=>x.lens?.see?.some(([id])=>id===a.id)&&!hand.has(x.id)&&!auto.includes(x.id)).slice(0,2);
 for(const b of backlinks)hand.set(b.id,'后续文章引用了本篇');
 const refs=[...hand.entries(),...auto.map(id=>[id,'相似论文 · 本地 TF-IDF 与线性 SVM'])].filter(([id])=>byID.has(id));
 if(!refs.length)return '';
 return '<div class="relations"><h3>接着读</h3>'+refs.map(([id,note])=>smallPost(byID.get(id),note,false)).join('')+'</div>'
}
function selections(a){
 const matches=a.subjects.filter(k=>pathsByTopic.has(k));
 const links=matches.map(k=>'<a href="#topics/'+k+'">'+esc(pathsByTopic.get(k)[1])+' ↗</a>').join('');
 return '<div class="feedback">'+control('react','more','多看类似',moreSet.has(a.id))+control('react','less','少看类似',lessSet.has(a.id))+control('react','done',progressOf(a.id).done?'已读 ✓':'标为已读',!!progressOf(a.id).done)+
  (findTrial(a)?'<a href="#compare/'+a.id+'">与另一篇对读</a>':'')+'</div><span class="fine" id="prefHint">反馈只影响本浏览器工作台的推荐，原文都会保留。</span>'+(links?'<div class="subjectLinks">'+links+'</div>':'')
}
function actionFeedback(a,choice){
 if(choice==='done')saveProgress(a,progressOf(a.id).ratio||0,!progressOf(a.id).done);
 else{
  const self=choice==='more'?moreSet:lessSet,other=choice==='more'?lessSet:moreSet;
  other.delete(a.id);if(self.has(a.id))self.delete(a.id);else self.add(a.id);
  storeSet('moreLike',moreSet);storeSet('lessLike',lessSet)
 }
 $('prefPanel').innerHTML=selections(a);
 $('prefHint').textContent=choice==='done'?'已更新阅读状态。':'已更新工作台推荐，再点一次可以取消。'
}
function connections(a){
 const watch=issues.flatMap(i=>(i.desk?.changes||[]).filter(x=>x[4]===a.id).map(x=>[i.date,...x]));
 if(!watch.length)return '';
 return '<section id="connected"><h3>关联仓库的新动向</h3>'+watch.map(([date,url,tag,title,s])=>'<div class="callout"><small>'+date+'　/　'+esc(tag)+'</small>'+external(title,url)+'<p>'+esc(s)+'</p></div>').join('')+'</section>'
}

// Only public, preselected editorial snapshots are compared. The watcher
// keeps its baseline on this device and never sends a watch request.
const wantedItems=new Map(Object.entries(getJSON('resourceWatch',{})));
const fields={weights:'权重',code:'代码',data:'数据'};
function resourceRows(a){
 if(!a.paperID)return [];
 const rows=new Map();
 for(const it of issues){
  const sample=it.desk?.resources;
  if(!sample)continue;
  for(const x of sample.rows.filter(y=>y.id===a.paperID)){
   if(!Object.hasOwn(fields,x.field))continue;
   const stamp=x.time||sample.time;
   const valid=['present','empty','partial'].includes(x.status),token=a.id+'/'+x.field;
   if(!rows.has(token))rows.set(token,{a,token,field:x.field,latest:x,time:stamp});
   const r=rows.get(token);
   if(wantedItems.get(token)===stamp)r.baseline=JSON.stringify([x.status,x.n,x.note]);
   if(!r.good&&valid){r.good=x;r.when=stamp;r.signature=JSON.stringify([x.status,x.n,x.note])}
   else if(r.good&&valid&&r.signature!==JSON.stringify([x.status,x.n,x.note])&&!r.prior)r.prior=x;
  }
 }
 return [...rows.values()]
}
function checkType(r){
 const saved=wantedItems.get(r.token);
 return !r.good?'待核实':r.latest!==r.good?'核查未完成':saved&&r.baseline!==r.signature?'有变化':!saved&&r.prior?'较往期有变化':({partial:'部分可查',empty:'等更新',present:'入口可查'})[r.good.status];
}
function resourceTile(r,desk=false){
 const saved=wantedItems.has(r.token),state=checkType(r),changed=state.includes('变化'),note=(r.good||r.latest).note;
 return '<section class="resourceTile'+(changed?' changed':'')+'"><div class="resourceTitle"><div><b>'+esc(r.a.slug)+' · '+fields[r.field]+'</b><small>'+state+'</small></div></div><p>'+esc(note)+'</p>'+
 (r.latest!==r.good&&r.good?'<p class="fine">最新检查未确认，显示 '+dateTime(r.when)+' 的记录。</p>':'')+
 '<div class="eventTail">'+external(dateTime(r.time)+(r.latest.cached?' 本日缓存':' 核查'),r.latest.url)+
 (desk?go(r.a,'查看解读','sources'):'')+(changed&&saved?control('ack',r.token,'已看变化'):'')+control('monitor',r.token,saved?'取消跟进':(r.good?.status==='empty'||r.good?.status==='partial'?'等'+fields[r.field]:'跟进变化'),saved)+'</div></section>'
}
function watchPanel(a){
 const rows=resourceRows(a);
 return rows.length?'<div class="watchHead"><b>入口追踪</b><a href="#desk">去工作台 →</a></div>'+rows.map(r=>resourceTile(r)).join('')+'<p class="fine">跟随日报核对公开入口，变化显示在本设备工作台。入口状态不代表文件可运行。</p>':''
}
function watchShelf(){
 const all=[...published.values()].flatMap(resourceRows);
 if(!all.length)return '';
 const watched=all.filter(r=>wantedItems.has(r.token)),others=all.filter(r=>!wantedItems.has(r.token));
 const changed=watched.filter(r=>checkType(r)==='有变化').length;
 return '<div id="tracking"><div class="blockTitle"><h2>等代码与权重</h2><span>跟进 '+watched.length+' 项 · '+changed+' 项变化</span></div>'+
 '<p class="fine">每期制作时核对固定公开入口。这里可以选择要跟进的项目，选择只保存在这台设备。</p>'+
 '<div class="twoCols">'+watched.concat(others).map(r=>resourceTile(r,true)).join('')+'</div></div>'
}
function monitorResource(token,ack){
 const row=byID.get(token.split('/')[0]);if(!row)return;
 const item=resourceRows(row).find(r=>r.token===token);if(!item)return;
 if(wantedItems.has(token)&&!ack)wantedItems.delete(token);
 else wantedItems.set(token,item.when||'unknown');
 put('resourceWatch',JSON.stringify(Object.fromEntries(wantedItems)));
 const top=active?$('reader').scrollTop:scrollY;
 if(active){$('watchPanel').innerHTML=watchPanel(row);$('reader').scrollTop=top}
 else{workspace();scrollTo(0,top)}
}
