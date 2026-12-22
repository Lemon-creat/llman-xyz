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
function showStudio(issues,pack,openAsset,lockDevice){
const dictionary=pack.dictionary;
// Archive IDs are stable across publication days, including the two original preview issues.
const latest=issues[0],stamp=latest.date,initial=stamp===dictionary[0];
const storyID=(date,n)=>date===dictionary[0]?n:date===dictionary[1]?100+n:Number(date.replaceAll('-',''))*1000+n;
const byRef=ref=>storyID(ref.slice(0,10),Number(ref.slice(11)));
const papers=issues.flatMap((i,ix)=>i.articles.map((a,n)=>{
 const k=i.notes[a.slug],l=i.desk?.lenses?.[n];
 return {...a,id:storyID(i.date,n),uid:i.date+'-'+n,date:i.date,issue:ix,tags:[...new Set([a.tag,...(a.labels||i.facets?.[a.slug]||[])])],author:k.byline,kind:k.kind,fields:k.fields,trial:k.trial,resources:l?.resources,ask:l?.ask,test:l?.test,near:i.desk?.similar?.[n]?.map(byRef),areas:Object.keys(i.desk?.themes||{}).filter(t=>i.desk.themes[t].includes(n))};
}));
const today=papers.filter(a=>!a.issue);
const candidates=issues.flatMap(i=>i.candidates.map(p=>({...p,date:i.date})));
const changes=(latest.desk?.changes||[]).map(([url,kind,title,body,id])=>({...latest.desk.signals?.rows?.find(r=>r.url===url),url,kind,title,body,ref:byRef(id)}));
const charts=latest.github.charts;
const projects=latest.github.groups.map(({label,rows})=>({label,rows:rows.filter(r=>!latest.desk?.muted?.[r.name])}));
const coverage=issues.map(i=>i.coverage);
const discovery=latest.discovery||(initial?pack.discovery:{stamp,time:stamp+'T00:00:00+08:00',sources:[],items:[],missing:true});
const {svg,figs}=pack;
const dateName=d=>new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai'}).format(new Date(d+'T04:00:00Z')).replace(/(\d+)月(\d+)日/,dictionary[2]);
const issueLabel=i=>i.date+'　/　VOL. '+i.num;
const records=new Map(papers.map(a=>[a.uid,a.id]));
const storeJSON=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
const mapIDs=vals=>vals.map(k=>records.get(k)).filter(n=>n!==undefined);
const figPromises=new Map();
function drawImgs(root){
 root.querySelectorAll('img[data-fig]').forEach(async im=>{
  if(im.src)return;
  const name=im.dataset.fig;
  if(figs[name]){im.src='data:image/jpeg;base64,'+figs[name];return}
  const ref=pack.media[name];if(!ref)return;
  if(!figPromises.has(ref))figPromises.set(ref,openAsset(ref).then(data=>Object.assign(figs,data)));
  try{await figPromises.get(ref);if(figs[name])im.src='data:image/jpeg;base64,'+figs[name]}
  catch{figPromises.delete(ref);im.alt=dictionary[3];toast(dictionary[4])}
 });
}
function editionHome(){
 const rows=latest.desk?.brief||[],primary=today[rows[0]?.[0]??0];
 const extras=rows.length?rows.slice(1,3).map(r=>today[r[0]]):today.slice(1,3);
 const skill=today.find(a=>a.kind===dictionary[5]);
 return head(dateName(stamp),issueLabel(latest)+dictionary[6]+today.filter(isPaper).length+dictionary[7]+today.filter(a=>!isPaper(a)).length+dictionary[8],tabs())+
 '<div class="layout"><div class="maincol"><section class="hero"><div class="heroPhoto dailyArt">'+illustrations.plate(rows[0]?.[4]||'junction')+dictionary[9]+I('scan-eye',14)+dictionary[10]+safe(rows[0]?.[1]||primary.tag)+mark(primary.id)+'</div><a href="#paper/'+primary.id+'"><h2>'+safe(rows[0]?.[2]||primary.title)+'</h2></a><div class="slug">'+safe(primary.slug)+'</div><p>'+safe(rows[0]?.[3]||primary.summary)+'</p><div class="actions"><a class="primary" href="#paper/'+primary.id+dictionary[11]+ex(pdf(primary),dictionary[12],'quiet')+'</div></div></section>'+
 '<section class="picks">'+heading(dictionary[13],'',dictionary[14])+extras.filter(Boolean).map(a=>feedrow(a)).join('')+'</section>'+
 (skill?'<a href="#paper/'+skill.id+'" class="skill"><b>'+I('scan-line',21)+dictionary[15]+safe(skill.slug)+'</small><strong>'+safe(skill.title)+'</strong></div>'+I('arrow-right')+'</a>':'')+
 dictionary[16]+timeline()+hot()+'</aside></div>'
}
function editionPath(){
 return head(dictionary[17],issueLabel(latest),tabs())+'<div class="layout"><section class="maincol panel path">'+(latest.desk?.route||[]).map(([n,,m,t],i)=>'<a href="#paper/'+today[n].id+'"><strong>'+m+dictionary[18]+(i+1)+'　'+safe(today[n].slug)+'</small><h3>'+safe(t)+'</h3></div>'+I('arrow-right')+'</a>').join('')+'</section><aside class="rail">'+timeline()+'</aside></div>'
}
function archive(){
 return head(dictionary[19],dictionary[20])+'<div class="panel archive">'+issues.map((i,ix)=>'<a href="#'+(ix?'issue/'+i.date:'home')+'"><small>'+issueLabel(i)+'</small><h3>'+safe(i.articles[0].title)+'</h3><span>'+i.articles.length+dictionary[21]).join('')+'</div>'
}
function timeline(){
 if(!changes.length)return '<section class="panel">'+heading(dictionary[22],'radar')+dictionary[23];
 return '<section class="panel">'+heading(dictionary[24],'radar',dictionary[25]+I('chevron-right',14)+'</a>')+
 '<div class="timeline">'+changes.slice(0,3).map(x=>'<a href="#paper/'+x.ref+(x.kind===dictionary[26]?'/resources':'')+'"><div><b>'+safe(x.repo?.split('/')[1]||get(x.ref)?.slug||x.kind)+'</b><time>'+(Number.isFinite(Date.parse(x.at))?new Date(Date.parse(x.at)+28800000).toISOString().slice(11,16):'')+'</time></div><p>'+safe(x.title)+'</p></a>').join('')+'</div></section>'
}
function persist(){
 try{
 const {saves,queue,dark,...feeds}=prefs;
 localStorage.setItem('llman-feed-preferences',JSON.stringify(feeds));
 localStorage.setItem('stars',JSON.stringify(saves.map(id=>get(id)?.uid).filter(Boolean)));
 localStorage.setItem('queue',JSON.stringify(queue));
 localStorage.setItem('theme',dark?'dark':'light')
 }catch{toast(dictionary[27])}
}

'use strict';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app'),pop=$('#pop');
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=(k,z=18)=>'<svg width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg[k]+'</svg>';
const iconBtn=(cmd,label,name,opt='')=>'<button data-cmd="'+cmd+'" class="icon '+opt+'" aria-label="'+label+'" title="'+label+'">'+I(name)+'</button>';
const ex=(u,t,cls='')=>u?.startsWith(dictionary[28])?'<a class="'+cls+'" target="_blank" rel="noreferrer noopener" href="'+safe(u)+'">'+t+' '+I('arrow-up-right',14)+'</a>':'';
const rawImg=(id,alt=dictionary[29])=>'<img alt="'+safe(alt)+'" data-fig="'+id+'">';

const get=id=>papers.find(a=>a.id===Number(id));
const issueId=a=>a.issue,when=a=>a.date.slice(5).replace('-','.');
const isPaper=a=>[dictionary[30],dictionary[31],dictionary[32],dictionary[33]].includes(a.kind);
const arxiv=a=>a.links[0][1].match(/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d+)/)?.[1];
const pdf=(a,num=1)=>arxiv(a)?dictionary[34]+arxiv(a)+'#page='+num:a.links[0][1];
const lookup=new Map(papers.filter(isPaper).filter(arxiv).map(a=>[arxiv(a),a]));
let prefs={boost:[],skip:[],later:[],recent:[],...storeJSON('llman-feed-preferences',{}),saves:mapIDs(storeJSON('stars',[])),queue:storeJSON('queue',[]),dark:localStorage.getItem('theme')==='dark'};

