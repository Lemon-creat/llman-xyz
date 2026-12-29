/* Icons: ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2023 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2025.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The MIT License (MIT) (for portions derived from Feather)

Copyright (c) 2013-2023 Cole Bemis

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
async function showStudio(issues,pack,openAsset,lockDevice,client){
const dictionary=pack.dictionary;
const latest=issues[0],stamp=latest.date,initial=stamp===dictionary[0];
const storyID=(date,n)=>date===dictionary[0]?n:date===dictionary[1]?100+n:Number(date.replaceAll('-',''))*1000+n;
const byRef=ref=>storyID(ref.slice(0,10),Number(ref.slice(11)));
const {rows}=client.index,loaded=new Map([[stamp,Promise.resolve(latest)]]);
const byDate=d=>rows.find(r=>r.date===d);
const dateOf=id=>rows.find(r=>Number(id)>=storyID(r.date,0)&&Number(id)<storyID(r.date,r.count))?.date;
const papers=[],candidates=[],coverage=[],figs=Object.create(null),{svg}=pack;
const media=Object.assign(Object.create(null),pack.media);
function attach(i){
 const ix=rows.findIndex(r=>r.date===i.date);
 if(ix)issues.push(i);
 issues.sort((a,b)=>b.date.localeCompare(a.date));
 coverage.push(i.coverage);
 i.articles.forEach((a,n)=>{
  const k=i.notes[a.slug],l=i.desk?.lenses?.[n],figures=i.figures?.[n];
  if(figures)Object.assign(media,figures.assets);
  papers.push({...a,n,id:storyID(i.date,n),uid:i.date+'-'+n,date:i.date,issue:ix,
   tags:[...new Set([a.tag,...(a.labels||i.facets?.[a.slug]||[])])],author:k.byline,kind:k.kind,
   fields:k.fields,trial:k.trial,lens:l,figures,resources:l?.resources,ask:l?.ask,test:l?.test,
   near:i.desk?.similar?.[n]?.map(byRef),areas:Object.keys(i.desk?.themes||{}).filter(t=>i.desk.themes[t].includes(n))});
 });
 papers.sort((a,b)=>a.issue-b.issue||a.n-b.n);
 candidates.push(...i.candidates.map(p=>({...p,date:i.date})));
 candidates.sort((a,b)=>b.date.localeCompare(a.date));
}
attach(latest);
const today=papers.slice();
function ensureIssue(date){
 const row=byDate(date);
 if(!row)return;
 if(!loaded.has(date))loaded.set(date,client.load(row).then(i=>{
  attach(i);
  for(const a of papers.filter(a=>a.date===date)){
   if(isPaper(a)&&arxiv(a))lookup.set(arxiv(a),a);
   for(const [,u] of a.links)paperByURL.set(u,a);
  }
  return i;
 }).catch(e=>{loaded.delete(date);throw e}));
 return loaded.get(date);
}
const ensureAllIssues=()=>Promise.all(rows.map(r=>ensureIssue(r.date)));
let discovery={items:[]},fetching;
async function ensureDiscovery(){
 if(!fetching)fetching=client.snapshot().then(data=>initial&&data.missing?openAsset(media[dictionary[2]]):data)
  .then(data=>{discovery=data;sourceItems=data.items}).catch(e=>{fetching=null;throw e});
 await fetching;
}
async function prepare(v,k){
 if(v==='issue')await ensureIssue(k);
 if(v==='sources')await ensureDiscovery();
 if(v==='github')await Promise.all(changes.map(c=>ensureIssue(dateOf(c.ref))));
 if(['library','topic','saved','compare'].includes(v))await ensureAllIssues();
 if(v==='paper'&&/^\d+$/.test(k)){
  const date=dateOf(k);
  await ensureIssue(date);
  const a=get(k);
  if(!a)return;
  const need=new Set([...(a.near||[]).map(dateOf),...(a.lens?.see||[]).map(([id])=>id.slice(0,10)),
   ...rows.filter(r=>r.date>date).map(r=>r.date)]);
  await Promise.all([...need].map(ensureIssue));
 }
}
const changes=(latest.desk?.changes||[]).map(([url,kind,title,body,id])=>({...latest.desk.signals?.rows?.find(r=>r.url===url),url,kind,title,body,ref:byRef(id)}));
const charts=latest.github.charts;
const projects=latest.github.groups.map(({label,rows})=>({label,rows:rows.filter(r=>!latest.desk?.muted?.[r.name])}));
const dateName=d=>{
 const [,month,day]=d.split('-');
 const weekday=new Intl.DateTimeFormat('zh-CN',{weekday:'long',timeZone:'Asia/Shanghai'}).format(new Date(d+'T04:00:00Z'));
 return Number(month)+dictionary[3]+Number(day)+dictionary[4]+weekday;
};
const issueLabel=i=>i.date+'　/　VOL. '+i.num;

const storeJSON=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
const mapIDs=vals=>vals.filter(k=>typeof k==='string'&&byDate(k.slice(0,10))).map(byRef).filter(n=>dateOf(n));
const figPromises=new Map();
function drawImgs(root){
 root.querySelectorAll('img[data-fig]').forEach(async im=>{
  if(im.src)return;
  const name=im.dataset.fig;
  if(figs[name]){im.src='data:image/jpeg;base64,'+figs[name];return}
  const ref=media[name];if(!ref)return;
  if(!figPromises.has(ref))figPromises.set(ref,openAsset(ref).then(data=>Object.assign(figs,data)));
  try{await figPromises.get(ref);if(figs[name])im.src='data:image/jpeg;base64,'+figs[name]}
  catch{figPromises.delete(ref);im.alt=dictionary[5];toast(dictionary[6])}
 });
}
function editionHome(){
 const rows=latest.desk?.brief||[],primary=today[rows[0]?.[0]??0];
 const extras=rows.length?rows.slice(1,3).map(r=>today[r[0]]):today.slice(1,3);
 const skill=today.find(a=>a.kind===dictionary[7]);
 return head(dateName(stamp),issueLabel(latest)+dictionary[8]+today.filter(isPaper).length+dictionary[9]+today.filter(a=>!isPaper(a)).length+dictionary[10],tabs())+
 '<div class="layout"><div class="maincol"><section class="hero"><div class="heroPhoto dailyArt">'+(primary.figures?'<button class="heroZoom" data-cmd="fig:'+primary.figures.hero+'">'+rawImg(primary.figures.hero,primary.slug)+dictionary[11]+primary.figures.hero+dictionary[12]:illustrations.plate(rows[0]?.[4]||'junction')+dictionary[13])+'</div><div class="heroText"><div class="eyeline"><b>'+I('scan-eye',14)+dictionary[14]+safe(rows[0]?.[1]||primary.tag)+readBadge(primary)+mark(primary.id)+'</div><a href="#paper/'+primary.id+'"><h2>'+safe(rows[0]?.[2]||primary.title)+'</h2></a><div class="slug">'+safe(primary.slug)+'</div><p>'+safe(rows[0]?.[3]||primary.summary)+'</p><div class="actions"><a class="primary" href="#paper/'+primary.id+dictionary[15]+(primary.figures?'<a class="quiet" href="#paper/'+primary.id+dictionary[16]:ex(pdf(primary),dictionary[17],'quiet'))+'</div></div></section>'+
 '<section class="picks">'+heading(dictionary[18],'',dictionary[19])+extras.filter(Boolean).map(a=>feedrow(a)).join('')+'</section>'+
 (skill?'<a href="#paper/'+skill.id+'" class="skill"><b>'+I('scan-line',21)+dictionary[20]+safe(skill.slug)+'</small><strong>'+safe(skill.title)+'</strong></div>'+I('arrow-right')+'</a>':'')+
 dictionary[21]+timeline()+hot()+'</aside></div>'
}
function editionPath(){
 return head(dictionary[22],issueLabel(latest),tabs())+'<div class="layout"><section class="maincol panel path">'+(latest.desk?.route||[]).map(([n,section,m,t],i)=>'<a href="#paper/'+today[n].id+'/'+section+'"><strong>'+m+dictionary[23]+(i+1)+'　'+safe(today[n].slug)+'</small><h3>'+safe(t)+'</h3></div>'+I('arrow-right')+'</a>').join('')+'</section><aside class="rail">'+timeline()+'</aside></div>'
}
function archive(){
 return head(dictionary[24],dictionary[25])+'<div class="panel archive">'+rows.map((i,ix)=>'<a href="#'+(ix?'issue/'+i.date:'home')+'"><small>'+issueLabel(i)+'</small><h3>'+safe(i.title)+'</h3><span>'+i.count+dictionary[26]).join('')+'</div>'
}
function timeline(){
 if(!changes.length)return '<section class="panel">'+heading(dictionary[27],'radar')+dictionary[28];
 return '<section class="panel">'+heading(dictionary[29],'radar',dictionary[30]+I('chevron-right',14)+'</a>')+
 '<div class="timeline">'+changes.slice(0,3).map(x=>'<a href="#paper/'+x.ref+(x.kind===dictionary[31]?'/resources':'')+'"><div><b>'+safe(x.repo?.split('/')[1]||get(x.ref)?.slug||x.kind)+'</b><time>'+(Number.isFinite(Date.parse(x.at))?new Date(Date.parse(x.at)+28800000).toISOString().slice(11,16):'')+'</time></div><p>'+safe(x.title)+'</p></a>').join('')+'</div></section>'
}
function persist(){
 try{
 const {saves,queue,dark,...feeds}=prefs;
 localStorage.setItem('llman-feed-preferences',JSON.stringify(feeds));
 localStorage.setItem('stars',JSON.stringify(saves.map(id=>dateOf(id)+'-'+(id-storyID(dateOf(id),0)))));
 localStorage.setItem('queue',JSON.stringify(queue));
 localStorage.setItem('theme',dark?'dark':'light')
 }catch{toast(dictionary[32])}
}

'use strict';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app'),pop=$('#pop');
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=(k,z=18)=>'<svg width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg[k]+'</svg>';
const iconBtn=(cmd,label,name,opt='')=>'<button data-cmd="'+cmd+'" class="icon '+opt+'" aria-label="'+label+'" title="'+label+'">'+I(name)+'</button>';
const ex=(u,t,cls='')=>u?.startsWith(dictionary[33])?'<a class="'+cls+'" target="_blank" rel="noreferrer noopener" href="'+safe(u)+'">'+t+' '+I('arrow-up-right',14)+'</a>':'';
const rawImg=(id,alt=dictionary[34])=>'<img alt="'+safe(alt)+'" data-fig="'+id+'">';

const get=id=>papers.find(a=>a.id===Number(id));
const issueId=a=>a.issue,when=a=>a.date.slice(5).replace('-','.');
const isPaper=a=>[dictionary[35],dictionary[36],dictionary[37],dictionary[38]].includes(a.kind);
const arxiv=a=>a.links[0][1].match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d+)/)?.[1];
const pdf=(a,num=1)=>{
 const url=a.links.find(([,u])=>/arxiv\.org\/pdf\//.test(u))?.[1]||a.links[0][1];
 return /arxiv\.org\/(?:abs|pdf)\//.test(url)?url.split('#')[0].replace('/abs/','/pdf/')+'#page='+num:url;
};
const lookup=new Map(papers.filter(isPaper).filter(arxiv).map(a=>[arxiv(a),a]));
let prefs={boost:[],skip:[],later:[],recent:[],...storeJSON('llman-feed-preferences',{}),saves:mapIDs(storeJSON('stars',[])),queue:storeJSON('queue',[]),dark:localStorage.getItem('theme')==='dark'};

function mark(id){return iconBtn('save:'+id,prefs.saves.includes(id)?dictionary[39]:dictionary[40],'bookmark',prefs.saves.includes(id)?'marked':'')}
let timer;function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('show'),1700)}
let view='',key='',part='',period='daily',scope='all',sub='all',curRepo='',big=false,positions=new Map(),lastHome='',articleOrigin='',paperSection='',q='',page=1;
const lanes=[['earth',dictionary[41],'#0891b2'],['roads',dictionary[42],'#3674e9'],['gen',dictionary[43],'#9563e5'],['control',dictionary[44],'#bf70ad'],['shape',dictionary[45],'#10a389'],['transfer',dictionary[46],'#df7c36'],['tools',dictionary[47],'#d05683']];
const features={
0:{title:dictionary[48],heading:dictionary[49],name:dictionary[50],label:dictionary[51],subtitle:dictionary[52],authors:'Zhengyang Wei · Renzhi Jing · Yiyi He · Jenny Suckale',field:dictionary[53],pages:[1,2,5,7,11,12,33,34],prefix:'lg',ref:12,method:5,table:'t3',media:'city',figure:11,diagram:'method',insight:dictionary[54],caution:dictionary[55]},
1:{title:dictionary[56],name:dictionary[57],label:dictionary[58],subtitle:dictionary[59],authors:dictionary[60],field:dictionary[61],pages:[1,3,6,7,8],prefix:'pp',ref:6,method:3,table:'pt',media:'pp',figure:7,diagram:'pm',insight:dictionary[62],caution:dictionary[63]},
2:{title:dictionary[64],name:dictionary[65],label:dictionary[66],subtitle:dictionary[67],authors:dictionary[68],field:dictionary[69],pages:[1,4,5,8],prefix:'od',ref:8,method:4,table:'ft',media:'forest',figure:1,diagram:'fm',insight:dictionary[70],caution:dictionary[71]}
};
const thumb={1:'bird',2:'fire',3:'dt'};
const modes=[['home',dictionary[72],'panels-top-left'],['all',dictionary[73],'newspaper'],['sources',dictionary[27],'radar'],['library',dictionary[74],'library-big'],['github',dictionary[75],'github'],['saved',dictionary[76],'bookmark']];
function brand(){return dictionary[77]}
function side(){
return '<aside id="side">'+brand()+dictionary[78]+modes.map(([k,t,i])=>'<a href="#'+k+'" class="'+(view===k?'active':'')+'" title="'+t+'">'+I(i)+'<span>'+t+'</span>'+(k==='home'?'<b class="liveDot"></b>':k==='library'||k==='saved'?'<small>'+(k==='library'?candidates.length:prefs.saves.length)+'</small>':'')+'</a>').join('')+dictionary[79]+lanes.map(([k,t,c])=>'<a href="#topic/'+k+'" class="'+(view==='topic'&&key===k?'active':'')+'" title="'+t+'"><b style="--dot:'+c+'"></b><span>'+t+'</span></a>').join('')+dictionary[80]+I('panels-top-left')+dictionary[81]+I('history')+dictionary[82]+I('info')+dictionary[83]
}
const sectionName=()=>view==='compare'?dictionary[84]:modes.find(([k])=>k===view)?.[1]||({paper:dictionary[85],topic:lanes.find(([k])=>k===key)?.[1],archive:dictionary[24],issue:dictionary[86],quick:dictionary[22]})[view]||dictionary[87];
function chrome(){
return '<header><div class="topLeft">'+iconBtn('menu',dictionary[88],'menu','mob')+(view==='paper'?'<button class="back" data-cmd="back">'+I('arrow-left')+dictionary[89]+safe(get(key).slug)+'</span>':dictionary[90]+safe(sectionName())+'</strong>')+dictionary[91]+I('search',16)+dictionary[92]+iconBtn('theme',dictionary[93],prefs.dark?'sun':'moon')+iconBtn('calendar',dictionary[94],'calendar-days')+iconBtn('lock',dictionary[95],'lock-keyhole')+'</div></header>'
}
function tabs(){
return '<div class="segments">'+[['home',dictionary[96]],['quick',dictionary[22]],['all',dictionary[97]+today.length]].map(([k,t])=>'<a href="#'+k+'" class="'+(view===k?'on':'')+'">'+t+'</a>').join('')+'</div>'}
function head(title,sub,actions=''){return '<div class="head"><div><h1>'+safe(title)+'</h1><div class="subtitle">'+sub+'</div></div>'+actions+'</div>'}
function slider(index=0){
 let f=index===0?'':'2';return '<div class="slider" style="--pos:45%"><div class="under">'+rawImg('pred'+f,dictionary[98])+'</div><div class="above">'+rawImg('raw'+f,dictionary[99])+dictionary[100]+I('chevrons-left-right',19)+dictionary[101]
}
function hero(){
 const f=features[0];
 return '<section class="hero"><div class="heroPhoto">'+slider()+dictionary[102]+I('expand',14)+dictionary[103]+I('scan-eye',14)+dictionary[104]+mark(0)+'</div><a href="#paper/0"><h2>'+f.title+dictionary[105]+f.subtitle+'</p><div class="actions"><a class="primary" href="#paper/0">'+I('book-open-text',16)+dictionary[106]+I('chart-no-axes-column',16)+dictionary[107]
}
function heading(t,icon='',r=''){return '<div class="secHead"><h2>'+(icon?I(icon,19):'')+t+'</h2>'+r+'</div>'}
function feedrow(a,alt=false){
 const image=a.figures?.thumb||thumb[a.id],f=features[a.id],title=alt&&f?f.title:a.title;
 return '<article class="feedrow">'+(image?'<a href="#paper/'+a.id+'" class="thumb">'+rawImg(image,a.slug+dictionary[108])+'</a>':'')+
 '<div class="rowCopy"><div class="by"><b>'+safe(a.kind)+'</b>'+readBadge(a)+'<em></em>'+safe(f?.label||a.tags.filter(t=>t!==dictionary[109]).slice(0,2).join(' · '))+'<em></em><span>'+safe(a.slug)+'</span></div><a href="#paper/'+a.id+'"><h3>'+safe(title)+'</h3></a><p>'+safe(alt&&f?f.subtitle:a.summary)+'</p></div>'+mark(a.id)+'</article>'
}
function segment(name,opts,selected){return '<div class="miniTabs">'+opts.map(([k,t])=>'<button data-cmd="'+name+':'+k+'" aria-pressed="'+(selected===k)+'">'+safe(t)+'</button>').join('')+'</div>'}
function hot(bare=false){
 const opts=[['daily',dictionary[110]],['weekly',dictionary[111]],['monthly',dictionary[112]]];
 return '<section id="hot" class="panel">'+heading(dictionary[113],'github',segment('period',opts,period))+'<div class="trendList">'+charts[period].slice(0,bare?100:5).map((r,i)=>ex(dictionary[114]+r.name,'<span class="ordinal">'+String(i+1).padStart(2,'0')+'</span><div><b>'+safe(r.name.split('/')[1])+'</b><small>'+safe(r.name.split('/')[0])+(bare?' · '+safe(r.description):'')+'</small></div><span class="gain">'+I('star',13)+' +'+r.gain.toLocaleString('en-US')+'</span>','trend')).join('')+dictionary[115]+stamp+dictionary[116]
}
function home(){
 if(!initial)return editionHome();
 return head(dictionary[117],dictionary[118],tabs())+
 '<div class="layout"><div class="maincol">'+hero()+'<section class="picks">'+heading(dictionary[119],'', dictionary[120]+I('arrow-right',15)+'</a>')+feedrow(get(1),true)+feedrow(get(2),true)+'</section><a href="#paper/67" class="skill"><b>'+I('scan-line',21)+dictionary[121]+I('arrow-right')+dictionary[122]+timeline()+hot()+'</aside></div>'}
function pathView(){
 if(!initial)return editionPath();
 return head(dictionary[22],dictionary[123],tabs())+'<div class="layout"><section class="maincol panel path">'+[['04','0',dictionary[124],dictionary[125]],['04','0/evidence',dictionary[126],dictionary[127]],['03','50',dictionary[128],dictionary[129]],['04','2/evidence',dictionary[130],dictionary[131]]].map(([m,id,k,t],i)=>'<a href="#paper/'+id+'"><strong>'+m+dictionary[23]+(i+1)+'　'+k+'</small><h3>'+t+'</h3></div>'+I('arrow-right')+'</a>').join('')+'</section><aside class="rail">'+timeline()+'</aside></div>'}
function libraryRow(p){
 const a=lookup.get(p.id),on=prefs.queue.includes(p.id);
 return '<div class="candidate"><div><small>arXiv '+p.id+'　/　'+p.date+'</small><h3>'+ex(dictionary[132]+p.id,safe(p.title))+'</h3><p>'+p.hits.map(h=>safe(h.join(' · '))).join('　')+'</p>'+(a?'<a class="promote" href="#paper/'+a.id+'">'+I('book-open-text',16)+safe(a.kind)+'　'+safe(a.title)+' →</a>':'')+'</div>'+iconBtn('queue:'+p.id,on?dictionary[133]:dictionary[134],on?'check':'bookmark',on?'marked':'')+'</div>'
}
function filterRows(){
 let islib=view==='library',arr=islib?[...candidates].sort((a,b)=>Number(lookup.has(b.id))-Number(lookup.has(a.id))):view==='topic'?papers.filter(a=>a.areas.includes(key)):view==='saved'?papers.filter(a=>prefs.saves.includes(a.id)):papers.filter(a=>a.date===(view==='issue'?key:stamp));
 const types=islib?[['all',dictionary[135],()=>true],['prom',dictionary[136],p=>lookup.has(p.id)],['new',dictionary[137],p=>!lookup.has(p.id)],['queue',dictionary[138],p=>prefs.queue.includes(p.id)]]:[['all',dictionary[135],()=>true],['unread',dictionary[139],a=>!done(a)],['paper',dictionary[109],isPaper],['long',dictionary[35],a=>a.kind===dictionary[35]],['code','GitHub',a=>a.tags.includes('GitHub')],['skill','Skills',a=>a.tags.includes('Skills')]];
 const chosen=issues.find(i=>i.date===key)||latest;const title=view==='issue'?dateName(chosen.date):sectionName();
 let suffix=islib?dictionary[140]:view==='saved'?dictionary[141]:view==='topic'?dictionary[142]:issueLabel(chosen);
 const rows=arr.filter((types.find(([k])=>k===scope)||types[0])[2]);
 return head(title,suffix,view==='all'?tabs():'')+'<div class="layout"><div class="maincol">'+(view==='topic'?trail():'')+(view==='issue'&&get(0)?.date===key?hero():'')+'<div class="filter">'+segment('scope',types.map(([k,t,f])=>[k,t+' '+arr.filter(f).length]),scope)+'</div><div class="listing">'+(rows.map(a=>islib?libraryRow(a):feedrow(a)).join('')||dictionary[143])+'</div></div><aside class="rail">'+(islib?dictionary[144]:timeline())+hot()+'</aside></div>'
}
function review(name){
 const v=typeof latest!=='undefined'&&latest.reviews?.[name];
 return v?dictionary[145]+safe(v)+'</div>':'';
}
function reviewList(){
 if(typeof latest==='undefined')return '';
 return Object.keys(latest.reviews||{}).map(name=>'<section class="panel reviewCard">'+ex(dictionary[114]+name,safe(name),'lineLink')+review(name)+'</section>').join('');
}
function repoView(){
 let opts=[['trending',dictionary[146]],['activity',dictionary[147]],['topics',dictionary[148]]];
 return head(dictionary[75],'GitHub　/　'+stamp+dictionary[149])+'<div class="filter">'+segment('channel',opts,key||'trending')+'</div><div class="layout"><div class="maincol">'+(key==='activity'?changes.map((r,i)=>'<article class="panel update"><small>'+safe(r.repo)+'　·　'+safe(r.kind)+'</small><h3>'+ex(r.url,safe(r.title))+'</h3><p>'+safe(r.body)+'</p><a class="promote" href="#paper/'+r.ref+dictionary[150]+safe(get(r.ref)?.slug)+' →</a></article>').join(''):key==='topics'?'<div class="panel"><div class="filter">'+segment('repo',projects.map((g,i)=>[String(i),g.label]),curRepo||'0')+'</div>'+projects[+curRepo||0].rows.map(x=>'<article class="candidate"><div><small>'+safe(x.created)+'　/　'+safe(x.language)+'　 ★ '+x.stars+'</small><h3>'+ex(dictionary[114]+x.name,safe(x.name))+'</h3><p>'+safe(x.description||dictionary[151])+'</p>'+review(x.name)+'</div></article>').join('')+'</div>':hot(true)+reviewList())+'</div><aside class="rail">'+timeline()+'</aside></div>'}
const sections=[dictionary[35],dictionary[152],dictionary[153]];
function jump(id){const el=document.getElementById(id);if(el)el.scrollIntoView({block:'start'})}
function table(rows){
 return '<div class="scrollTable"><table>'+rows.map((r,i)=>'<tr>'+r.map(c=>i?'<td>'+safe(c)+'</td>':'<th>'+safe(c)+'</th>').join('')+'</tr>').join('')+'</table></div>'
}
function articleBody(a){
 let rows=[],s='',index=0;
 for(let p of a.body){
  if(p.startsWith('|')){rows.push(p.slice(1).split('|'));continue}
  if(rows.length){s+=table(rows);rows=[]}
  s+=p.startsWith('### ')?'<h3 id="body'+index+++'">'+safe(p.slice(4))+'</h3>':'<p>'+safe(p)+'</p>'
 }
 return s+(rows.length?table(rows):'')
}
function chart(a,b=0){
 let t=a.trial;
 if(!t)return '';
 const f=features[a.id];
 const opt=[[[0,1,dictionary[154]],[4,3,'G → F'],[0,2,dictionary[155]]],[[0,1,'VAE → Perceiver']],[[0,2,dictionary[156]],[0,1,dictionary[157]]]][a.id];
 let template=opt?'':plotHTML(a,b);
 if(opt){
  const [x,y]=opt[b],rows=t.slice(3,-2),isCol=a.id===1;
  let sets=isCol?rows.slice(1).map(r=>[r[0],r[1],r[2]]):rows[0].slice(1).map((s,k)=>[s,a.id===2?'0':rows[x+1][k+1],rows[y+1][k+1]]);
  const parse=n=>parseFloat(String(n).replace('−','-'));
  template='<div class="chart"><div class="chartHead"><b>'+[dictionary[158],dictionary[159],dictionary[160]][a.id]+'</b>'+(opt.length>1?segment('pair',opt.map((p,i)=>[String(i),p[2]]),String(b)):'')+'</div><div class="bars">'+sets.map(([name,one,two])=>{
   let diff=+(parse(two)-parse(one)).toFixed(4),unit=String(one).includes('%')||a.id===2?' pp':'';
   return '<div><small>'+safe(name)+'</small><strong>'+(diff>0?'+':'')+diff+unit+'</strong><span>'+safe(one)+' → '+safe(two)+'</span></div>'
  }).join('')+'</div><p>'+safe([[dictionary[161],dictionary[162],dictionary[163]],[dictionary[164]],[dictionary[165],dictionary[166]]][a.id][b])+'</p></div>'
 }
 return dictionary[167]+safe(t[2])+'</p><div id="stats">'+template+'</div>'+(f?figBlock(f.table,dictionary[168]+f.ref+dictionary[169]):table(t.slice(3,-2)))+ex(t[1],safe(t[0]),'lineLink')+'<p>'+safe(t.at(-2))+dictionary[170]+safe(t.at(-1))+'</div></section>'
}
function figBlock(k,title){
 return '<button class="figBlock" data-cmd="fig:'+k+dictionary[171]+'<div class="figWrap">'+rawImg(k,title)+(k==='t3'?focusRows(true):'')+'</div><span>'+safe(title)+I('expand',15)+'</span></button>'
}
function evidenceView(a,step='0'){
 const f=features[a.id],r=a.id===0;
 if(!f)return '';
 const scenes=r?[dictionary[172],dictionary[173],dictionary[174]]:[dictionary[175],dictionary[176]];
 const panel=r?[slider()+dictionary[177]+I('expand',14)+'</button></div>',figBlock('city',dictionary[178]),figBlock('g3',dictionary[179])][+step]:figBlock(+step?f.diagram:f.media,+step?dictionary[180]+f.method+dictionary[169]:dictionary[181]+f.figure+dictionary[169]);
 const tips=r?[f.caution,dictionary[182],dictionary[183]]:[f.caution,a.fields[1]];
 return '<section id="case"><div class="caseHead"><h2>'+(r?dictionary[184]:dictionary[185])+'</h2>'+segment('case',scenes.map((v,i)=>[String(i),v]),step)+'</div><div class="caseBody '+(r&&step==='0'?'sliding':'')+'"><div>'+panel+'</div><div class="look"><b>'+I('scan-eye')+dictionary[186]+safe(tips[+step])+'</p><button class="lineLink" data-cmd="twopane:'+(r?[34,11,33][+step]:(+step?f.method:f.figure))+dictionary[187]+I('columns-2',15)+'</button></div></div></section>'
}
function related(a){
 const links=new Map();
 const add=(id,tip)=>{if(id!==a.id&&get(id)&&!links.has(id))links.set(id,tip)};
 for(const [uid,tip] of a.lens?.see||[])add(byRef(uid),tip);
 for(const other of papers)if(other.date>a.date){
  const cite=other.lens?.see?.find(([uid])=>uid===a.uid);
  if(cite)add(other.id,dictionary[188]+cite[1]);
 }
 for(const id of a.near||a.similar||[])add(id,dictionary[189]);
 if(a.id===0)for(const id of [100,3,50])add(id,dictionary[190]);
 if(!links.size)for(const b of papers.filter(b=>a.areas.some(k=>b.areas.includes(k))))add(b.id,dictionary[191]);
 return '<section class="panel related">'+heading(dictionary[192],'network')+[...links].slice(0,6).map(([id,tip])=>'<a href="#paper/'+id+'"><small>'+safe(get(id).slug)+'</small>'+safe(get(id).title)+'<p>'+safe(tip)+'</p></a>').join('')+'</section>'
}
function resources(a){
 if(!a.resources)return '';
 return '<section class="panel resources" id="resources">'+heading(dictionary[193],'boxes')+a.resources.map(([label,detail,url],i)=>'<div class="resRow"><span>'+[dictionary[194],dictionary[31],dictionary[195]][i]+'</span>'+ex(url,safe(label),i===1?'gold':'')+'</div>').join('')+
 '<div class="resourceTip">'+safe(a.id===0?dictionary[196]:a.resources[1][1])+dictionary[197]+a.resources.map(([l,t],i)=>'<p><b>'+[dictionary[194],dictionary[31],dictionary[195]][i]+'</b>　'+safe(t)+'</p>').join('')+dictionary[198]
}
function paperHead(a){
 const f=features[a.id];
 const id=arxiv(a);
 const quick=a.resources?.slice(0,a.id===1?1:2).map(([,desc,url],i)=>ex(url,I(i?'database':'github',16)+(i?(a.id===0?dictionary[199]:dictionary[200]) :a.id===1?dictionary[201]:dictionary[202]),'action')).join('')||'';
 return '<div class="paperHead"><div class="by"><b>'+safe(a.kind)+'</b><span>'+safe(f?.label||a.tags.slice(0,2).join(' · '))+'</span><em></em>'+when(a)+(id?'　arXiv '+id:'')+'</div><h1>'+safe(f?f.name+'　'+(a.id===0?dictionary[203]:f.title):a.title)+'</h1>'+(a.author?'<div class="english">'+safe(a.author)+'</div>':'')+'<div class="person">'+safe(f?.authors||a.source)+'</div><div class="paperActions">'+ex(pdf(a),I('file-text',16)+(id?dictionary[204]:dictionary[205]),'action primary')+quick+(a.trial?'<a class="action" href="#compare/'+a.id+dictionary[206]:'')+readButton(a)+'<button class="action" data-cmd="cite">'+I('copy',15)+dictionary[207]+mark(a.id)+'</div></div>'
}
function focusRows(cropped){
 return '<span class="rowFocus '+(cropped?'crop':'sheet')+'" data-pair="0" aria-hidden="true"><i></i><i></i></span>'
}
function paired(a){
 const f=features[a.id]||a.figures,n=page,s=n===f.ref,method=n===f.method;
 const notes={'lg-2':dictionary[208],'lg-7':dictionary[209],'pp-8':dictionary[210],'od-5':dictionary[211]};
 const cropped=s&&a.id!==0&&f.table,prefix=f.prefix||'pdf'+a.date.replaceAll('-','')+'n'+a.n;
 const note=notes[prefix+'-'+n]||(s?(f.insight||a.trial[2]):method?a.fields[1]:a.id===0&&n===11?dictionary[212]:a.id===0&&n===33?dictionary[213]:n===1?a.fields[0]:n===f.figure||a.id===0&&n===34?f.caution:dictionary[214]);
 return '<div class="paired"><div class="viewer"><div class="viewerBar"><b>'+(cropped?dictionary[215]:dictionary[216])+'</b><div class="pageNums">'+f.pages.map(i=>'<button data-cmd="page:'+i+'" class="'+(i===n?'on':'')+'">'+i+'</button>').join('')+'</div>'+iconBtn('fig:'+prefix+'-'+n,dictionary[217],'zoom-in')+'</div><button class="pageImage" data-cmd="fig:'+prefix+'-'+n+'">'+rawImg(cropped?f.table:prefix+'-'+n,dictionary[218]+n+dictionary[169])+(a.id===0&&s?focusRows(false):'')+'</button>'+(cropped?'<button class="pageImage fullsheet" data-cmd="fig:'+prefix+'-'+n+'">'+rawImg(prefix+'-'+n,dictionary[219])+'</button>':'')+dictionary[220]+n+dictionary[221]+(s?dictionary[222]:method?dictionary[176]:dictionary[223])+'</span><h2>'+safe(a.slug)+'</h2><p>'+safe(note)+'</p>'+(s?'<div id="stats">'+statsHTML(a,0)+'</div><p>'+safe(a.trial.at(-1))+'</p>':'')+(method?((s?'<p>'+safe(a.fields[1])+'</p>':'')+formula(a.lens)):'')+(n===1&&(s||method)?'<p>'+safe(a.fields[0])+'</p>':'')+(a.ask?dictionary[224]+safe(a.ask)+'</p>':'')+ex(pdf(a,n),dictionary[225]+n+dictionary[169],'lineLink')+dictionary[226]
}
function statsHTML(a,n){
 const div=document.createElement('div');div.innerHTML=chart(a,n);return div.querySelector('#stats')?.innerHTML||''
}
function story(){
 const a=get(key),f=features[a.id]||a.figures,s=['compare','evidence'].includes(part)?part:'read';
 const top=f?'<div class="paperTabs">'+['read','compare','evidence'].map((k,i)=>'<a class="'+(s===k?'on':'')+'" href="#paper/'+a.id+'/'+k+'">'+I(['text-align-start','columns-2','chart-no-axes-column'][i],17)+sections[i]+'</a>').join('')+'</div>':'';
 const notes=(f?dictionary[227]+a.fields.map(t=>'<p>'+safe(t)+'</p>').join('')+'</details>':dictionary[228]+a.fields.map((t,i)=>'<h3>'+((a.kind===dictionary[7]||!isPaper(a))?[dictionary[229],dictionary[230],dictionary[231]]:[dictionary[232],dictionary[233],dictionary[234]])[i]+'</h3><p>'+safe(t)+'</p>'+(a.kind===dictionary[7]&&i===1?dictionary[235]:'')).join(''));
 let outline=(f?[['case',dictionary[236]]]:[]).concat(f||a.lens?[['method',dictionary[237]]]:[]).concat(a.trial?[['evidence',dictionary[238]]]:[]).concat([['bodyText',isPaper(a)?dictionary[239]:dictionary[240]],['sources',dictionary[241]]]);
 const toc='<section class="panel toc">'+heading(dictionary[242],'list')+outline.map(([k,t],i)=>'<button data-cmd="jump:'+k+'"><span>0'+(i+1)+'</span>'+t+'</button>').join('')+'</section>';
 const body='<div class="prose"><div class="leadText">'+safe(a.summary)+'</div>'+'<section id="notes">'+notes+'</section>'+ (a.figures?'<section id="case">'+figBlock(f.hero,dictionary[243])+'</section>':evidenceView(a))+methodSection(a)+chart(a)+'<section id="bodyText"><h2>'+(isPaper(a)?dictionary[239]:dictionary[240])+'</h2>'+articleBody(a)+'</section>'+(a.test?dictionary[244]+safe(a.test)+'</div>':'')+dictionary[245]+a.links.map(([t,u])=>ex(u,safe(t),'source')).join('')+(a.ask?'<p>'+safe(a.ask)+'</p><button class="action" data-cmd="question">'+I('copy',16)+dictionary[246]:'')+'</section></div>';
 if(f&&s==='compare')return '<div class="readerCompare">'+paperHead(a)+top+paired(a)+'</div>';
 return '<div class="paperLayout"><article>'+paperHead(a)+top+(f&&s==='evidence'?'<div class="prose solo">'+chart(a)+'<button data-cmd="twopane:'+f.ref+'" class="action">'+I('columns-2',16)+dictionary[247]:body)+'</article><aside class="rail">'+resources(a)+(f&&s==='evidence'?'':toc)+related(a)+'</aside></div>'
}
function rerender(){
 document.body.classList.toggle('dark',!!prefs.dark);document.body.classList.toggle('reading',view==='paper');
 let main=view==='compare'?comparison():view==='sources'?sourcesView():view==='home'?home():view==='quick'?pathView():view==='github'?repoView():view==='paper'?story():view==='archive'?archive():filterRows();
 app.innerHTML=side()+'<div class="shell">'+chrome()+'<main>'+main+dictionary[248]+modes.map(([k,t,i])=>'<a class="'+(k===view?'active':'')+'" href="#'+k+'">'+I(i,18)+t+'</a>').join('')+'</div>';
 drawImgs(app);document.title=(view==='paper'?get(key).slug:sectionName())+' · LLMAN';
}
let navigating=0;
async function route(){
 const hash=location.hash.slice(1)||'home';
 if(lastHome)positions.set(lastHome,window.scrollY);
 const prev=view,[raw,k0='',s='']=hash.split('/'),v=raw==='topics'?'topic':raw;
 let k=v==='topic'&&!k0?'roads':k0;
 if(v==='paper'&&/^\d{4}-\d\d-\d\d-\d+$/.test(k))k=String(byRef(k));
 if(raw==='topics')history.replaceState(null,'','#topic/'+k);
 const ticket=++navigating;
 if(typeof prepare==='function'){
  try{await prepare(v,k)}catch(e){
   if(!app.children.length)throw e;
   toast(e.message);return;
  }
  if(ticket!==navigating)return;
 }
 view=['paper','sources','all','quick','library','github','topic','archive','issue','saved','compare'].includes(v)?v:'home';
 if(view==='paper'&&(!/^\d+$/.test(k)||!get(k)))view='home';key=k;part=s;
 if(view==='sources'&&prev!=='paper'&&k==='alphaXiv')Object.assign(feedState,{source:k,tab:'all',q:'',topic:'',page:1});
 if(view==='paper'&&prev!=='paper')articleOrigin=lastHome||'home';
 if(view==='paper'&&(features[key]||get(key).figures)&&part==='compare'){
  const f=features[key]||get(key).figures;page=f.pages.includes(Number(hash.split('/')[3]))?Number(hash.split('/')[3]):f.ref
 }
 if(!(prev==='paper'&&articleOrigin===hash))scope='all';
 lastHome=hash;document.body.classList.remove('openNav');pop.close();rerender();
 window.scrollTo(0,prev==='paper'&&articleOrigin===hash?(positions.get(hash)||0):0);
 if(view==='paper'){
  const target=({resources:'resources',visual:'method',guide:'notes',text:'bodyText',sources:'sources',evidence:'evidence'})[part];
  if(target)requestAnimationFrame(()=>{if(ticket===navigating)document.getElementById(target)?.scrollIntoView({behavior:'smooth',block:'start'})});
 }
}
function modal(html,cls=''){
 pop.className=cls;pop.innerHTML='<div class="popup">'+iconBtn('close',dictionary[249],'x','exit')+html+'</div>';drawImgs(pop);if(!pop.open)pop.showModal();pop.scrollTop=0
}
function results(){
 const terms=$('#find').value.trim().toLowerCase().split(/\s+/);
 const matches=arr=>terms.every(t=>arr.join(' ').toLowerCase().includes(t));
 let found=papers.filter(a=>matches([a.slug,a.title,a.author,a.summary,...(a.fields||[]),...(a.trial||[]).flat(),...a.tags,...a.links.flat(),...a.body]));
 let cand=candidates.filter(a=>matches([a.title,a.id,...a.hits.flat()]));
 let gh=[...new Map([...projects.flatMap(x=>x.rows),...Object.values(charts).flat()].filter(r=>matches([r.name,r.description])).map(r=>[r.name,r])).values()];
 const block=(label,items)=>items.length?'<h4>'+label+' · '+items.length+'</h4>'+items.join(''):'';
 $('#results').innerHTML=block(dictionary[250],found.map(a=>'<a href="#paper/'+a.id+'"><small>'+when(a)+'　'+safe(a.slug)+'</small>'+safe(a.title)+'</a>'))+block(dictionary[74],cand.map(p=>ex(dictionary[132]+p.id,safe(p.title))))+block(dictionary[251],gh.map(r=>ex(dictionary[114]+r.name,safe(r.name))))||dictionary[252]
}
async function search(){
 if(typeof ensureAllIssues==='function'){
  try{await ensureAllIssues()}catch(e){toast(e.message);return}
 }
 modal(dictionary[253]);$('#find').oninput=results;$('#find').focus();results()
}
async function clip(s){
 try{await navigator.clipboard.writeText(s);toast(dictionary[254])}catch{modal(dictionary[255]+safe(s)+'</textarea>');pop.querySelector('textarea').select()}
}
function expand(k){
 const [prefix,num]=k.split('-');
 let owner=features[key]&&view==='paper'?+key:0;
 if(['pp','od','lg'].includes(prefix))owner={pp:1,od:2,lg:0}[prefix];
 const found=papers.find(a=>a.figures?.assets[k]);
 const a=found||get(owner),n=Number(num)||Number(k.match(/h(\d+)$/)?.[1])||({g4:34,city:11,g3:33,method:5,t3:12,pp:7,pm:3,pt:6,forest:1,ft:8,fm:4})[k]||1;
 modal('<div class="figureHeader"><b>'+safe(a.slug)+dictionary[256]+n+dictionary[257]+ex(pdf(a,n),dictionary[17])+iconBtn('zoom',dictionary[258],'zoom-in')+'</div><div id="fullImage">'+rawImg(k,dictionary[34])+'</div>','lightbox')
}
document.addEventListener('input',e=>{if(e.target.matches('.slider input'))e.target.closest('.slider').style.setProperty('--pos',e.target.value+'%')});
document.addEventListener('click',e=>{
 const a=e.target.closest('a');if(a){document.body.classList.remove('openNav');if(a.hash&&a.origin===location.origin)pop.close();return}
 if(e.target===pop){pop.close();return}
 const btn=e.target.closest('button[data-cmd]');if(!btn)return;
 const [cmd,val]=btn.dataset.cmd.split(':'),p=get(key);
 if(['feedTab','feedPage','site','topicPick','clearFilters','boost','skip','later','feedHealth'].includes(cmd))return feedAction(cmd,val);
 if(cmd==='lock'){if(confirm(dictionary[259]))lockDevice();return}
 if(cmd==='menu')document.body.classList.toggle('openNav');
 else if(cmd==='theme'){prefs.dark=!prefs.dark;persist();document.body.classList.toggle('dark',prefs.dark);btn.innerHTML=I(prefs.dark?'sun':'moon')}
 else if(cmd==='save'||cmd==='queue'){
  const arr=cmd==='save'?prefs.saves:prefs.queue,id=cmd==='save'?Number(val):val,yes=!arr.includes(id);
  if(yes)arr.push(id);else arr.splice(arr.indexOf(id),1);persist();
  if(view==='saved'||scope==='queue')rerender();
  else if(cmd==='save'){$$('[data-cmd="save:'+id+'"]').forEach(n=>n.outerHTML=mark(id));$('#side nav a[href="#saved"] small').textContent=arr.length}
  else{btn.classList.toggle('marked',yes);btn.innerHTML=I(yes?'check':'bookmark');btn.title=yes?dictionary[133]:dictionary[134];btn.setAttribute('aria-label',btn.title)}
  toast(yes?(cmd==='save'?dictionary[260]:dictionary[261]):dictionary[262])
 }
 else if(cmd==='period'){period=val;$('#hot').outerHTML=hot(view==='github'&&!['topics','activity'].includes(key))}
 else if(cmd==='repo'){curRepo=val;rerender()}
 else if(cmd==='channel'){location.hash='github/'+val}
 else if(cmd==='scope'){scope=val;rerender()}
 else if(cmd==='jump')jump(val);
 else if(cmd==='back'){location.hash=articleOrigin||'home'}
 else if(cmd==='fig')expand(val);
 else if(cmd==='zoom')$('#fullImage').classList.toggle('zoom');
 else if(cmd==='close')pop.close();
 else if(cmd==='search')search();
 else if(cmd==='done')setDone(p,!done(p));
 else if(cmd==='step'){
  $$('.steps button').forEach((b,i)=>b.setAttribute('aria-pressed',i===+val));
  $('#sketchBody').innerHTML=mechanism(p.lens,+val);
 }
 else if(cmd==='case'){$('#case').outerHTML=evidenceView(p,val);drawImgs($('#case'))}
 else if(cmd==='pair'){$('#stats').innerHTML=statsHTML(p,+val);document.querySelectorAll('.rowFocus').forEach(el=>el.dataset.pair=val)}
 else if(cmd==='twopane')location.hash='paper/'+key+'/compare/'+val;
 else if(cmd==='page'){page=+val;history.replaceState(null,'','#paper/'+key+'/compare/'+page);$('.paired').outerHTML=paired(p);drawImgs($('.paired'));if($('.paired').getBoundingClientRect().top<55)jumpPanel()}
 else if(cmd==='calendar')modal(archive());
 else if(cmd==='about')modal(dictionary[263]+coverage.map(t=>'<p>'+safe(t)+'</p>').join(''));
 else if(cmd==='cite')clip([p.author||p.slug,p.source,p.links[0][1]].join('\n'));
 else if(cmd==='example')clip(p.fields[1]);
 else if(cmd==='question')clip(p.ask+'\n'+(p.trial?.[1]||p.links[0][1]))
});
function jumpPanel(){$('.paired').scrollIntoView({block:'start'})}
window.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}if(e.key==='Escape'){if(pop.open){e.preventDefault();pop.close()}document.body.classList.remove('openNav')}};
history.scrollRestoration='manual';window.onhashchange=route;

function methodSection(a){
 const l=a.lens,f=features[a.id];
 if(!f&&!l&&!a.figures)return '';
 const plate=f?figBlock(f.diagram,dictionary[264]+f.method+dictionary[169])+'<p>'+safe(f.insight)+'</p>':'';
 const steps=l?'<h3>'+safe(l.question)+dictionary[265]+l.steps.map(([t],i)=>'<button data-cmd="step:'+i+'" aria-pressed="'+(i===0)+'">'+(i+1)+'　'+safe(t)+'</button>').join('')+'</div><div id="sketchBody" aria-live="polite">'+mechanism(l,0)+'</div>'+formula(l):'';
 return dictionary[266]+safe(a.fields[1])+'</p>'+plate+steps+'</section>'
}
function mechanism(l,i){
 return illustrations.frame(l.art,i)+dictionary[267]+((i+1)%3)+'">'+(i===2?dictionary[268]:dictionary[269])+'</button></div><p>'+safe(l.steps[i][1])+'</p>';
}
function formula(l){
 const m=l?.math;
 if(!m)return '';
 const n=m[3].match(/#page=(\d+)/)?.[1];
 return '<div class="mathBox">'+ex(m[3],safe(m[0])+(n?dictionary[270]+n+dictionary[169]:''),'lineLink')+'<div class="equation" tabindex="0">'+formulaMarkup(m[4])+'</div><p>'+safe(m[2])+'</p></div>';
}
function plotHTML(a,b){
 const p=a.lens?.plot;
 if(!p)return '';
 const rows=a.trial.slice(3,-2),column=p.axis==='column';
 const names=column?rows[0].slice(1):rows.slice(1).map(r=>r[0]);
 const labels=column?rows.slice(1).map(r=>r[0]):rows[0].slice(1);
 const pairs=[p.pair,p.alt].filter(Boolean),[x,y]=pairs[b];
 const value=(i,k)=>p.axis==='delta'&&i===0?'0':String(column?rows[k+1][i+1]:rows[i+1][k+1]);
 const cells=labels.map((label,k)=>{
  const u=value(x,k),v=value(y,k);
  const digits=Math.max(...[u,v].map(s=>s.match(/\.(\d+)/)?.[1].length||0));
  const num=s=>parseFloat(s.replace('−','-'));
  const d=Number((num(v)-num(u)).toFixed(digits));
  return '<div><small>'+safe(label)+'</small><strong>'+(d>0?'+':'')+d.toFixed(digits)+'</strong> '+safe(p.units[k])+'<span>'+safe(u)+' → '+safe(v)+'</span></div>';
 }).join('');
 return dictionary[271]+segment('pair',pairs.map(([i,j],n)=>[String(n),names[i]+' → '+names[j]]),String(b))+'</div><div class="bars">'+cells+'</div><p>'+safe(p.caption)+'</p></div>';
}
function trail(){
 const paths=issues.flatMap(i=>(i.desk?.paths||[]).filter(p=>p[0]===key).map(p=>({date:i.date,p})));
 const show=({date,p:[,title,tip,items]})=>'<small>'+safe(date)+'</small><h3>'+safe(title)+'</h3><p>'+safe(tip)+'</p>'+items.map(([uid,why],i)=>{
  const a=get(byRef(uid));
  return a?'<a class="trailStep" href="#paper/'+a.id+'"><b>0'+(i+1)+'　'+safe(a.slug)+'</b><span>'+safe(why)+'</span></a>':'';
 }).join('');
 const ids=[...new Set(paths.flatMap(r=>r.p[3].map(([uid])=>byRef(uid))).filter(id=>get(id)?.trial))];
 return '<section class="trail panel">'+heading(dictionary[272],'network','<a href="#compare/'+ids.slice(0,2).join('/')+dictionary[273])+
 (paths.length?show(paths[0])+paths.slice(1).map(r=>'<details><summary>'+safe(r.date)+'　'+safe(r.p[1])+'</summary>'+show(r)+'</details>').join(''):'')+'</section>';
}
function comparison(){
 const choices=papers.filter(a=>a.trial);
 const resolveID=k=>choices.find(a=>String(a.id)===k||a.uid===k);
 const left=resolveID(key)||choices[0],selected=resolveID(part),right=selected&&selected!==left?selected:choices.find(a=>a!==left);
 if(!right)return head(dictionary[84],dictionary[274]);
 const pair=[left,right];
 const item=(a,i)=>{
  const t=a.trial;
  const resources=(a.resources||[]).map(([l,d,u])=>'<p>'+ex(u,safe(l),'lineLink')+'　'+safe(d)+'</p>').join('')||a.links.map(([t,u])=>ex(u,safe(t),'source')).join('');
  return dictionary[275]+(i?'B':'A')+'<select data-compare="'+i+'">'+choices.filter(x=>x!==pair[1-i]).map(x=>'<option value="'+x.id+'" '+(x===a?'selected':'')+'>'+x.date.slice(5)+'　'+safe(x.slug)+'</option>').join('')+'</select></label><h2><a href="#paper/'+a.id+'">'+safe(a.title)+dictionary[276]+safe(a.lens?.question||a.fields[0])+dictionary[277]+safe(a.fields[1])+dictionary[278]+ex(t[1],safe(t[0]),'lineLink')+'<p>'+safe(t[2])+'</p>'+table(t.slice(3,-2))+'<p>'+safe(t.at(-2))+dictionary[170]+safe(t.at(-1))+dictionary[279]+resources+dictionary[280]+safe(a.test||dictionary[281])+'</p></article>';
 };
 return head(dictionary[84],dictionary[282])+'<div class="duet">'+pair.map(item).join('')+'</div>';
}
document.addEventListener('change',e=>{
 if(e.target.matches('[data-compare]'))location.hash='compare/'+$$('[data-compare]').map(x=>x.value).join('/');
});

const progress=()=>{try{return JSON.parse(localStorage.getItem('readerProgress'))||{}}catch{return {}}};
let readMap=progress();
const done=a=>!!readMap[a.uid]?.done;
const readBadge=a=>done(a)?dictionary[283]:'';
const readButton=a=>'<button class="action" data-cmd="done" aria-pressed="'+done(a)+'">'+(done(a)?dictionary[284]:dictionary[285])+'</button>';
function setDone(a,value){
 readMap=progress();
 readMap[a.uid]={at:Date.now(),ratio:value?1:0,done:value};
 try{localStorage.setItem('readerProgress',JSON.stringify(readMap))}catch{toast(dictionary[286])}
 const btn=$('[data-cmd="done"]');if(btn)btn.outerHTML=readButton(a);
}
window.addEventListener('scroll',()=>{
 if(view!=='paper'||!$('#bodyText')||scrollY<50)return;
 const a=get(key);
 if(!done(a)&&scrollY+innerHeight>=document.documentElement.scrollHeight-12)setDone(a,true);
},{passive:true});

// Feedback stays in this browser. List numbers refer to this snapshot, not the published digest.
const feedState={tab:'picks',source:'',topic:'',q:'',page:1};
const entrySites={
 'arXiv':dictionary[287],'RS Daily':dictionary[288],
 'Hugging Face':dictionary[289],'alphaXiv':dictionary[290],
 'AI News Radar':dictionary[291],[dictionary[292]]:dictionary[291],
 [dictionary[293]]:dictionary[291],'Skills':dictionary[294],'GitHub Trending':dictionary[295]
};
function sourceTitle(n){return ({'RS Daily':dictionary[296],'AI News Radar':dictionary[297],'Skills':dictionary[298]})[n]||n}
const feedTopics=[dictionary[42],dictionary[45],dictionary[299],dictionary[43],dictionary[300],dictionary[301],dictionary[302]];
let sourceItems=discovery.items;
const sourceNotes={
 [dictionary[303]]:[dictionary[304],dictionary[305],dictionary[306]],
 [dictionary[307]]:[dictionary[308],dictionary[309],dictionary[310]],
 [dictionary[311]]:[dictionary[312],dictionary[313],dictionary[314]],
 [dictionary[315]]:[dictionary[316],dictionary[317],dictionary[318]],
 [dictionary[319]]:[dictionary[320],dictionary[321],dictionary[322]],
 [dictionary[323]]:[dictionary[324],dictionary[325],dictionary[326]],
 [dictionary[327]]:[dictionary[328],dictionary[329],dictionary[330]],
 [dictionary[331]]:[dictionary[332],dictionary[333],dictionary[334]]
};
const paperByURL=new Map(papers.flatMap(a=>a.links.map(([,url])=>[url,a])));
const relatedStory=r=>paperByURL.get(r.url)||(r.url.startsWith(dictionary[132])?lookup.get(r.url.split('/').pop()):undefined);
const isToday=r=>relatedStory(r)?.date===stamp;
const sourceCounts=n=>sourceItems.filter(r=>r.channels.includes(n)).length;
const savedUrl=(r,k)=>prefs[k].includes(r.url);
function feedRows(){
 const fm=feedState;
 const included=r=>fm.tab==='read'?savedUrl(r,'later'):fm.tab==='skip'?savedUrl(r,'skip'):!savedUrl(r,'skip')&&(fm.tab==='all'||(fm.tab==='linked'?relatedStory(r):r.pick||r.eligible&&prefs.boost.includes(r.topic)));
 const rows=sourceItems.map((r,i)=>({r,i})).filter(({r})=>included(r)&&(!fm.source||r.channels.includes(fm.source))&&(!fm.topic||r.topics.includes(fm.topic))&&fm.q.toLowerCase().trim().split(/\s+/).every(t=>[r.title,r.url,...r.channels,...r.topics].join(' ').toLowerCase().includes(t)));
 const rank=r=>(prefs.boost.includes(r.topic)?0:1000)+(r.pick||100-r.score);
 if(fm.source==='alphaXiv'&&fm.tab==='all')rows.sort((a,b)=>(a.r.pick||100)-(b.r.pick||100));
 if(fm.tab==='picks')rows.sort((a,b)=>rank(a.r)-rank(b.r));
 const offset=(fm.page-1)*20;
 const hits=rows.slice(offset,offset+20).map(({r,i})=>{
  const a=relatedStory(r),star=savedUrl(r,'later'),minus=savedUrl(r,'skip'),boost=prefs.boost.includes(r.topic);
  const origin=new URL(r.url).hostname.replace(/^www\./,'');
  const status=(r.firstPublished?dictionary[335]+r.firstPublished+' · ':'')+(a?(isToday(r)?dictionary[336]:dictionary[337]):r.recent?dictionary[337]:r.supplement?dictionary[338]:r.backfill?dictionary[339]:dictionary[340]);
  const note=r.kind===dictionary[109]?sourceNotes[r.url.split('/').pop()]:null;
  const meta=r.origins.map(([n,t])=>'<p>'+safe(n)+(t?'　'+safe(t):'')+'</p>').join('');
  return '<article class="leadRow"><div class="by"><b>'+safe(r.kind)+'</b>'+safe(r.channels.map(sourceTitle).join(' · '))+'<em></em>'+safe(origin)+'<span>'+status+'</span></div>'+
   '<h3>'+ex(r.url,safe(note?.[0]||r.title))+'</h3>'+(note?'<small>'+safe(r.title)+dictionary[341]+safe(note[1])+dictionary[342]+safe(note[2])+'</p></div>':'')+'<div class="trigger">'+(r.topic!==dictionary[343]?'<strong>'+safe(r.topics.join(' · '))+'</strong> · ':'')+safe(r.reason)+'</div>'+
   '<div class="leadOps">'+(a?'<a href="#paper/'+a.id+'">'+I('book-open-text',15)+dictionary[344]:'')+
   '<button data-cmd="later:'+i+'" aria-pressed="'+star+'">'+I(star?'check':'bookmark',14)+(star?dictionary[345]:dictionary[346])+'</button>'+
   (r.topic!==dictionary[343]?'<button data-cmd="boost:'+i+'" aria-pressed="'+boost+'">'+I('trending-up',15)+(boost?dictionary[347]:dictionary[348])+'</button>':'')+
   '<button data-cmd="skip:'+i+'">'+I(minus?'history':'x',14)+(minus?dictionary[349]:dictionary[350])+'</button></div>'+
   dictionary[351]+(r.also.length?dictionary[352]+r.also.length+dictionary[353]:'')+'</summary>'+meta+r.also.map(link=>ex(link,safe(new URL(link).hostname),'source')).join('')+'</details></article>';
 }).join('');
 return dictionary[354]+rows.length+dictionary[355]+(rows.length?dictionary[256]+(offset+1)+'–'+Math.min(offset+20,rows.length)+dictionary[355]:'')+dictionary[356]+
 (hits||'<div class="empty">'+(fm.source==='alphaXiv'&&!sourceCounts('alphaXiv')?dictionary[357]:fm.topic===dictionary[42]?dictionary[358]:dictionary[359])+dictionary[360])+
 (rows.length>20?'<div class="pages"><button class="quiet" data-cmd="feedPage:-1" '+(offset?'':'disabled')+dictionary[361]+fm.page+' / '+Math.ceil(rows.length/20)+'</small><button class="quiet" data-cmd="feedPage:1" '+(offset+20>=rows.length?'disabled':'')+dictionary[362]:'')
}
function sourcesView(){
 if(discovery.missing)return head(dictionary[27],stamp)+dictionary[363];
 const fm=feedState;
 const t=new Date(Date.parse(discovery.time)+8*3600000).toISOString().slice(0,16).replace('T',' ');
 const links=Object.entries(entrySites).map(([k,url])=>{
  const count=sourceCounts(k);
  return '<div class="siteLine"><button class="'+(fm.source===k?'selected':'')+'" data-cmd="site:'+safe(k)+'">'+safe(sourceTitle(k))+'<small>'+(count||(discovery.sources.find(s=>s.name===k)?.status||dictionary[364]))+'</small></button>'+ex(url,dictionary[365]+safe(sourceTitle(k))+dictionary[366]+I('external-link',14)+'</span>', 'visit')+'</div>'
 }).join('');
 const time=s=>s.date?.includes('T')&&Number.isFinite(Date.parse(s.date))?new Date(Date.parse(s.date)+28800000).toISOString().slice(5,16).replace('T',' '):s.date||'';
 const health=discovery.sources.map(s=>'<div><b>'+safe(s.name)+'</b> · '+s.count+dictionary[367]+safe([s.channel,time(s),s.cached?dictionary[368]+new Date(Date.parse(s.cached)+28800000).toISOString().slice(11,16):'',s.note||s.status].filter(Boolean).join(' / '))+'</div>').join('');
 return head(dictionary[27],dictionary[369]+t+dictionary[370]+sourceItems.length+dictionary[371],'<button class="quiet" data-cmd="feedHealth">'+I('radar',16)+dictionary[372])+
 '<div class="layout news"><div><div class="feedtabs">'+segment('feedTab',[['picks',dictionary[373]],['all',dictionary[135]],['linked',dictionary[374]],['read',dictionary[346]],['skip',dictionary[375]]],fm.tab)+'</div>'+
 '<div class="newsQuery">'+I('search',17)+dictionary[376]+safe(fm.q)+dictionary[377]+Object.keys(entrySites).map(k=>'<option value="'+safe(k)+'" '+(k===fm.source?'selected':'')+'>'+safe(sourceTitle(k))+'</option>').join('')+'</select></div>'+
 '<div class="feedChips">'+['',...feedTopics].map((t,i)=>'<button class="'+(t===fm.topic?'selected':'')+'" data-cmd="topicPick:'+i+'">'+(t||dictionary[378])+(prefs.boost.includes(t)?' ↑':'')+'</button>').join('')+'</div>'+
 '<section id="matches">'+feedRows()+'</section></div><aside class="rail"><section class="panel">'+heading(dictionary[379],'panels-top-left')+links+
 dictionary[380]+heading(dictionary[381],'list-filter')+
 dictionary[382]+health+'</template>';
}
function feedAction(cmd,val){
 const fm=feedState,r=sourceItems[Number(val)];
 if(cmd==='feedHealth'){modal(dictionary[383]+$('#health').innerHTML+'</div>');return}
 if(cmd==='feedPage'){fm.page+=Number(val);$('#matches').innerHTML=feedRows();jump('matches');return}
 if(cmd==='feedTab'){fm.tab=val;fm.source='';fm.q='';fm.topic=''}
 if(cmd==='clearFilters'){fm.q='';fm.topic='';fm.source=''}
 if(cmd==='site'){fm.source=fm.source===val?'':val;fm.tab='all';fm.topic='';fm.q=''}
 if(cmd==='topicPick')fm.topic=['',...feedTopics][+val];
 if(['boost','skip','later'].includes(cmd)){
  if(!r)return;
  const list=prefs[cmd],x=cmd==='boost'?r.topic:r.url,j=list.indexOf(x);
  if(j===-1)list.push(x);else list.splice(j,1);
  persist();toast(cmd==='boost'?(j===-1?dictionary[384]+r.topic+'」':dictionary[385]):cmd==='skip'?(j===-1?dictionary[386]:dictionary[387]):(j===-1?dictionary[388]:dictionary[389]));
  if(cmd!=='boost'){const y=scrollY;$('#matches').innerHTML=feedRows();if(!$('#matches article')&&fm.page>1){fm.page--;$('#matches').innerHTML=feedRows()}scrollTo(0,y);return}
  fm.tab='picks';fm.source='';fm.topic='';fm.q='';
 }
 fm.page=1;rerender();scrollTo(0,0)
}
document.addEventListener('input',e=>{
 if(e.target.id==='newsQuery'){feedState.q=e.target.value;feedState.page=1;$('#matches').innerHTML=feedRows()}
});
document.addEventListener('change',e=>{
 if(e.target.id==='sourceChoice'){feedState.source=e.target.value;feedState.page=1;feedState.tab='all';rerender()}
});

await route();
}