function mark(id){return iconBtn('save:'+id,prefs.saves.includes(id)?dictionary[35]:dictionary[36],'bookmark',prefs.saves.includes(id)?'marked':'')}
let timer;function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('show'),1700)}
let view='',key='',part='',period='daily',scope='all',sub='all',curRepo='',big=false,positions=new Map(),lastHome='',articleOrigin='',paperSection='',q='',page=1;
const lanes=[['earth',dictionary[37],'#0891b2'],['roads',dictionary[38],'#3674e9'],['gen',dictionary[39],'#9563e5'],['control',dictionary[40],'#bf70ad'],['shape',dictionary[41],'#10a389'],['transfer',dictionary[42],'#df7c36'],['tools',dictionary[43],'#d05683']];
const features={
0:{title:dictionary[44],heading:dictionary[45],name:dictionary[46],label:dictionary[47],subtitle:dictionary[48],authors:'Zhengyang Wei · Renzhi Jing · Yiyi He · Jenny Suckale',field:dictionary[49],pages:[1,2,5,7,11,12,33,34],prefix:'lg',ref:12,method:5,table:'t3',media:'city',figure:11,diagram:'method',insight:dictionary[50],caution:dictionary[51]},
1:{title:dictionary[52],name:dictionary[53],label:dictionary[54],subtitle:dictionary[55],authors:dictionary[56],field:dictionary[57],pages:[1,3,6,7,8],prefix:'pp',ref:6,method:3,table:'pt',media:'pp',figure:7,diagram:'pm',insight:dictionary[58],caution:dictionary[59]},
2:{title:dictionary[60],name:dictionary[61],label:dictionary[62],subtitle:dictionary[63],authors:dictionary[64],field:dictionary[65],pages:[1,4,5,8],prefix:'od',ref:8,method:4,table:'ft',media:'forest',figure:1,diagram:'fm',insight:dictionary[66],caution:dictionary[67]}
};
const thumb={1:'bird',2:'fire',3:'dt'};
const modes=[['home',dictionary[68],'panels-top-left'],['all',dictionary[69],'newspaper'],['sources',dictionary[22],'radar'],['library',dictionary[70],'library-big'],['github',dictionary[71],'github'],['saved',dictionary[72],'bookmark']];
function brand(){return dictionary[73]}
function side(){
return '<aside id="side">'+brand()+dictionary[74]+modes.map(([k,t,i])=>'<a href="#'+k+'" class="'+(view===k?'active':'')+'" title="'+t+'">'+I(i)+'<span>'+t+'</span>'+(k==='home'?'<b class="liveDot"></b>':k==='library'||k==='saved'?'<small>'+(k==='library'?candidates.length:prefs.saves.length)+'</small>':'')+'</a>').join('')+dictionary[75]+lanes.map(([k,t,c])=>'<a href="#topic/'+k+'" class="'+(view==='topic'&&key===k?'active':'')+'" title="'+t+'"><b style="--dot:'+c+'"></b><span>'+t+'</span></a>').join('')+dictionary[76]+I('panels-top-left')+dictionary[77]+I('history')+dictionary[78]+I('info')+dictionary[79]
}
const sectionName=()=>modes.find(([k])=>k===view)?.[1]||({paper:dictionary[80],topic:lanes.find(([k])=>k===key)?.[1],archive:dictionary[19],issue:dictionary[81],quick:dictionary[17]})[view]||dictionary[82];
function chrome(){
return '<header><div class="topLeft">'+iconBtn('menu',dictionary[83],'menu','mob')+(view==='paper'?'<button class="back" data-cmd="back">'+I('arrow-left')+dictionary[84]+safe(get(key).slug)+'</span>':dictionary[85]+safe(sectionName())+'</strong>')+dictionary[86]+I('search',16)+dictionary[87]+iconBtn('theme',dictionary[88],prefs.dark?'sun':'moon')+iconBtn('calendar',dictionary[89],'calendar-days')+iconBtn('lock',dictionary[90],'lock-keyhole')+'</div></header>'
}
function tabs(){
return '<div class="segments">'+[['home',dictionary[91]],['quick',dictionary[17]],['all',dictionary[92]+today.length]].map(([k,t])=>'<a href="#'+k+'" class="'+(view===k?'on':'')+'">'+t+'</a>').join('')+'</div>'}
function head(title,sub,actions=''){return '<div class="head"><div><h1>'+safe(title)+'</h1><div class="subtitle">'+sub+'</div></div>'+actions+'</div>'}
function slider(index=0){
 let f=index===0?'':'2';return '<div class="slider" style="--pos:45%"><div class="under">'+rawImg('pred'+f,dictionary[93])+'</div><div class="above">'+rawImg('raw'+f,dictionary[94])+dictionary[95]+I('chevrons-left-right',19)+dictionary[96]
}
function hero(){
 const f=features[0];
 return '<section class="hero"><div class="heroPhoto">'+slider()+dictionary[97]+I('expand',14)+dictionary[98]+I('scan-eye',14)+dictionary[99]+mark(0)+'</div><a href="#paper/0"><h2>'+f.title+dictionary[100]+f.subtitle+'</p><div class="actions"><a class="primary" href="#paper/0">'+I('book-open-text',16)+dictionary[101]+I('chart-no-axes-column',16)+dictionary[102]
}
function heading(t,icon='',r=''){return '<div class="secHead"><h2>'+(icon?I(icon,19):'')+t+'</h2>'+r+'</div>'}
function feedrow(a,alt=false){
 const f=features[a.id],title=alt&&f?f.title:a.title;
 return '<article class="feedrow">'+(thumb[a.id]?'<a href="#paper/'+a.id+'" class="thumb">'+rawImg(thumb[a.id],a.slug+dictionary[103])+'</a>':'')+
 '<div class="rowCopy"><div class="by"><b>'+safe(a.kind)+'</b><em></em>'+safe(f?.label||a.tags.filter(t=>t!==dictionary[104]).slice(0,2).join(' · '))+'<em></em><span>'+safe(a.slug)+'</span></div><a href="#paper/'+a.id+'"><h3>'+safe(title)+'</h3></a><p>'+safe(alt&&f?f.subtitle:a.summary)+'</p></div>'+mark(a.id)+'</article>'
}
function segment(name,opts,selected){return '<div class="miniTabs">'+opts.map(([k,t])=>'<button data-cmd="'+name+':'+k+'" aria-pressed="'+(selected===k)+'">'+safe(t)+'</button>').join('')+'</div>'}
function hot(bare=false){
 const opts=[['daily',dictionary[105]],['weekly',dictionary[106]],['monthly',dictionary[107]]];
 return '<section id="hot" class="panel">'+heading(dictionary[108],'github',segment('period',opts,period))+'<div class="trendList">'+charts[period].slice(0,bare?100:5).map((r,i)=>ex(dictionary[109]+r.name,'<span class="ordinal">'+String(i+1).padStart(2,'0')+'</span><div><b>'+safe(r.name.split('/')[1])+'</b><small>'+safe(r.name.split('/')[0])+(bare?' · '+safe(r.description):'')+'</small></div><span class="gain">'+I('star',13)+' +'+r.gain.toLocaleString('en-US')+'</span>','trend')).join('')+dictionary[110]+stamp+dictionary[111]
}
function home(){
 if(!initial)return editionHome();
 return head(dictionary[112],dictionary[113],tabs())+
 '<div class="layout"><div class="maincol">'+hero()+'<section class="picks">'+heading(dictionary[114],'', dictionary[115]+I('arrow-right',15)+'</a>')+feedrow(get(1),true)+feedrow(get(2),true)+'</section><a href="#paper/67" class="skill"><b>'+I('scan-line',21)+dictionary[116]+I('arrow-right')+dictionary[117]+timeline()+hot()+'</aside></div>'}
function pathView(){
 if(!initial)return editionPath();
 return head(dictionary[17],dictionary[118],tabs())+'<div class="layout"><section class="maincol panel path">'+[['04','0',dictionary[119],dictionary[120]],['04','0/evidence',dictionary[121],dictionary[122]],['03','50',dictionary[123],dictionary[124]],['04','2/evidence',dictionary[125],dictionary[126]]].map(([m,id,k,t],i)=>'<a href="#paper/'+id+'"><strong>'+m+dictionary[18]+(i+1)+'　'+k+'</small><h3>'+t+'</h3></div>'+I('arrow-right')+'</a>').join('')+'</section><aside class="rail">'+timeline()+'</aside></div>'}
function libraryRow(p){
 const a=lookup.get(p.id),on=prefs.queue.includes(p.id);
 return '<div class="candidate"><div><small>arXiv '+p.id+'　/　'+p.date+'</small><h3>'+ex(dictionary[127]+p.id,safe(p.title))+'</h3><p>'+p.hits.map(h=>safe(h.join(' · '))).join('　')+'</p>'+(a?'<a class="promote" href="#paper/'+a.id+'">'+I('book-open-text',16)+safe(a.kind)+'　'+safe(a.title)+' →</a>':'')+'</div>'+iconBtn('queue:'+p.id,on?dictionary[128]:dictionary[129],on?'check':'bookmark',on?'marked':'')+'</div>'
}
function filterRows(){
 let islib=view==='library',arr=islib?[...candidates].sort((a,b)=>Number(lookup.has(b.id))-Number(lookup.has(a.id))):view==='topic'?papers.filter(a=>a.areas.includes(key)):view==='saved'?papers.filter(a=>prefs.saves.includes(a.id)):papers.filter(a=>a.date===(view==='issue'?key:stamp));
 const types=islib?[['all',dictionary[130],()=>true],['prom',dictionary[131],p=>lookup.has(p.id)],['new',dictionary[132],p=>!lookup.has(p.id)],['queue',dictionary[133],p=>prefs.queue.includes(p.id)]]:[['all',dictionary[130],()=>true],['paper',dictionary[104],isPaper],['long',dictionary[30],a=>a.kind===dictionary[30]],['code','GitHub',a=>a.tags.includes('GitHub')],['skill','Skills',a=>a.tags.includes('Skills')]];
 const chosen=issues.find(i=>i.date===key)||latest;const title=view==='issue'?dateName(chosen.date):sectionName();
 let suffix=islib?dictionary[134]:view==='saved'?dictionary[135]:view==='topic'?dictionary[136]:issueLabel(chosen);
 const rows=arr.filter((types.find(([k])=>k===scope)||types[0])[2]);
 return head(title,suffix,view==='all'?tabs():'')+'<div class="layout"><div class="maincol"><div class="filter">'+segment('scope',types.map(([k,t,f])=>[k,t+' '+arr.filter(f).length]),scope)+'</div><div class="listing">'+(rows.map(a=>islib?libraryRow(a):feedrow(a)).join('')||dictionary[137])+'</div></div><aside class="rail">'+(islib?dictionary[138]:timeline())+hot()+'</aside></div>'
}
function repoView(){
 let opts=[['trending',dictionary[139]],['activity',dictionary[140]],['topics',dictionary[141]]];
 return head(dictionary[71],'GitHub　/　'+stamp+dictionary[142])+'<div class="filter">'+segment('channel',opts,key||'trending')+'</div><div class="layout"><div class="maincol">'+(key==='activity'?changes.map((r,i)=>'<article class="panel update"><small>'+safe(r.repo)+'　·　'+safe(r.kind)+'</small><h3>'+ex(r.url,safe(r.title))+'</h3><p>'+safe(r.body)+'</p><a class="promote" href="#paper/'+r.ref+dictionary[143]+safe(get(r.ref)?.slug)+' →</a></article>').join(''):key==='topics'?'<div class="panel"><div class="filter">'+segment('repo',projects.map((g,i)=>[String(i),g.label]),curRepo||'0')+'</div>'+projects[+curRepo||0].rows.map(x=>'<article class="candidate"><div><small>'+safe(x.created)+'　/　'+safe(x.language)+'　 ★ '+x.stars+'</small><h3>'+ex(dictionary[109]+x.name,safe(x.name))+'</h3><p>'+safe(x.description||dictionary[144])+'</p></div></article>').join('')+'</div>':hot(true))+'</div><aside class="rail">'+timeline()+'</aside></div>'}
const sections=[dictionary[30],dictionary[145],dictionary[146]];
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
 const opt=[[[0,1,dictionary[147]],[4,3,'G → F'],[0,2,dictionary[148]]],[[0,1,'VAE → Perceiver']],[[0,2,dictionary[149]],[0,1,dictionary[150]]]][a.id];
 let template='';
 if(opt){
  const [x,y]=opt[b],rows=t.slice(3,-2),isCol=a.id===1;
  let sets=isCol?rows.slice(1).map(r=>[r[0],r[1],r[2]]):rows[0].slice(1).map((s,k)=>[s,a.id===2?'0':rows[x+1][k+1],rows[y+1][k+1]]);
  const parse=n=>parseFloat(String(n).replace('−','-'));
  template='<div class="chart"><div class="chartHead"><b>'+[dictionary[151],dictionary[152],dictionary[153]][a.id]+'</b>'+(opt.length>1?segment('pair',opt.map((p,i)=>[String(i),p[2]]),String(b)):'')+'</div><div class="bars">'+sets.map(([name,one,two])=>{
   let diff=+(parse(two)-parse(one)).toFixed(4),unit=String(one).includes('%')||a.id===2?' pp':'';
   return '<div><small>'+safe(name)+'</small><strong>'+(diff>0?'+':'')+diff+unit+'</strong><span>'+safe(one)+' → '+safe(two)+'</span></div>'
  }).join('')+'</div><p>'+safe([[dictionary[154],dictionary[155],dictionary[156]],[dictionary[157]],[dictionary[158],dictionary[159]]][a.id][b])+'</p></div>'
 }
 return dictionary[160]+safe(t[2])+'</p><div id="stats">'+template+'</div>'+(f?figBlock(f.table,dictionary[161]+f.ref+dictionary[162]):table(t.slice(3,-2)))+ex(t[1],safe(t[0]),'lineLink')+'<p>'+safe(t.at(-2))+dictionary[163]+safe(t.at(-1))+'</div></section>'
}
function figBlock(k,title){
 return '<button class="figBlock" data-cmd="fig:'+k+dictionary[164]+'<div class="figWrap">'+rawImg(k,title)+(k==='t3'?focusRows(true):'')+'</div><span>'+safe(title)+I('expand',15)+'</span></button>'
}
function evidenceView(a,step='0'){
 const f=features[a.id],r=a.id===0;
 if(!f)return '';
 const scenes=r?[dictionary[165],dictionary[166],dictionary[167]]:[dictionary[168],dictionary[169]];
 const panel=r?[slider()+dictionary[170]+I('expand',14)+'</button></div>',figBlock('city',dictionary[171]),figBlock('g3',dictionary[172])][+step]:figBlock(+step?f.diagram:f.media,+step?dictionary[173]+f.method+dictionary[162]:dictionary[174]+f.figure+dictionary[162]);
 const tips=r?[f.caution,dictionary[175],dictionary[176]]:[f.caution,a.fields[1]];
 return '<section id="case"><div class="caseHead"><h2>'+(r?dictionary[177]:dictionary[178])+'</h2>'+segment('case',scenes.map((v,i)=>[String(i),v]),step)+'</div><div class="caseBody '+(r&&step==='0'?'sliding':'')+'"><div>'+panel+'</div><div class="look"><b>'+I('scan-eye')+dictionary[179]+safe(tips[+step])+'</p><button class="lineLink" data-cmd="twopane:'+(r?[34,11,33][+step]:(+step?f.method:f.figure))+dictionary[180]+I('columns-2',15)+'</button></div></div></section>'
}
function related(a){
 let ids=a.id===0?[100,3,50]:a.similar||a.near||[];
 if(!ids.length)ids=papers.filter(b=>b.id!==a.id&&a.areas.some(k=>b.areas.includes(k))).slice(0,3).map(b=>b.id);
 return '<section class="panel related">'+heading(dictionary[181],'network')+ids.slice(0,3).map(id=>get(id)?'<a href="#paper/'+id+'"><small>'+safe(get(id).slug)+'</small>'+safe(get(id).title)+'</a>':'').join('')+'</section>'
}
function resources(a){
 if(!a.resources)return '';
 return '<section class="panel resources" id="resources">'+heading(dictionary[182],'boxes')+a.resources.map(([label,detail,url],i)=>'<div class="resRow"><span>'+[dictionary[183],dictionary[26],dictionary[184]][i]+'</span>'+ex(url,safe(label),i===1?'gold':'')+'</div>').join('')+
 '<div class="resourceTip">'+safe(a.id===0?dictionary[185]:a.resources[1][1])+dictionary[186]+a.resources.map(([l,t],i)=>'<p><b>'+[dictionary[183],dictionary[26],dictionary[184]][i]+'</b>　'+safe(t)+'</p>').join('')+dictionary[187]
}
function paperHead(a){
 const f=features[a.id];
 const id=arxiv(a);
 const quick=a.resources?.slice(0,a.id===1?1:2).map(([,desc,url],i)=>ex(url,I(i?'database':'github',16)+(i?(a.id===0?dictionary[188]:dictionary[189]) :a.id===1?dictionary[190]:dictionary[191]),'action')).join('')||'';
 return '<div class="paperHead"><div class="by"><b>'+safe(a.kind)+'</b><span>'+safe(f?.label||a.tags.slice(0,2).join(' · '))+'</span><em></em>'+when(a)+(id?'　arXiv '+id:'')+'</div><h1>'+safe(f?f.name+'　'+(a.id===0?dictionary[192]:f.title):a.title)+'</h1>'+(a.author?'<div class="english">'+safe(a.author)+'</div>':'')+'<div class="person">'+safe(f?.authors||a.source)+'</div><div class="paperActions">'+ex(pdf(a),I('file-text',16)+(id?dictionary[193]:dictionary[194]),'action primary')+quick+'<button class="action" data-cmd="cite">'+I('copy',15)+dictionary[195]+mark(a.id)+'</div></div>'
}
function focusRows(cropped){
 return '<span class="rowFocus '+(cropped?'crop':'sheet')+'" data-pair="0" aria-hidden="true"><i></i><i></i></span>'
}
function paired(a){
 const f=features[a.id],n=page,s=n===f.ref,method=n===f.method;
 const notes={'lg-2':dictionary[196],'lg-7':dictionary[197],'pp-8':dictionary[198],'od-5':dictionary[199]};
 const note=notes[f.prefix+'-'+n]||(s?f.insight:method?a.fields[1]:a.id===0&&n===11?dictionary[200]:a.id===0&&n===33?dictionary[201]:n===1?a.fields[0]:n===f.figure||a.id===0&&n===34?f.caution:dictionary[202]);
 return '<div class="paired"><div class="viewer"><div class="viewerBar"><b>'+(s&&a.id!==0?dictionary[203]:dictionary[204])+'</b><div class="pageNums">'+f.pages.map(i=>'<button data-cmd="page:'+i+'" class="'+(i===n?'on':'')+'">'+i+'</button>').join('')+'</div>'+iconBtn('fig:'+f.prefix+'-'+n,dictionary[205],'zoom-in')+'</div><button class="pageImage" data-cmd="fig:'+f.prefix+'-'+n+'">'+rawImg(s&&a.id!==0?f.table:f.prefix+'-'+n,dictionary[206]+n+dictionary[162])+(a.id===0&&s?focusRows(false):'')+'</button>'+(s&&a.id!==0?'<button class="pageImage fullsheet" data-cmd="fig:'+f.prefix+'-'+n+'">'+rawImg(f.prefix+'-'+n,dictionary[207])+'</button>':'')+dictionary[208]+n+dictionary[209]+(s?dictionary[210]:method?dictionary[169]:dictionary[211])+'</span><h2>'+safe(a.slug)+'</h2><p>'+safe(note)+'</p>'+(s?'<div id="stats">'+statsHTML(a,0)+'</div><p>'+safe(a.trial.at(-1))+'</p>':dictionary[212]+safe(a.ask)+'</p>')+ex(pdf(a,n),dictionary[213]+n+dictionary[162],'lineLink')+dictionary[214]
}
function statsHTML(a,n){
 const div=document.createElement('div');div.innerHTML=chart(a,n);return div.querySelector('#stats')?.innerHTML||''
}
function story(){
 const a=get(key),f=features[a.id],s=(part==='resources'?'read':part)||'read';
 const top=f?'<div class="paperTabs">'+['read','compare','evidence'].map((k,i)=>'<a class="'+(s===k?'on':'')+'" href="#paper/'+a.id+'/'+k+'">'+I(['text-align-start','columns-2','chart-no-axes-column'][i],17)+sections[i]+'</a>').join('')+'</div>':'';
 const notes=(!f?dictionary[215]+a.fields.map((t,i)=>'<h3>'+((a.kind===dictionary[5]||!isPaper(a))?[dictionary[216],dictionary[217],dictionary[218]]:[dictionary[219],dictionary[220],dictionary[221]])[i]+'</h3><p>'+safe(t)+'</p>'+(a.kind===dictionary[5]&&i===1?dictionary[222]:'')).join(''):'');
 let outline=(f?[['case',dictionary[223]],['method',dictionary[224]]]:[]).concat(a.trial?[['evidence',dictionary[225]]]:[]).concat([['bodyText',isPaper(a)?dictionary[226]:dictionary[227]],['sources',dictionary[228]]]);
 const toc='<section class="panel toc">'+heading(dictionary[229],'list')+outline.map(([k,t],i)=>'<button data-cmd="jump:'+k+'"><span>0'+(i+1)+'</span>'+t+'</button>').join('')+'</section>';
 const body='<div class="prose"><div class="leadText">'+safe(a.summary)+'</div><a class="promote" href="/classic.html#read/'+a.uid+dictionary[230]+notes+(f?evidenceView(a)+dictionary[231]+safe(a.fields[1])+'</p>'+figBlock(f.diagram,dictionary[232]+f.method+dictionary[162])+'<p>'+safe(f.insight)+'</p></section>':'')+chart(a)+'<section id="bodyText"><h2>'+(isPaper(a)?dictionary[226]:dictionary[227])+'</h2>'+articleBody(a)+'</section>'+(a.test?dictionary[233]+safe(a.test)+'</div>':'')+dictionary[234]+a.links.map(([t,u])=>ex(u,safe(t),'source')).join('')+(a.ask?'<p>'+safe(a.ask)+'</p><button class="action" data-cmd="question">'+I('copy',16)+dictionary[235]:'')+'</section></div>';
 if(f&&s==='compare')return '<div class="readerCompare">'+paperHead(a)+top+paired(a)+'</div>';
 return '<div class="paperLayout"><article>'+paperHead(a)+top+(f&&s==='evidence'?'<div class="prose solo">'+chart(a)+'<button data-cmd="twopane:'+f.ref+'" class="action">'+I('columns-2',16)+dictionary[236]:body)+'</article><aside class="rail">'+resources(a)+(f&&s==='evidence'?'':toc)+related(a)+'</aside></div>'
}
function rerender(){
 document.body.classList.toggle('dark',!!prefs.dark);document.body.classList.toggle('reading',view==='paper');
 let main=view==='sources'?sourcesView():view==='home'?home():view==='quick'?pathView():view==='github'?repoView():view==='paper'?story():view==='archive'?archive():filterRows();
 app.innerHTML=side()+'<div class="shell">'+chrome()+'<main>'+main+dictionary[237]+modes.map(([k,t,i])=>'<a class="'+(k===view?'active':'')+'" href="#'+k+'">'+I(i,18)+t+'</a>').join('')+'</div>';
 drawImgs(app);document.title=(view==='paper'?get(key).slug:sectionName())+' · LLMAN';
}
function route(){
 const hash=location.hash.slice(1)||'home';
 if(lastHome)positions.set(lastHome,window.scrollY);
 const prev=view,[v,k='',s='']=hash.split('/');
 view=['paper','sources','all','quick','library','github','topic','archive','issue','saved'].includes(v)?v:'home';
 if(view==='paper'&&(!/^\d+$/.test(k)||!get(k)))view='home';key=k;part=s;
 if(view==='sources'&&prev!=='paper'&&k==='alphaXiv')Object.assign(feedState,{source:k,tab:'all',q:'',topic:'',page:1});
 if(view==='paper'&&prev!=='paper')articleOrigin=lastHome||'home';
 if(view==='paper'&&features[key]&&part==='compare'){
  const f=features[key];page=f.pages.includes(Number(hash.split('/')[3]))?Number(hash.split('/')[3]):f.ref
 }
 if(!(prev==='paper'&&articleOrigin===hash))scope='all';
 lastHome=hash;document.body.classList.remove('openNav');pop.close();rerender();
 window.scrollTo(0,prev==='paper'&&articleOrigin===hash?(positions.get(hash)||0):0);
 if(view==='paper'&&part==='resources')jump('resources');
}
function modal(html,cls=''){
 pop.className=cls;pop.innerHTML='<div class="popup">'+iconBtn('close',dictionary[238],'x','exit')+html+'</div>';drawImgs(pop);if(!pop.open)pop.showModal();pop.scrollTop=0
}
function results(){
 const terms=$('#find').value.trim().toLowerCase().split(/\s+/);
 const matches=arr=>terms.every(t=>arr.join(' ').toLowerCase().includes(t));
 let found=papers.filter(a=>matches([a.slug,a.title,a.author,a.summary,...(a.fields||[]),...(a.trial||[]).flat(),...a.tags,...a.links.flat(),...a.body]));
 let cand=candidates.filter(a=>matches([a.title,a.id,...a.hits.flat()]));
 let gh=[...new Map([...projects.flatMap(x=>x.rows),...Object.values(charts).flat()].filter(r=>matches([r.name,r.description])).map(r=>[r.name,r])).values()];
 const block=(label,items)=>items.length?'<h4>'+label+' · '+items.length+'</h4>'+items.join(''):'';
 $('#results').innerHTML=block(dictionary[239],found.map(a=>'<a href="#paper/'+a.id+'"><small>'+when(a)+'　'+safe(a.slug)+'</small>'+safe(a.title)+'</a>'))+block(dictionary[70],cand.map(p=>ex(dictionary[127]+p.id,safe(p.title))))+block(dictionary[240],gh.map(r=>ex(dictionary[109]+r.name,safe(r.name))))||dictionary[241]
}
function search(){
 modal(dictionary[242]);$('#find').oninput=results;$('#find').focus();results()
}
async function clip(s){
 try{await navigator.clipboard.writeText(s);toast(dictionary[243])}catch{modal(dictionary[244]+safe(s)+'</textarea>');pop.querySelector('textarea').select()}
}
function expand(k){
 const [prefix,num]=k.split('-');
 let owner=features[key]&&view==='paper'?+key:0;
 if(['pp','od','lg'].includes(prefix))owner={pp:1,od:2,lg:0}[prefix];
 const a=get(owner),n=Number(num)||({g4:34,city:11,g3:33,method:5,t3:12,pp:7,pm:3,pt:6,forest:1,ft:8,fm:4})[k]||1;
 modal('<div class="figureHeader"><b>'+safe(a.slug)+dictionary[245]+n+dictionary[246]+ex(pdf(a,n),dictionary[12])+iconBtn('zoom',dictionary[247],'zoom-in')+'</div><div id="fullImage">'+rawImg(k,dictionary[29])+'</div>','lightbox')
}
document.addEventListener('input',e=>{if(e.target.matches('.slider input'))e.target.closest('.slider').style.setProperty('--pos',e.target.value+'%')});
document.addEventListener('click',e=>{
 const a=e.target.closest('a');if(a){document.body.classList.remove('openNav');if(a.hash&&a.origin===location.origin)pop.close();return}
 if(e.target===pop){pop.close();return}
 const btn=e.target.closest('button[data-cmd]');if(!btn)return;
 const [cmd,val]=btn.dataset.cmd.split(':'),p=get(key);
 if(['feedTab','feedPage','site','topicPick','clearFilters','boost','skip','later','feedHealth'].includes(cmd))return feedAction(cmd,val);
 if(cmd==='lock'){if(confirm(dictionary[248]))lockDevice();return}
 if(cmd==='menu')document.body.classList.toggle('openNav');
 else if(cmd==='theme'){prefs.dark=!prefs.dark;persist();document.body.classList.toggle('dark',prefs.dark);btn.innerHTML=I(prefs.dark?'sun':'moon')}
 else if(cmd==='save'||cmd==='queue'){
  const arr=cmd==='save'?prefs.saves:prefs.queue,id=cmd==='save'?Number(val):val,yes=!arr.includes(id);
  if(yes)arr.push(id);else arr.splice(arr.indexOf(id),1);persist();
  if(view==='saved'||scope==='queue')rerender();
  else if(cmd==='save'){$$('[data-cmd="save:'+id+'"]').forEach(n=>n.outerHTML=mark(id));$('#side nav a[href="#saved"] small').textContent=arr.length}
  else{btn.classList.toggle('marked',yes);btn.innerHTML=I(yes?'check':'bookmark');btn.title=yes?dictionary[128]:dictionary[129];btn.setAttribute('aria-label',btn.title)}
  toast(yes?(cmd==='save'?dictionary[249]:dictionary[250]):dictionary[251])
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
 else if(cmd==='case'){$('#case').outerHTML=evidenceView(p,val);drawImgs($('#case'))}
 else if(cmd==='pair'){$('#stats').innerHTML=statsHTML(p,+val);document.querySelectorAll('.rowFocus').forEach(el=>el.dataset.pair=val)}
 else if(cmd==='twopane')location.hash='paper/'+key+'/compare/'+val;
 else if(cmd==='page'){page=+val;history.replaceState(null,'','#paper/'+key+'/compare/'+page);$('.paired').outerHTML=paired(p);drawImgs($('.paired'));if($('.paired').getBoundingClientRect().top<55)jumpPanel()}
 else if(cmd==='calendar')modal(archive());
 else if(cmd==='about')modal(dictionary[252]+coverage.map(t=>'<p>'+safe(t)+'</p>').join(''));
 else if(cmd==='cite')clip([p.author||p.slug,p.source,p.links[0][1]].join('\n'));
 else if(cmd==='example')clip(p.fields[1]);
 else if(cmd==='question')clip(p.ask+'\n'+(p.trial?.[1]||p.links[0][1]))
});
function jumpPanel(){$('.paired').scrollIntoView({block:'start'})}
window.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}if(e.key==='Escape'){if(pop.open){e.preventDefault();pop.close()}document.body.classList.remove('openNav')}};
history.scrollRestoration='manual';window.onhashchange=route;

// Feedback stays in this browser. List numbers refer to this snapshot, not the published digest.
const feedState={tab:'picks',source:'',topic:'',q:'',page:1};
const entrySites={
 'arXiv':dictionary[253],'RS Daily':dictionary[254],
 'Hugging Face':dictionary[255],'alphaXiv':dictionary[256],
 'AI News Radar':dictionary[257],[dictionary[258]]:dictionary[257],
 [dictionary[259]]:dictionary[257],'Skills':dictionary[260],'GitHub Trending':dictionary[261]
};
function sourceTitle(n){return ({'RS Daily':dictionary[262],'AI News Radar':dictionary[263],'Skills':dictionary[264]})[n]||n}
const feedTopics=[dictionary[38],dictionary[41],dictionary[265],dictionary[39],dictionary[266],dictionary[267],dictionary[268]];
const sourceItems=discovery.items;
const sourceNotes={
 [dictionary[269]]:[dictionary[270],dictionary[271],dictionary[272]],
 [dictionary[273]]:[dictionary[274],dictionary[275],dictionary[276]],
 [dictionary[277]]:[dictionary[278],dictionary[279],dictionary[280]],
 [dictionary[281]]:[dictionary[282],dictionary[283],dictionary[284]],
 [dictionary[285]]:[dictionary[286],dictionary[287],dictionary[288]],
 [dictionary[289]]:[dictionary[290],dictionary[291],dictionary[292]],
 [dictionary[293]]:[dictionary[294],dictionary[295],dictionary[296]],
 [dictionary[297]]:[dictionary[298],dictionary[299],dictionary[300]]
};
const paperByURL=new Map(papers.flatMap(a=>a.links.map(([,url])=>[url,a])));
const relatedStory=r=>paperByURL.get(r.url)||(r.url.startsWith(dictionary[127])?lookup.get(r.url.split('/').pop()):undefined);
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
  const status=(r.firstPublished?dictionary[301]+r.firstPublished+' · ':'')+(a?(isToday(r)?dictionary[302]:dictionary[303]):r.recent?dictionary[303]:r.supplement?dictionary[304]:r.backfill?dictionary[305]:dictionary[306]);
  const note=r.kind===dictionary[104]?sourceNotes[r.url.split('/').pop()]:null;
  const meta=r.origins.map(([n,t])=>'<p>'+safe(n)+(t?'　'+safe(t):'')+'</p>').join('');
  return '<article class="leadRow"><div class="by"><b>'+safe(r.kind)+'</b>'+safe(r.channels.map(sourceTitle).join(' · '))+'<em></em>'+safe(origin)+'<span>'+status+'</span></div>'+
   '<h3>'+ex(r.url,safe(note?.[0]||r.title))+'</h3>'+(note?'<small>'+safe(r.title)+dictionary[307]+safe(note[1])+dictionary[308]+safe(note[2])+'</p></div>':'')+'<div class="trigger">'+(r.topic!==dictionary[309]?'<strong>'+safe(r.topics.join(' · '))+'</strong> · ':'')+safe(r.reason)+'</div>'+
   '<div class="leadOps">'+(a?'<a href="#paper/'+a.id+'">'+I('book-open-text',15)+dictionary[310]:'')+
   '<button data-cmd="later:'+i+'" aria-pressed="'+star+'">'+I(star?'check':'bookmark',14)+(star?dictionary[311]:dictionary[312])+'</button>'+
   (r.topic!==dictionary[309]?'<button data-cmd="boost:'+i+'" aria-pressed="'+boost+'">'+I('trending-up',15)+(boost?dictionary[313]:dictionary[314])+'</button>':'')+
   '<button data-cmd="skip:'+i+'">'+I(minus?'history':'x',14)+(minus?dictionary[315]:dictionary[316])+'</button></div>'+
   dictionary[317]+(r.also.length?dictionary[318]+r.also.length+dictionary[319]:'')+'</summary>'+meta+r.also.map(link=>ex(link,safe(new URL(link).hostname),'source')).join('')+'</details></article>';
 }).join('');
 return dictionary[320]+rows.length+dictionary[321]+(rows.length?dictionary[245]+(offset+1)+'–'+Math.min(offset+20,rows.length)+dictionary[321]:'')+dictionary[322]+
 (hits||'<div class="empty">'+(fm.source==='alphaXiv'&&!sourceCounts('alphaXiv')?dictionary[323]:fm.topic===dictionary[38]?dictionary[324]:dictionary[325])+dictionary[326])+
 (rows.length>20?'<div class="pages"><button class="quiet" data-cmd="feedPage:-1" '+(offset?'':'disabled')+dictionary[327]+fm.page+' / '+Math.ceil(rows.length/20)+'</small><button class="quiet" data-cmd="feedPage:1" '+(offset+20>=rows.length?'disabled':'')+dictionary[328]:'')
}
function sourcesView(){
 if(discovery.missing)return head(dictionary[22],stamp)+dictionary[329];
 const fm=feedState;
 const t=new Date(Date.parse(discovery.time)+8*3600000).toISOString().slice(0,16).replace('T',' ');
 const links=Object.entries(entrySites).map(([k,url])=>{
  const count=sourceCounts(k);
  return '<div class="siteLine"><button class="'+(fm.source===k?'selected':'')+'" data-cmd="site:'+safe(k)+'">'+safe(sourceTitle(k))+'<small>'+(count||(discovery.sources.find(s=>s.name===k)?.status||dictionary[330]))+'</small></button>'+ex(url,dictionary[331]+safe(sourceTitle(k))+dictionary[332]+I('external-link',14)+'</span>', 'visit')+'</div>'
 }).join('');
 const time=s=>s.date?.includes('T')&&Number.isFinite(Date.parse(s.date))?new Date(Date.parse(s.date)+28800000).toISOString().slice(5,16).replace('T',' '):s.date||'';
 const health=discovery.sources.map(s=>'<div><b>'+safe(s.name)+'</b> · '+s.count+dictionary[333]+safe([s.channel,time(s),s.cached?dictionary[334]+new Date(Date.parse(s.cached)+28800000).toISOString().slice(11,16):'',s.note||s.status].filter(Boolean).join(' / '))+'</div>').join('');
 return head(dictionary[22],dictionary[335]+t+dictionary[336]+sourceItems.length+dictionary[337],'<button class="quiet" data-cmd="feedHealth">'+I('radar',16)+dictionary[338])+
 '<div class="layout news"><div><div class="feedtabs">'+segment('feedTab',[['picks',dictionary[339]],['all',dictionary[130]],['linked',dictionary[340]],['read',dictionary[312]],['skip',dictionary[341]]],fm.tab)+'</div>'+
 '<div class="newsQuery">'+I('search',17)+dictionary[342]+safe(fm.q)+dictionary[343]+Object.keys(entrySites).map(k=>'<option value="'+safe(k)+'" '+(k===fm.source?'selected':'')+'>'+safe(sourceTitle(k))+'</option>').join('')+'</select></div>'+
 '<div class="feedChips">'+['',...feedTopics].map((t,i)=>'<button class="'+(t===fm.topic?'selected':'')+'" data-cmd="topicPick:'+i+'">'+(t||dictionary[344])+(prefs.boost.includes(t)?' ↑':'')+'</button>').join('')+'</div>'+
 '<section id="matches">'+feedRows()+'</section></div><aside class="rail"><section class="panel">'+heading(dictionary[345],'panels-top-left')+links+
 dictionary[346]+heading(dictionary[347],'list-filter')+
 dictionary[348]+health+'</template>';
}
function feedAction(cmd,val){
 const fm=feedState,r=sourceItems[Number(val)];
 if(cmd==='feedHealth'){modal(dictionary[349]+$('#health').innerHTML+'</div>');return}
 if(cmd==='feedPage'){fm.page+=Number(val);$('#matches').innerHTML=feedRows();jump('matches');return}
 if(cmd==='feedTab'){fm.tab=val;fm.source='';fm.q='';fm.topic=''}
 if(cmd==='clearFilters'){fm.q='';fm.topic='';fm.source=''}
 if(cmd==='site'){fm.source=fm.source===val?'':val;fm.tab='all';fm.topic='';fm.q=''}
 if(cmd==='topicPick')fm.topic=['',...feedTopics][+val];
 if(['boost','skip','later'].includes(cmd)){
  if(!r)return;
  const list=prefs[cmd],x=cmd==='boost'?r.topic:r.url,j=list.indexOf(x);
  if(j===-1)list.push(x);else list.splice(j,1);
  persist();toast(cmd==='boost'?(j===-1?dictionary[350]+r.topic+'」':dictionary[351]):cmd==='skip'?(j===-1?dictionary[352]:dictionary[353]):(j===-1?dictionary[354]:dictionary[355]));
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

route();
}
