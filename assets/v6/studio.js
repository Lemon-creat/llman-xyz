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
function canonical(input){
 try{
  const u=new URL(input);
  if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.')||!/[a-z]$/i.test(u.hostname)||/\.(local|internal|localhost)$/i.test(u.hostname))return '';
  const a=(/^(?:www\.|export\.)?arxiv\.org$/.test(u.hostname)&&u.pathname.match(/^\/(?:pdf|abs|html)\/(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?\/?$/))||
   (['huggingface.co','alphaxiv.org','www.alphaxiv.org'].includes(u.hostname)&&u.pathname.match(/^\/(?:papers|abs|overview)\/(\d{4}\.\d{4,5})(?:v\d+)?\/?$/));
  if(a)return dictionary[0]+a[1];
  u.hash='';
  for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid$|gclid$)/i.test(k))u.searchParams.delete(k);
  if(u.hostname==='github.com'&&/^\/[\w.-]+\/[\w.-]+\/?$/.test(u.pathname))u.pathname=u.pathname.toLowerCase().replace(/\/$/,'');
  return u.href;
 }catch{return ''}
}

// This module is also embedded by preview/release.mjs.
const preferenceTopics=[dictionary[1],dictionary[2],dictionary[3],dictionary[4],dictionary[5],dictionary[6],dictionary[7]];
function validUID(s){
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d-(?:0|[1-9]\d{0,8})$/.test(s))return false;
 const day=s.slice(0,10),t=Date.parse(day);
 return Number.isFinite(t)&&new Date(t).toISOString().startsWith(day);
}
function preferenceURL(s){
 if(typeof s!=='string'||s.length>4096||!s.startsWith(dictionary[8])||/[\s<>"'\\\x00-\x1f]|%(?:3c|3e|22|27)/i.test(s))return '';
 return canonical(s);
}
function sanitizePreferences(input){
 const data=input?.version===1?input:{};
 function list(key,check){
  const result=new Set();
  if(Array.isArray(data[key]))for(const value of data[key]){
   if(typeof value!=='string')continue;
   const clean=check(value);
   if(clean)result.add(clean);
   if(result.size===2000)break;
  }
  return [...result];
 }
 const read={};
 const progress=data.read??data.readerProgress;
 if(progress&&typeof progress==='object'&&!Array.isArray(progress)){
  let count=0;
  for(const [uid,p] of Object.entries(progress)){
   if(!validUID(uid))continue;
   const item=typeof p==='number'?{at:p,done:true,ratio:1}:p;
   if(!Number.isSafeInteger(item?.at)||item.at<0||item.at>8640000000000000||typeof item.done!=='boolean')continue;
   const ratio=item.ratio??Number(item.done);
   if(!Number.isFinite(ratio)||ratio<0||ratio>1)continue;
   read[uid]={at:item.at,done:item.done,ratio};
   if(++count===2000)break;
  }
 }
 return {version:1,saves:list('saves',s=>validUID(s)&&s),queue:list('queue',s=>/^\d{4}\.\d{4,5}$/.test(s)&&s),
  boost:list('boost',s=>preferenceTopics.includes(s)&&s),skip:list('skip',preferenceURL),later:list('later',preferenceURL),read};
}

const latest=issues[0],stamp=latest.date,initial=stamp===dictionary[9];
const storyID=(date,n)=>date===dictionary[9]?n:date===dictionary[10]?100+n:Number(date.replaceAll('-',''))*1000+n;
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
 if(!fetching)fetching=client.snapshot().then(data=>initial&&data.missing?openAsset(media[dictionary[11]]):data)
  .then(data=>{discovery=data;sourceItems=data.items}).catch(e=>{fetching=null;throw e});
 await fetching;
}
async function prepare(v,k){
 if(v==='issue')await ensureIssue(k);
 if(v==='sources')await ensureDiscovery();
 if(v==='github')await Promise.all(changes.map(c=>ensureIssue(dateOf(c.ref))));
 if(['library','topic','saved','compare','matrix'].includes(v))await ensureAllIssues();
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
 return Number(month)+dictionary[12]+Number(day)+dictionary[13]+weekday;
};
const issueLabel=i=>i.date+'　/　VOL. '+i.num;

const storeJSON=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
const mapIDs=vals=>vals.filter(k=>Number(k.slice(11))<byDate(k.slice(0,10))?.count).map(byRef);
const bookmarkUID=id=>dateOf(id)+'-'+(id-storyID(dateOf(id),0));
function localPreferences(){
 const feeds=storeJSON('llman-feed-preferences',{});
 const clean=sanitizePreferences({...feeds,version:1,saves:storeJSON('stars',[]),queue:storeJSON('queue',[])});
 const {saves,queue,boost,skip,later}=clean;
 return {boost,skip,later,queue,saves:mapIDs(saves),recent:[],dark:localStorage.getItem('theme')==='dark'};
}
const figPromises=new Map();
function drawImgs(root){
 root.querySelectorAll('img[data-fig]').forEach(async im=>{
  if(im.src)return;
  const name=im.dataset.fig;
  if(figs[name]){im.src='data:image/jpeg;base64,'+figs[name];return}
  const ref=media[name];if(!ref)return;
  if(!figPromises.has(ref))figPromises.set(ref,openAsset(ref).then(data=>Object.assign(figs,data)));
  try{await figPromises.get(ref);if(figs[name])im.src='data:image/jpeg;base64,'+figs[name]}
  catch{figPromises.delete(ref);im.alt=dictionary[14];toast(dictionary[15])}
 });
}
function editionHome(){
 const rows=latest.desk?.brief||[],primary=today[rows[0]?.[0]??0];
 const extras=rows.length?rows.slice(1,3).map(r=>today[r[0]]):today.slice(1,3);
 const skill=today.find(a=>a.kind===dictionary[16]);
 return head(dateName(stamp),issueLabel(latest)+dictionary[17]+today.filter(isPaper).length+dictionary[18]+today.filter(a=>!isPaper(a)).length+dictionary[19],tabs())+audioBrief(stamp)+
 '<div class="layout"><div class="maincol"><section class="hero"><div class="heroPhoto dailyArt">'+(primary.figures?'<button class="heroZoom" data-cmd="fig:'+primary.figures.hero+'">'+rawImg(primary.figures.hero,primary.slug)+dictionary[20]+primary.figures.hero+dictionary[21]:illustrations.plate(rows[0]?.[4]||'junction')+dictionary[22])+'</div><div class="heroText"><div class="eyeline"><b>'+I('scan-eye',14)+dictionary[23]+safe(rows[0]?.[1]||primary.tag)+readBadge(primary)+mark(primary.id)+'</div><a href="#paper/'+primary.id+'"><h2>'+safe(rows[0]?.[2]||primary.title)+'</h2></a><div class="slug">'+safe(primary.slug)+'</div><p>'+safe(rows[0]?.[3]||primary.summary)+'</p><div class="actions"><a class="primary" href="#paper/'+primary.id+dictionary[24]+(primary.figures?'<a class="quiet" href="#paper/'+primary.id+dictionary[25]:ex(pdf(primary),dictionary[26],'quiet'))+'</div></div></section>'+
 '<section class="picks">'+heading(dictionary[27],'',dictionary[28])+extras.filter(Boolean).map(a=>feedrow(a)).join('')+'</section>'+
 (skill?'<a href="#paper/'+skill.id+'" class="skill"><b>'+I('scan-line',21)+dictionary[29]+safe(skill.slug)+'</small><strong>'+safe(skill.title)+'</strong></div>'+I('arrow-right')+'</a>':'')+
 dictionary[30]+timeline()+hot()+'</aside></div>'
}
function editionPath(){
 return head(dictionary[31],issueLabel(latest),tabs())+'<div class="layout"><section class="maincol panel path">'+(latest.desk?.route||[]).map(([n,section,m,t],i)=>'<a href="#paper/'+today[n].id+'/'+section+'"><strong>'+m+dictionary[32]+(i+1)+'　'+safe(today[n].slug)+'</small><h3>'+safe(t)+'</h3></div>'+I('arrow-right')+'</a>').join('')+'</section><aside class="rail">'+timeline()+'</aside></div>'
}
function archive(){
 return head(dictionary[33],dictionary[34])+'<div class="panel archive">'+rows.map((i,ix)=>'<a href="#'+(ix?'issue/'+i.date:'home')+'"><small>'+issueLabel(i)+'</small><h3>'+safe(i.title)+'</h3><span>'+i.count+dictionary[35]).join('')+'</div>'
}
function timeline(){
 if(!changes.length)return '<section class="panel">'+heading(dictionary[36],'radar')+dictionary[37];
 return '<section class="panel">'+heading(dictionary[38],'radar',dictionary[39]+I('chevron-right',14)+'</a>')+
 '<div class="timeline">'+changes.slice(0,3).map(x=>'<a href="#paper/'+x.ref+(x.kind===dictionary[40]?'/resources':'')+'"><div><b>'+safe(x.repo?.split('/')[1]||get(x.ref)?.slug||x.kind)+'</b><time>'+(Number.isFinite(Date.parse(x.at))?new Date(Date.parse(x.at)+28800000).toISOString().slice(11,16):'')+'</time></div><p>'+safe(x.title)+'</p></a>').join('')+'</div></section>'
}
function persist(next=prefs,progressMap){
 const {saves,queue,dark,...feeds}=next;
 const values={'llman-feed-preferences':JSON.stringify(feeds),stars:JSON.stringify(saves.map(bookmarkUID)),
  queue:JSON.stringify(queue),theme:dark?'dark':'light'};
 if(progressMap)values.readerProgress=JSON.stringify(progressMap);
 const previous=new Map();
 try{
  for(const [name,value] of Object.entries(values)){
   const old=localStorage.getItem(name);
   localStorage.setItem(name,value);
   previous.set(name,old);
  }
  return true;
 }catch{
  for(const [name,old] of previous)try{
   if(old===null)localStorage.removeItem(name);else localStorage.setItem(name,old);
  }catch{}
  toast(dictionary[41]);
  return false;
 }
}
function preferenceSnapshot(){
 return sanitizePreferences({...prefs,version:1,saves:prefs.saves.map(bookmarkUID),read:readMap});
}
function importSnapshot(text){
 try{
  if(text.length>16000000)throw Error();
  const raw=JSON.parse(text.replace(/^\uFEFF/,''));
  if(raw?.version!==1||!['saves','queue','boost','skip','later','read','readerProgress'].some(k=>Object.hasOwn(raw,k)))throw Error();
  const input=sanitizePreferences(raw);
  const merge=(a,b)=>[...new Set([...a,...b])].slice(0,Math.max(2000,a.length));
  const next={...prefs,saves:merge(prefs.saves,mapIDs(input.saves))};
  for(const k of ['queue','boost','skip','later'])next[k]=merge(prefs[k],input[k]);
  const merged={...readMap};
  for(const [uid,item] of Object.entries(input.read)){
   if(!merged[uid]||item.at>merged[uid].at)merged[uid]=item;
  }
  if(!persist(next,merged))return;
  prefs=next;
  readMap=merged;
 }catch{
  const warning=dictionary[42];
  if($('#prefsError'))$('#prefsError').textContent=warning;
  else toast(warning);
  return;
 }
 pop.close();
 if(view==='saved')scope='all';
 if(view==='sources')feedState.page=1;
 rerender();
 toast(dictionary[43]+prefs.saves.length+dictionary[44]+Object.values(readMap).filter(p=>p.done).length+dictionary[45]);
}
function exportPrefs(){
 const payload={...preferenceSnapshot(),exportedAt:new Date().toISOString()};
 window.__lastPrefsExport=payload;
 downloadText('llman-preferences-'+stamp+'.json',JSON.stringify(payload,null,2)+'\n','application/json');
}
function prefsModal(){
 document.body.classList.remove('openNav');
 const p=preferenceSnapshot();
 const stats=dictionary[46]+p.saves.length+dictionary[47]+p.queue.length+dictionary[44]+Object.values(p.read).filter(x=>x.done).length+dictionary[48]+p.boost.length+dictionary[49]+p.skip.length+dictionary[50];
 modal(dictionary[51]+stats+'</p>'+
  dictionary[52]+
  syncActions()+dictionary[53]+
  dictionary[54]+
  dictionary[55],'syncDialog');
}
function choosePrefs(){
 let input=$('#prefsFile');
 if(!input){
  input=document.createElement('input');
  input.type='file';input.id='prefsFile';input.hidden=true;input.accept='.json,application/json';
  document.body.append(input);
  input.onchange=async()=>{
   const file=input.files[0];
   if(!file)return;
   try{importSnapshot(file.size<=16000000?await file.text():'')}catch{importSnapshot('')}
  };
 }
 input.value='';
 input.click();
}

let audioCatalog,briefURL='',audioSession=0;
async function ensureAudio(date){
 audioCatalog??=client.audio();
 const meta=(await audioCatalog).items?.[date];
 if(!meta)return null;
 const data=await openAsset(meta.ref);
 if(data.v!==1||data.date!==date||data.mime!=='audio/mpeg'||data.duration!==meta.duration||
    JSON.stringify(data.chapters)!==JSON.stringify(meta.chapters)||!Array.isArray(data.outline))throw Error();
 return data;
}
function disposeAudio(){
 audioSession++;
 const player=document.getElementById('briefAudio');
 if(player){
  player.pause();
  player.removeAttribute('src');
  player.load();
 }
 if(briefURL)URL.revokeObjectURL(briefURL);
 briefURL='';
}
window.addEventListener('pagehide',()=>{
 disposeAudio();
 audioCatalog=null;
 const bar=$('#audioBrief');
 if(bar)bar.outerHTML=audioBrief(bar.dataset.date);
});
function audioBrief(date){
 return '<section class="panel audioBrief" id="audioBrief" data-date="'+safe(date)+'">'+
  '<div class="audioHead"><div class="audioTitle"><b>'+I('headphones',16)+dictionary[56]+
  dictionary[57]+
  '<div class="audioOps"><button class="action primary" data-cmd="playAudio:'+safe(date)+'">'+
  I('play',15)+(date===stamp?dictionary[58]:dictionary[59])+'</button></div></div></section>';
}
const briefTime=sec=>[Math.floor(sec/60),Math.floor(sec%60)].map(n=>String(n).padStart(2,'0')).join(':');
async function playAudio(date){
 const bar=$('#audioBrief');
 if(!bar||bar.dataset.date!==date)return;
 disposeAudio();
 const ticket=audioSession,ops=bar.querySelector('.audioOps');
 ops.innerHTML=dictionary[60];
 try{
  const data=await ensureAudio(date);
  if(ticket!==audioSession||!bar.isConnected)return;
  if(!data){ops.innerHTML=dictionary[61];return}
  const bytes=Uint8Array.from(atob(data.audio),c=>c.charCodeAt(0));
  briefURL=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
  const chapters=data.chapters.map(([sec,label,n])=>{
   const paper=n>=0?get(storyID(date,n)):null;
   return '<div><button data-cmd="audioSeek:'+sec+'"><time>'+briefTime(sec)+'</time>'+safe(label)+'</button>'+
    (paper?dictionary[62]+safe(paper.slug)+'" href="#paper/'+paper.id+'">'+I('arrow-right',14)+'</a>':'')+'</div>';
  }).join('');
  bar.innerHTML='<div class="audioHead"><div class="audioTitle"><b>'+I('volume-2',16)+dictionary[63]+
   briefTime(data.duration)+dictionary[64]+safe(briefURL)+'"></audio>'+
   dictionary[65]+[1,1.25,1.5].map(r=>
    '<button data-cmd="audioRate:'+r+'" aria-pressed="'+(r===1)+'">'+r+'×</button>').join('')+'</div></div>'+
   '<div class="audioChapters">'+chapters+dictionary[66]+
   data.outline.map((s,i)=>'<p><b>'+safe(data.chapters[i][1])+'</b>'+safe(s)+'</p>').join('')+'</details>';
  const player=$('#briefAudio');
  player.ontimeupdate=()=>{
   const i=data.chapters.findLastIndex(([sec])=>sec<=player.currentTime);
   bar.querySelectorAll('[data-cmd^="audioSeek:"]').forEach((el,n)=>el.setAttribute('aria-current',String(n===i)));
  };
  player.play().catch(()=>{});
 }catch{
  if(ticket!==audioSession)return;
  disposeAudio();
  bar.outerHTML=audioBrief(date);
  toast(dictionary[67]);
 }
}

'use strict';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app'),pop=$('#pop');
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=(k,z=18)=>'<svg width="'+z+'" height="'+z+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+svg[k]+'</svg>';
const iconBtn=(cmd,label,name,opt='')=>'<button data-cmd="'+cmd+'" class="icon '+opt+'" aria-label="'+label+'" title="'+label+'">'+I(name)+'</button>';
const ex=(u,t,cls='')=>u?.startsWith(dictionary[8])?'<a class="'+cls+'" target="_blank" rel="noreferrer noopener" href="'+safe(u)+'">'+t+' '+I('arrow-up-right',14)+'</a>':'';
const rawImg=(id,alt=dictionary[68])=>'<img alt="'+safe(alt)+'" data-fig="'+id+'">';

const get=id=>papers.find(a=>a.id===Number(id));
const issueId=a=>a.issue,when=a=>a.date.slice(5).replace('-','.');
const isPaper=a=>[dictionary[69],dictionary[70],dictionary[71],dictionary[72]].includes(a.kind);
const arxiv=a=>a.links.map(([,u])=>u.match(/^https:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})/)?.[1]).find(Boolean);
const pdf=(a,num=1)=>{
 const url=a.links.find(([,u])=>/arxiv\.org\/pdf\//.test(u))?.[1]||a.links[0][1];
 return /arxiv\.org\/(?:abs|pdf)\//.test(url)?url.split('#')[0].replace('/abs/','/pdf/')+'#page='+num:url;
};
const lookup=new Map(papers.filter(isPaper).filter(arxiv).map(a=>[arxiv(a),a]));
let prefs=localPreferences();

function mark(id){return iconBtn('save:'+id,prefs.saves.includes(id)?dictionary[73]:dictionary[74],'bookmark',prefs.saves.includes(id)?'marked':'')}
let timer;function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('show'),1700)}
let view='',key='',part='',period='daily',scope='all',sub='all',curRepo='',big=false,positions=new Map(),lastHome='',articleOrigin='',paperSection='',q='',page=1;
const lanes=[['earth',dictionary[75],'#0891b2'],['roads',dictionary[1],'#3674e9'],['gen',dictionary[3],'#9563e5'],['control',dictionary[76],'#bf70ad'],['shape',dictionary[4],'#10a389'],['transfer',dictionary[77],'#df7c36'],['tools',dictionary[78],'#d05683']];
const features={
0:{title:dictionary[79],heading:dictionary[80],name:dictionary[81],label:dictionary[82],subtitle:dictionary[83],authors:'Zhengyang Wei · Renzhi Jing · Yiyi He · Jenny Suckale',field:dictionary[84],pages:[1,2,5,7,11,12,33,34],prefix:'lg',ref:12,method:5,table:'t3',media:'city',figure:11,diagram:'method',insight:dictionary[85],caution:dictionary[86]},
1:{title:dictionary[87],name:dictionary[88],label:dictionary[89],subtitle:dictionary[90],authors:dictionary[91],field:dictionary[92],pages:[1,3,6,7,8],prefix:'pp',ref:6,method:3,table:'pt',media:'pp',figure:7,diagram:'pm',insight:dictionary[93],caution:dictionary[94]},
2:{title:dictionary[95],name:dictionary[96],label:dictionary[97],subtitle:dictionary[98],authors:dictionary[99],field:dictionary[100],pages:[1,4,5,8],prefix:'od',ref:8,method:4,table:'ft',media:'forest',figure:1,diagram:'fm',insight:dictionary[101],caution:dictionary[102]}
};
const thumb={1:'bird',2:'fire',3:'dt'};
const modes=[['home',dictionary[103],'panels-top-left'],['all',dictionary[104],'newspaper'],['matrix',dictionary[105],'table-2'],['sources',dictionary[36],'radar'],['library',dictionary[106],'library-big'],['github',dictionary[107],'github'],['saved',dictionary[108],'bookmark']];
function brand(){return dictionary[109]}
function side(){
return '<aside id="side">'+brand()+dictionary[110]+modes.map(([k,t,i])=>'<a href="#'+k+'" class="'+(view===k?'active':'')+'" title="'+t+'">'+I(i)+'<span>'+t+'</span>'+(k==='home'?'<b class="liveDot"></b>':k==='library'||k==='saved'?'<small>'+(k==='library'?candidates.length:prefs.saves.length)+'</small>':'')+'</a>').join('')+dictionary[111]+lanes.map(([k,t,c])=>'<a href="#topic/'+k+'" class="'+(view==='topic'&&key===k?'active':'')+'" title="'+t+'"><b style="--dot:'+c+'"></b><span>'+t+'</span></a>').join('')+dictionary[112]+I('panels-top-left')+dictionary[113]+(typeof prefsModal==='function'?dictionary[114]+I('refresh-cw')+dictionary[115]:'')+dictionary[116]+I('history')+dictionary[117]+I('info')+dictionary[118]
}
const sectionName=()=>view==='compare'?dictionary[119]:modes.find(([k])=>k===view)?.[1]||({paper:dictionary[120],topic:lanes.find(([k])=>k===key)?.[1],archive:dictionary[33],issue:dictionary[121],quick:dictionary[31]})[view]||dictionary[122];
function chrome(){
return '<header><div class="topLeft">'+iconBtn('menu',dictionary[123],'menu','mob')+(view==='paper'?'<button class="back" data-cmd="back">'+I('arrow-left')+dictionary[124]+safe(get(key).slug)+'</span>':dictionary[125]+safe(sectionName())+'</strong>')+dictionary[126]+I('search',16)+dictionary[127]+iconBtn('theme',dictionary[128],prefs.dark?'sun':'moon')+iconBtn('calendar',dictionary[129],'calendar-days')+iconBtn('lock',dictionary[130],'lock-keyhole')+'</div></header>'
}
function tabs(){
return '<div class="segments">'+[['home',dictionary[131]],['quick',dictionary[31]],['all',dictionary[132]+today.length]].map(([k,t])=>'<a href="#'+k+'" class="'+(view===k?'on':'')+'">'+t+'</a>').join('')+'</div>'}
function head(title,sub,actions=''){return '<div class="head"><div><h1>'+safe(title)+'</h1><div class="subtitle">'+sub+'</div></div>'+actions+'</div>'}
function slider(index=0){
 let f=index===0?'':'2';return '<div class="slider" style="--pos:45%"><div class="under">'+rawImg('pred'+f,dictionary[133])+'</div><div class="above">'+rawImg('raw'+f,dictionary[134])+dictionary[135]+I('chevrons-left-right',19)+dictionary[136]
}
function hero(){
 const f=features[0];
 return '<section class="hero"><div class="heroPhoto">'+slider()+dictionary[137]+I('expand',14)+dictionary[138]+I('scan-eye',14)+dictionary[139]+mark(0)+'</div><a href="#paper/0"><h2>'+f.title+dictionary[140]+f.subtitle+'</p><div class="actions"><a class="primary" href="#paper/0">'+I('book-open-text',16)+dictionary[141]+I('chart-no-axes-column',16)+dictionary[142]
}
function heading(t,icon='',r=''){return '<div class="secHead"><h2>'+(icon?I(icon,19):'')+t+'</h2>'+r+'</div>'}
function feedrow(a,alt=false){
 const image=a.figures?.thumb||thumb[a.id],f=features[a.id],title=alt&&f?f.title:a.title;
 return '<article class="feedrow">'+(image?'<a href="#paper/'+a.id+'" class="thumb">'+rawImg(image,a.slug+dictionary[143])+'</a>':'')+
 '<div class="rowCopy"><div class="by"><b>'+safe(a.kind)+'</b>'+readBadge(a)+'<em></em>'+safe(f?.label||a.tags.filter(t=>t!==dictionary[144]).slice(0,2).join(' · '))+'<em></em><span>'+safe(a.slug)+'</span></div><a href="#paper/'+a.id+'"><h3>'+safe(title)+'</h3></a><p>'+safe(alt&&f?f.subtitle:a.summary)+'</p></div>'+mark(a.id)+'</article>'
}
function segment(name,opts,selected){return '<div class="miniTabs">'+opts.map(([k,t])=>'<button data-cmd="'+name+':'+k+'" aria-pressed="'+(selected===k)+'">'+safe(t)+'</button>').join('')+'</div>'}
function hot(bare=false){
 const opts=[['daily',dictionary[145]],['weekly',dictionary[146]],['monthly',dictionary[147]]];
 return '<section id="hot" class="panel">'+heading(dictionary[148],'github',segment('period',opts,period))+'<div class="trendList">'+charts[period].slice(0,bare?100:5).map((r,i)=>ex(dictionary[149]+r.name,'<span class="ordinal">'+String(i+1).padStart(2,'0')+'</span><div><b>'+safe(r.name.split('/')[1])+'</b><small>'+safe(r.name.split('/')[0])+(bare?' · '+safe(r.description):'')+'</small></div><span class="gain">'+I('star',13)+' +'+r.gain.toLocaleString('en-US')+'</span>','trend')).join('')+dictionary[150]+stamp+dictionary[151]
}
function home(){
 if(!initial)return editionHome();
 return head(dictionary[152],dictionary[153],tabs())+
 '<div class="layout"><div class="maincol">'+hero()+'<section class="picks">'+heading(dictionary[154],'', dictionary[155]+I('arrow-right',15)+'</a>')+feedrow(get(1),true)+feedrow(get(2),true)+'</section><a href="#paper/67" class="skill"><b>'+I('scan-line',21)+dictionary[156]+I('arrow-right')+dictionary[157]+timeline()+hot()+'</aside></div>'}
function pathView(){
 if(!initial)return editionPath();
 return head(dictionary[31],dictionary[158],tabs())+'<div class="layout"><section class="maincol panel path">'+[['04','0',dictionary[159],dictionary[160]],['04','0/evidence',dictionary[161],dictionary[162]],['03','50',dictionary[163],dictionary[164]],['04','2/evidence',dictionary[165],dictionary[166]]].map(([m,id,k,t],i)=>'<a href="#paper/'+id+'"><strong>'+m+dictionary[32]+(i+1)+'　'+k+'</small><h3>'+t+'</h3></div>'+I('arrow-right')+'</a>').join('')+'</section><aside class="rail">'+timeline()+'</aside></div>'}
function libraryRow(p){
 const a=lookup.get(p.id),on=prefs.queue.includes(p.id);
 return '<div class="candidate"><div><small>arXiv '+p.id+'　/　'+p.date+'</small><h3>'+ex(dictionary[0]+p.id,safe(p.title))+'</h3><p>'+p.hits.map(h=>safe(h.join(' · '))).join('　')+'</p>'+(a?'<a class="promote" href="#paper/'+a.id+'">'+I('book-open-text',16)+safe(a.kind)+'　'+safe(a.title)+' →</a>':'')+'</div>'+iconBtn('queue:'+p.id,on?dictionary[167]:dictionary[168],on?'check':'bookmark',on?'marked':'')+'</div>'
}
function filterRows(){
 let islib=view==='library',arr=islib?[...candidates].sort((a,b)=>Number(lookup.has(b.id))-Number(lookup.has(a.id))):view==='topic'?papers.filter(a=>a.areas.includes(key)):view==='saved'?papers.filter(a=>prefs.saves.includes(a.id)):papers.filter(a=>a.date===(view==='issue'?key:stamp));
 const types=islib?[['all',dictionary[169],()=>true],['prom',dictionary[170],p=>lookup.has(p.id)],['new',dictionary[171],p=>!lookup.has(p.id)],['queue',dictionary[172],p=>prefs.queue.includes(p.id)]]:[['all',dictionary[169],()=>true],['unread',dictionary[173],a=>!done(a)],['paper',dictionary[144],isPaper],['long',dictionary[69],a=>a.kind===dictionary[69]],['code','GitHub',a=>a.tags.includes('GitHub')],['skill','Skills',a=>a.tags.includes('Skills')]];
 const chosen=issues.find(i=>i.date===key)||latest;const title=view==='issue'?dateName(chosen.date):sectionName();
 let suffix=islib?dictionary[174]:view==='saved'?dictionary[175]:view==='topic'?dictionary[176]:issueLabel(chosen);
 const rows=arr.filter((types.find(([k])=>k===scope)||types[0])[2]);
 return head(title,suffix,view==='all'?tabs():view==='saved'?syncActions():'')+
 (view==='issue'&&typeof audioBrief==='function'&&byDate(key)?audioBrief(key):'')+'<div class="layout"><div class="maincol">'+(view==='topic'?trail():'')+(view==='issue'&&get(0)?.date===key?hero():'')+'<div class="filter">'+segment('scope',types.map(([k,t,f])=>[k,t+' '+arr.filter(f).length]),scope)+'</div><div class="listing">'+(rows.map(a=>islib?libraryRow(a):feedrow(a)).join('')||dictionary[177])+'</div></div><aside class="rail">'+(islib?dictionary[178]:timeline())+hot()+'</aside></div>'
}
function review(name){
 const v=typeof latest!=='undefined'&&latest.reviews?.[name];
 return v?dictionary[179]+safe(v)+'</div>':'';
}
function reviewList(){
 if(typeof latest==='undefined')return '';
 return Object.keys(latest.reviews||{}).map(name=>'<section class="panel reviewCard">'+ex(dictionary[149]+name,safe(name),'lineLink')+review(name)+'</section>').join('');
}
function repoView(){
 let opts=[['trending',dictionary[180]],['activity',dictionary[181]],['topics',dictionary[182]]];
 return head(dictionary[107],'GitHub　/　'+stamp+dictionary[183])+'<div class="filter">'+segment('channel',opts,key||'trending')+'</div><div class="layout"><div class="maincol">'+(key==='activity'?changes.map((r,i)=>'<article class="panel update"><small>'+safe(r.repo)+'　·　'+safe(r.kind)+'</small><h3>'+ex(r.url,safe(r.title))+'</h3><p>'+safe(r.body)+'</p><a class="promote" href="#paper/'+r.ref+dictionary[184]+safe(get(r.ref)?.slug)+' →</a></article>').join(''):key==='topics'?'<div class="panel"><div class="filter">'+segment('repo',projects.map((g,i)=>[String(i),g.label]),curRepo||'0')+'</div>'+projects[+curRepo||0].rows.map(x=>'<article class="candidate"><div><small>'+safe(x.created)+'　/　'+safe(x.language)+'　 ★ '+x.stars+'</small><h3>'+ex(dictionary[149]+x.name,safe(x.name))+'</h3><p>'+safe(x.description||dictionary[185])+'</p>'+review(x.name)+'</div></article>').join('')+'</div>':hot(true)+reviewList())+'</div><aside class="rail">'+timeline()+'</aside></div>'}
const sections=[dictionary[69],dictionary[186],dictionary[187]];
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
 const opt=[[[0,1,dictionary[188]],[4,3,'G → F'],[0,2,dictionary[189]]],[[0,1,'VAE → Perceiver']],[[0,2,dictionary[190]],[0,1,dictionary[191]]]][a.id];
 let template=opt?'':plotHTML(a,b);
 if(opt){
  const [x,y]=opt[b],rows=t.slice(3,-2),isCol=a.id===1;
  let sets=isCol?rows.slice(1).map(r=>[r[0],r[1],r[2]]):rows[0].slice(1).map((s,k)=>[s,a.id===2?'0':rows[x+1][k+1],rows[y+1][k+1]]);
  const parse=n=>parseFloat(String(n).replace('−','-'));
  template='<div class="chart"><div class="chartHead"><b>'+[dictionary[192],dictionary[193],dictionary[194]][a.id]+'</b>'+(opt.length>1?segment('pair',opt.map((p,i)=>[String(i),p[2]]),String(b)):'')+'</div><div class="bars">'+sets.map(([name,one,two])=>{
   let diff=+(parse(two)-parse(one)).toFixed(4),unit=String(one).includes('%')||a.id===2?' pp':'';
   return '<div><small>'+safe(name)+'</small><strong>'+(diff>0?'+':'')+diff+unit+'</strong><span>'+safe(one)+' → '+safe(two)+'</span></div>'
  }).join('')+'</div><p>'+safe([[dictionary[195],dictionary[196],dictionary[197]],[dictionary[198]],[dictionary[199],dictionary[200]]][a.id][b])+'</p></div>'
 }
 return dictionary[201]+safe(t[2])+'</p><div id="stats">'+template+'</div>'+(f?figBlock(f.table,dictionary[202]+f.ref+dictionary[203]):table(t.slice(3,-2)))+ex(t[1],safe(t[0]),'lineLink')+'<p>'+safe(t.at(-2))+dictionary[204]+safe(t.at(-1))+'</div></section>'
}
function figBlock(k,title){
 return '<button class="figBlock" data-cmd="fig:'+k+dictionary[205]+'<div class="figWrap">'+rawImg(k,title)+(k==='t3'?focusRows(true):'')+'</div><span>'+safe(title)+I('expand',15)+'</span></button>'
}
function evidenceView(a,step='0'){
 const f=features[a.id],r=a.id===0;
 if(!f)return '';
 const scenes=r?[dictionary[206],dictionary[207],dictionary[208]]:[dictionary[209],dictionary[210]];
 const panel=r?[slider()+dictionary[211]+I('expand',14)+'</button></div>',figBlock('city',dictionary[212]),figBlock('g3',dictionary[213])][+step]:figBlock(+step?f.diagram:f.media,+step?dictionary[214]+f.method+dictionary[203]:dictionary[215]+f.figure+dictionary[203]);
 const tips=r?[f.caution,dictionary[216],dictionary[217]]:[f.caution,a.fields[1]];
 return '<section id="case"><div class="caseHead"><h2>'+(r?dictionary[218]:dictionary[219])+'</h2>'+segment('case',scenes.map((v,i)=>[String(i),v]),step)+'</div><div class="caseBody '+(r&&step==='0'?'sliding':'')+'"><div>'+panel+'</div><div class="look"><b>'+I('scan-eye')+dictionary[220]+safe(tips[+step])+'</p><button class="lineLink" data-cmd="twopane:'+(r?[34,11,33][+step]:(+step?f.method:f.figure))+dictionary[221]+I('columns-2',15)+'</button></div></div></section>'
}
function related(a){
 const links=new Map();
 const add=(id,tip)=>{if(id!==a.id&&get(id)&&!links.has(id))links.set(id,tip)};
 for(const [uid,tip] of a.lens?.see||[])add(byRef(uid),tip);
 for(const other of papers)if(other.date>a.date){
  const cite=other.lens?.see?.find(([uid])=>uid===a.uid);
  if(cite)add(other.id,dictionary[222]+cite[1]);
 }
 for(const id of a.near||a.similar||[])add(id,dictionary[223]);
 if(a.id===0)for(const id of [100,3,50])add(id,dictionary[224]);
 if(!links.size)for(const b of papers.filter(b=>a.areas.some(k=>b.areas.includes(k))))add(b.id,dictionary[225]);
 return '<section class="panel related">'+heading(dictionary[226],'network')+[...links].slice(0,6).map(([id,tip])=>'<a href="#paper/'+id+'"><small>'+safe(get(id).slug)+'</small>'+safe(get(id).title)+'<p>'+safe(tip)+'</p></a>').join('')+'</section>'
}
function resources(a){
 if(!a.resources)return '';
 return '<section class="panel resources" id="resources">'+heading(dictionary[227],'boxes')+a.resources.map(([label,detail,url],i)=>'<div class="resRow"><span>'+[dictionary[228],dictionary[40],dictionary[229]][i]+'</span>'+ex(url,safe(label),i===1?'gold':'')+'</div>').join('')+
 '<div class="resourceTip">'+safe(a.id===0?dictionary[230]:a.resources[1][1])+dictionary[231]+a.resources.map(([l,t],i)=>'<p><b>'+[dictionary[228],dictionary[40],dictionary[229]][i]+'</b>　'+safe(t)+'</p>').join('')+dictionary[232]
}
function paperHead(a){
 const f=features[a.id];
 const id=arxiv(a);
 const quick=a.resources?.slice(0,a.id===1?1:2).map(([,desc,url],i)=>ex(url,I(i?'database':'github',16)+(i?(a.id===0?dictionary[233]:dictionary[234]) :a.id===1?dictionary[235]:dictionary[236]),'action')).join('')||'';
 return '<div class="paperHead"><div class="by"><b>'+safe(a.kind)+'</b><span>'+safe(f?.label||a.tags.slice(0,2).join(' · '))+'</span><em></em>'+when(a)+(id?'　arXiv '+id:'')+'</div><h1>'+safe(f?f.name+'　'+(a.id===0?dictionary[237]:f.title):a.title)+'</h1>'+(a.author?'<div class="english">'+safe(a.author)+'</div>':'')+'<div class="person">'+safe(f?.authors||a.source)+'</div><div class="paperActions">'+ex(pdf(a),I('file-text',16)+(id?dictionary[238]:dictionary[239]),'action primary')+quick+(a.trial?'<a class="action" href="#compare/'+a.id+dictionary[240]:'')+readButton(a)+'<button class="action" data-cmd="cite">'+I('copy',15)+dictionary[241]+mark(a.id)+'</div></div>'
}
function focusRows(cropped){
 return '<span class="rowFocus '+(cropped?'crop':'sheet')+'" data-pair="0" aria-hidden="true"><i></i><i></i></span>'
}
function paired(a){
 const f=features[a.id]||a.figures,n=page,s=n===f.ref,method=n===f.method;
 const notes={'lg-2':dictionary[242],'lg-7':dictionary[243],'pp-8':dictionary[244],'od-5':dictionary[245]};
 const cropped=s&&a.id!==0&&f.table,prefix=f.prefix||'pdf'+a.date.replaceAll('-','')+'n'+a.n;
 const note=notes[prefix+'-'+n]||(s?(f.insight||a.trial[2]):method?a.fields[1]:a.id===0&&n===11?dictionary[246]:a.id===0&&n===33?dictionary[247]:n===1?a.fields[0]:n===f.figure||a.id===0&&n===34?f.caution:dictionary[248]);
 return '<div class="paired"><div class="viewer"><div class="viewerBar"><b>'+(cropped?dictionary[249]:dictionary[250])+'</b><div class="pageNums">'+f.pages.map(i=>'<button data-cmd="page:'+i+'" class="'+(i===n?'on':'')+'">'+i+'</button>').join('')+'</div>'+iconBtn('fig:'+prefix+'-'+n,dictionary[251],'zoom-in')+'</div><button class="pageImage" data-cmd="fig:'+prefix+'-'+n+'">'+rawImg(cropped?f.table:prefix+'-'+n,dictionary[252]+n+dictionary[203])+(a.id===0&&s?focusRows(false):'')+'</button>'+(cropped?'<button class="pageImage fullsheet" data-cmd="fig:'+prefix+'-'+n+'">'+rawImg(prefix+'-'+n,dictionary[253])+'</button>':'')+dictionary[254]+n+dictionary[255]+(s?dictionary[256]:method?dictionary[210]:dictionary[257])+'</span><h2>'+safe(a.slug)+'</h2><p>'+safe(note)+'</p>'+(s?'<div id="stats">'+statsHTML(a,0)+'</div><p>'+safe(a.trial.at(-1))+'</p>':'')+(method?((s?'<p>'+safe(a.fields[1])+'</p>':'')+formula(a.lens)):'')+(n===1&&(s||method)?'<p>'+safe(a.fields[0])+'</p>':'')+(a.ask?dictionary[258]+safe(a.ask)+'</p>':'')+ex(pdf(a,n),dictionary[259]+n+dictionary[203],'lineLink')+dictionary[260]
}
function statsHTML(a,n){
 const div=document.createElement('div');div.innerHTML=chart(a,n);return div.querySelector('#stats')?.innerHTML||''
}
function syncActions(){
 if(typeof prefsModal!=='function')return '';
 return '<div class="syncActions"><button class="action" data-cmd="exportPrefs">'+I('download',15)+dictionary[261]+
  '<button class="action" data-cmd="importPrefs">'+I('upload',15)+dictionary[262];
}
function downloadText(name,text,mime){
 window.__lastExport=text;
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
 a.download=name;
 document.body.append(a);
 a.click();
 a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function workflow(a){
 if(!a.uid||!a.date)return '';
 const button=(cmd,icon,text)=>'<button class="action" data-cmd="'+cmd+'">'+I(icon,16)+text+'</button>';
 return dictionary[263]+
  button('obsidian','file-down',dictionary[264])+(isPaper(a)?button('bibtex','quote',dictionary[265]):'')+
  button('codexPrompt','terminal',dictionary[266])+button('workbench','list-plus',dictionary[267])+
  dictionary[268];
}
function obsidianCard(a){
 const meta={title:a.title,slug:a.slug,date:a.date,kind:a.kind,arxiv:arxiv(a)||'',tags:a.tags,url:a.links[0][1],read:done(a)};
 const lines=['---',...Object.entries(meta).map(([k,v])=>k+': '+JSON.stringify(v)),'---','','# '+a.title,
  '',dictionary[269],'',a.lens?.question||a.fields[0],'',a.summary,'',dictionary[270],'',a.fields[1],''];
 for(const [i,[title,detail]] of (a.lens?.steps||[]).entries())lines.push((i+1)+'. **'+title+'**　'+detail);
 const m=a.lens?.math;
 if(m)lines.push('',m[0],'','$$'+m[1]+'$$','',m[2],'',dictionary[271]+m[3]+')');
 const t=a.trial;
 lines.push('',dictionary[272],'');
 if(t){
  const row=cells=>'| '+cells.map(x=>String(x).replace(/\r?\n/g,' ').replaceAll('|','\\|')).join(' | ')+' |';
  const [header,...values]=t.slice(3,-2);
  lines.push('['+t[0]+']('+t[1]+')','',t[2],'',row(header),row(header.map(()=>'---')),...values.map(row),'',t.at(-2),'');
 }
 lines.push(dictionary[273],'> '+(t?.at(-1)||dictionary[274]).replace(/\r?\n/g,'\n> '),
  '',dictionary[275],'');
 if(a.test)lines.push('- [ ] '+a.test);
 lines.push('- [ ] '+(a.ask||a.fields[2]),'',dictionary[276],'');
 for(const [label,url] of a.links)lines.push('- ['+label+']('+url+')');
 for(const [label,detail,url] of a.resources||[])lines.push('- ['+label+']('+url+')　'+detail);
 return lines.join('\n')+'\n';
}
function citation(a){
 const id=arxiv(a),year=id?'20'+id.slice(0,2):a.date.slice(0,4);
 const author=features[a.id]?.authors||a.author||a.source||'';
 const clean=x=>String(x).replace(/[\\{}]/g,' ').replace(/[%&#_$]/g,c=>'\\'+c).replace(/\s+/g,' ').trim();
 const fields={title:clean(a.title),author:clean(author.replace(/\s*·\s*/g,' and ').replace(/ \u7b49$/,' and others')),year};
 if(id)Object.assign(fields,{journal:'arXiv preprint arXiv:'+id,eprint:id,archivePrefix:'arXiv'});
 fields.url=a.links[0][1].replace(/[{}\\\s]/g,encodeURIComponent);
 return '@article{'+(id?'arxiv'+id.replace('.',''):'llman'+a.id)+',\n'+
  Object.entries(fields).map(([k,v])=>'  '+k+' = {'+v+'}').join(',\n')+'\n}';
}
function verificationPrompt(a){
 return [dictionary[277],
  dictionary[278]+a.title,dictionary[279]+a.slug,dictionary[280]+a.links[0][1],a.trial?dictionary[281]+a.trial[1]:'',
  dictionary[282]+a.fields[1],dictionary[283]+(a.trial?.at(-1)||dictionary[284]),
  dictionary[285]+(a.test||dictionary[286]),
  dictionary[287]+(a.ask||a.fields[2]),dictionary[288]].filter(Boolean).join('\n');
}
function workbenchCommand(a){
 const topics=[...(a.areas||[]),a.topic];
 const project=topics.some(t=>['roads','shape','earth','transfer'].includes(t))?dictionary[289]:
  topics.some(t=>['gen','control'].includes(t))?dictionary[3]:'codex-system';
 const plain=x=>String(x).replace(/[^\p{L}\p{N} .,_+()?!，。？！、：；（）-]/gu,' ').replace(/\s+/g,' ').trim();
 const task=dictionary[290]+plain(a.slug).slice(0,60)+'：'+plain(a.ask||a.fields[2]).slice(0,72);
 return 'py -3 -I -B -X utf8 workbench/desk.py add "'+task+'" --project "'+project+dictionary[291]+a.uid+'"';
}
function exportCard(a){
 const slug=a.slug.replace(/[^\p{L}\p{N}._-]+/gu,'-').slice(0,96).replace(/[. -]+$/,'')||String(a.n);
 downloadText(a.date+'-'+slug+'.md',obsidianCard(a),'text/markdown');
}
function story(){
 const a=get(key),f=features[a.id]||a.figures,s=['compare','evidence'].includes(part)?part:'read';
 const top=f?'<div class="paperTabs">'+['read','compare','evidence'].map((k,i)=>'<a class="'+(s===k?'on':'')+'" href="#paper/'+a.id+'/'+k+'">'+I(['text-align-start','columns-2','chart-no-axes-column'][i],17)+sections[i]+'</a>').join('')+'</div>':'';
 const notes=(f?dictionary[292]+a.fields.map(t=>'<p>'+safe(t)+'</p>').join('')+'</details>':dictionary[293]+a.fields.map((t,i)=>'<h3>'+((a.kind===dictionary[16]||!isPaper(a))?[dictionary[294],dictionary[295],dictionary[296]]:[dictionary[297],dictionary[298],dictionary[299]])[i]+'</h3><p>'+safe(t)+'</p>'+(a.kind===dictionary[16]&&i===1?dictionary[300]:'')).join(''));
 let outline=(f?[['case',dictionary[301]]]:[]).concat(f||a.lens?[['method',dictionary[302]]]:[]).concat(a.trial?[['evidence',dictionary[303]]]:[]).concat([['bodyText',isPaper(a)?dictionary[304]:dictionary[305]],['sources',dictionary[306]]]);
 const toc='<section class="panel toc">'+heading(dictionary[307],'list')+outline.map(([k,t],i)=>'<button data-cmd="jump:'+k+'"><span>0'+(i+1)+'</span>'+t+'</button>').join('')+'</section>';
 const body='<div class="prose"><div class="leadText">'+safe(a.summary)+'</div>'+'<section id="notes">'+notes+'</section>'+ (a.figures?'<section id="case">'+figBlock(f.hero,dictionary[308])+'</section>':evidenceView(a))+methodSection(a)+chart(a)+'<section id="bodyText"><h2>'+(isPaper(a)?dictionary[304]:dictionary[305])+'</h2>'+articleBody(a)+'</section>'+(a.test?dictionary[309]+safe(a.test)+'</div>':'')+dictionary[310]+a.links.map(([t,u])=>ex(u,safe(t),'source')).join('')+(a.ask?'<p>'+safe(a.ask)+'</p><button class="action" data-cmd="question">'+I('copy',16)+dictionary[311]:'')+'</section></div>';
 if(f&&s==='compare')return '<div class="readerCompare">'+paperHead(a)+workflow(a)+top+paired(a)+'</div>';
 return '<div class="paperLayout"><article>'+paperHead(a)+workflow(a)+top+(f&&s==='evidence'?'<div class="prose solo">'+chart(a)+'<button data-cmd="twopane:'+f.ref+'" class="action">'+I('columns-2',16)+dictionary[312]:body)+'</article><aside class="rail">'+resources(a)+(f&&s==='evidence'?'':toc)+related(a)+'</aside></div>'
}
function rerender(){
 document.body.classList.toggle('dark',!!prefs.dark);document.body.classList.toggle('reading',view==='paper');
 if(typeof disposeAudio==='function'&&$('#audioBrief'))disposeAudio();
 let main=view==='matrix'?matrixView():view==='compare'?comparison():view==='sources'?sourcesView():view==='home'?home():view==='quick'?pathView():view==='github'?repoView():view==='paper'?story():view==='archive'?archive():filterRows();
 app.innerHTML=side()+'<div class="shell">'+chrome()+'<main>'+main+dictionary[313]+modes.filter(([k])=>k!=='matrix').map(([k,t,i])=>'<a class="'+(k===view?'active':'')+'" href="#'+k+'">'+I(i,18)+t+'</a>').join('')+'</div>';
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
 view=['paper','sources','all','quick','library','github','topic','archive','issue','saved','compare','matrix'].includes(v)?v:'home';
 if(view==='matrix'){
  if(lanes.some(([id])=>id===k))matrixState.lane=k;
  else if(k)matrixState.lane='all';
  else if(prev!=='paper')matrixState.lane=matrixState.lane||'all';
 }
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
 pop.className=cls;pop.innerHTML='<div class="popup">'+iconBtn('close',dictionary[314],'x','exit')+html+'</div>';drawImgs(pop);if(!pop.open)pop.showModal();pop.scrollTop=0
}
function results(){
 const terms=$('#find').value.trim().toLowerCase().split(/\s+/);
 const matches=arr=>terms.every(t=>arr.join(' ').toLowerCase().includes(t));
 let found=papers.filter(a=>matches([a.slug,a.title,a.author,a.summary,...(a.fields||[]),...(a.trial||[]).flat(),...a.tags,...a.links.flat(),...a.body]));
 let cand=candidates.filter(a=>matches([a.title,a.id,...a.hits.flat()]));
 let gh=[...new Map([...projects.flatMap(x=>x.rows),...Object.values(charts).flat()].filter(r=>matches([r.name,r.description])).map(r=>[r.name,r])).values()];
 const block=(label,items)=>items.length?'<h4>'+label+' · '+items.length+'</h4>'+items.join(''):'';
 $('#results').innerHTML=block(dictionary[315],found.map(a=>'<a href="#paper/'+a.id+'"><small>'+when(a)+'　'+safe(a.slug)+'</small>'+safe(a.title)+'</a>'))+block(dictionary[106],cand.map(p=>ex(dictionary[0]+p.id,safe(p.title))))+block(dictionary[316],gh.map(r=>ex(dictionary[149]+r.name,safe(r.name))))||dictionary[317]
}
async function search(){
 if(typeof ensureAllIssues==='function'){
  try{await ensureAllIssues()}catch(e){toast(e.message);return}
 }
 modal(dictionary[318]);$('#find').oninput=results;$('#find').focus();results()
}
async function clip(s){
 try{await navigator.clipboard.writeText(s);toast(dictionary[319])}catch{modal(dictionary[320]+safe(s)+'</textarea>');pop.querySelector('textarea').select()}
}
function expand(k){
 const [prefix,num]=k.split('-');
 let owner=features[key]&&view==='paper'?+key:0;
 if(['pp','od','lg'].includes(prefix))owner={pp:1,od:2,lg:0}[prefix];
 const found=papers.find(a=>a.figures?.assets[k]);
 const a=found||get(owner),n=Number(num)||Number(k.match(/h(\d+)$/)?.[1])||({g4:34,city:11,g3:33,method:5,t3:12,pp:7,pm:3,pt:6,forest:1,ft:8,fm:4})[k]||1;
 modal('<div class="figureHeader"><b>'+safe(a.slug)+dictionary[321]+n+dictionary[322]+ex(pdf(a,n),dictionary[26])+iconBtn('zoom',dictionary[323],'zoom-in')+'</div><div id="fullImage">'+rawImg(k,dictionary[68])+'</div>','lightbox')
}
document.addEventListener('input',e=>{if(e.target.matches('.slider input'))e.target.closest('.slider').style.setProperty('--pos',e.target.value+'%')});
document.addEventListener('click',e=>{
 const a=e.target.closest('a');if(a){document.body.classList.remove('openNav');if(a.hash&&a.origin===location.origin)pop.close();return}
 if(e.target===pop){pop.close();return}
 const btn=e.target.closest('button[data-cmd]');if(!btn)return;
 const [cmd,val]=btn.dataset.cmd.split(':'),p=get(key);
 if(cmd==='playAudio')return playAudio(val);
 if(cmd==='audioSeek'){$('#briefAudio').currentTime=Number(val);return}
 if(cmd==='audioRate'){
  $('#briefAudio').playbackRate=Number(val);
  $$('[data-cmd^="audioRate:"]').forEach(el=>el.setAttribute('aria-pressed',String(el===btn)));
  return;
 }
 if(['pickMatrix','clearMatrixPick','exportMatrix','matrixLane','matrixKind','matrixRep'].includes(cmd))return matrixAction(cmd,val);
 if(cmd==='prefsModal')return prefsModal();
 if(cmd==='exportPrefs')return exportPrefs();
 if(cmd==='importPrefs')return choosePrefs();
 if(cmd==='mergePrefs')return importSnapshot($('#prefsPaste').value);
 if(cmd==='obsidian')return exportCard(p);
 if(cmd==='bibtex'&&isPaper(p))return clip(citation(p));
 if(cmd==='codexPrompt')return clip(verificationPrompt(p));
 if(cmd==='workbench')return clip(workbenchCommand(p));
 if(['feedTab','feedPage','site','topicPick','clearFilters','boost','skip','later','feedHealth'].includes(cmd))return feedAction(cmd,val);
 if(cmd==='lock'){if(confirm(dictionary[324])){disposeAudio();lockDevice()}return}
 if(cmd==='menu')document.body.classList.toggle('openNav');
 else if(cmd==='theme'){prefs.dark=!prefs.dark;persist();document.body.classList.toggle('dark',prefs.dark);btn.innerHTML=I(prefs.dark?'sun':'moon')}
 else if(cmd==='save'||cmd==='queue'){
  const arr=cmd==='save'?prefs.saves:prefs.queue,id=cmd==='save'?Number(val):val,yes=!arr.includes(id);
  if(yes)arr.push(id);else arr.splice(arr.indexOf(id),1);persist();
  if(view==='saved'||scope==='queue')rerender();
  else if(cmd==='save'){$$('[data-cmd="save:'+id+'"]').forEach(n=>n.outerHTML=mark(id));$('#side nav a[href="#saved"] small').textContent=arr.length}
  else{btn.classList.toggle('marked',yes);btn.innerHTML=I(yes?'check':'bookmark');btn.title=yes?dictionary[167]:dictionary[168];btn.setAttribute('aria-label',btn.title)}
  toast(yes?(cmd==='save'?dictionary[325]:dictionary[326]):dictionary[327])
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
 else if(cmd==='about')modal(dictionary[328]+coverage.map(t=>'<p>'+safe(t)+'</p>').join(''));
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
 const plate=f?figBlock(f.diagram,dictionary[329]+f.method+dictionary[203])+'<p>'+safe(f.insight)+'</p>':'';
 const steps=l?'<h3>'+safe(l.question)+dictionary[330]+l.steps.map(([t],i)=>'<button data-cmd="step:'+i+'" aria-pressed="'+(i===0)+'">'+(i+1)+'　'+safe(t)+'</button>').join('')+'</div><div id="sketchBody" aria-live="polite">'+mechanism(l,0)+'</div>'+formula(l):'';
 return dictionary[331]+safe(a.fields[1])+'</p>'+plate+steps+'</section>'
}
function mechanism(l,i){
 return illustrations.frame(l.art,i)+dictionary[332]+((i+1)%3)+'">'+(i===2?dictionary[333]:dictionary[334])+'</button></div><p>'+safe(l.steps[i][1])+'</p>';
}
function formula(l){
 const m=l?.math;
 if(!m)return '';
 const n=m[3].match(/#page=(\d+)/)?.[1];
 return '<div class="mathBox">'+ex(m[3],safe(m[0])+(n?dictionary[335]+n+dictionary[203]:''),'lineLink')+'<div class="equation" tabindex="0">'+formulaMarkup(m[4])+'</div><p>'+safe(m[2])+'</p></div>';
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
 return dictionary[336]+segment('pair',pairs.map(([i,j],n)=>[String(n),names[i]+' → '+names[j]]),String(b))+'</div><div class="bars">'+cells+'</div><p>'+safe(p.caption)+'</p></div>';
}
function trail(){
 const paths=issues.flatMap(i=>(i.desk?.paths||[]).filter(p=>p[0]===key).map(p=>({date:i.date,p})));
 const show=({date,p:[,title,tip,items]})=>'<small>'+safe(date)+'</small><h3>'+safe(title)+'</h3><p>'+safe(tip)+'</p>'+items.map(([uid,why],i)=>{
  const a=get(byRef(uid));
  return a?'<a class="trailStep" href="#paper/'+a.id+'"><b>0'+(i+1)+'　'+safe(a.slug)+'</b><span>'+safe(why)+'</span></a>':'';
 }).join('');
 const ids=[...new Set(paths.flatMap(r=>r.p[3].map(([uid])=>byRef(uid))).filter(id=>get(id)?.trial))];
 return '<section class="trail panel">'+heading(dictionary[337],'network','<a href="#compare/'+ids.slice(0,2).join('/')+dictionary[338]+safe(key)+dictionary[339])+
 (paths.length?show(paths[0])+paths.slice(1).map(r=>'<details><summary>'+safe(r.date)+'　'+safe(r.p[1])+'</summary>'+show(r)+'</details>').join(''):'')+'</section>';
}
function comparison(){
 const choices=papers.filter(a=>a.trial);
 const resolveID=k=>choices.find(a=>String(a.id)===k||a.uid===k);
 const left=resolveID(key)||choices[0],selected=resolveID(part),right=selected&&selected!==left?selected:choices.find(a=>a!==left);
 if(!right)return head(dictionary[119],dictionary[340]);
 const pair=[left,right];
 const item=(a,i)=>{
  const t=a.trial;
  const resources=(a.resources||[]).map(([l,d,u])=>'<p>'+ex(u,safe(l),'lineLink')+'　'+safe(d)+'</p>').join('')||a.links.map(([t,u])=>ex(u,safe(t),'source')).join('');
  return dictionary[341]+(i?'B':'A')+'<select data-compare="'+i+'">'+choices.filter(x=>x!==pair[1-i]).map(x=>'<option value="'+x.id+'" '+(x===a?'selected':'')+'>'+x.date.slice(5)+'　'+safe(x.slug)+'</option>').join('')+'</select></label><h2><a href="#paper/'+a.id+'">'+safe(a.title)+dictionary[342]+safe(a.lens?.question||a.fields[0])+dictionary[343]+safe(a.fields[1])+dictionary[344]+ex(t[1],safe(t[0]),'lineLink')+'<p>'+safe(t[2])+'</p>'+table(t.slice(3,-2))+'<p>'+safe(t.at(-2))+dictionary[204]+safe(t.at(-1))+dictionary[345]+resources+dictionary[346]+safe(a.test||dictionary[347])+'</p></article>';
 };
 return head(dictionary[119],dictionary[348],'<a class="action" href="#matrix">'+I('table-2',15)+dictionary[349])+'<div class="duet">'+pair.map(item).join('')+'</div>';
}
document.addEventListener('change',e=>{
 if(e.target.matches('[data-compare]'))location.hash='compare/'+$$('[data-compare]').map(x=>x.value).join('/');
});

const progress=()=>{try{const read=JSON.parse(localStorage.getItem('readerProgress'))||{};return typeof sanitizePreferences==='function'?sanitizePreferences({version:1,read}).read:read}catch{return {}}};
let readMap=progress();
const done=a=>!!readMap[a.uid]?.done;
const readBadge=a=>done(a)?dictionary[350]:'';
const readButton=a=>'<button class="action" data-cmd="done" aria-pressed="'+done(a)+'">'+(done(a)?dictionary[351]:dictionary[352])+'</button>';
function setDone(a,value){
 readMap=progress();
 readMap[a.uid]={at:Date.now(),ratio:value?1:0,done:value};
 try{localStorage.setItem('readerProgress',JSON.stringify(readMap))}catch{toast(dictionary[353])}
 const btn=$('[data-cmd="done"]');if(btn)btn.outerHTML=readButton(a);
}
window.addEventListener('scroll',()=>{
 if(view!=='paper'||!$('#bodyText')||scrollY<50)return;
 const a=get(key);
 if(!done(a)&&scrollY+innerHeight>=document.documentElement.scrollHeight-12)setDone(a,true);
},{passive:true});

const matrixState={lane:'all',kind:'all',rep:'all',q:'',picked:[]};
const matrixCols=[dictionary[354],dictionary[355],dictionary[356],dictionary[357],dictionary[358],dictionary[227]];
function reproInfo(a){
 const [code,weights,data]=a.resources||[],links=a.links||[],badges=[];
 const repo=u=>/^https:\/\/(?:www\.)?(?:github|gitlab)\.com\/[^/]+\/[^/#?]+/i.test(u||'');
 const pending=x=>[dictionary[359],dictionary[360],dictionary[361],dictionary[362],dictionary[363],dictionary[364],dictionary[365],dictionary[366],dictionary[367],dictionary[368],dictionary[369],dictionary[370],dictionary[371],dictionary[372],dictionary[373],dictionary[374]].some(t=>x.includes(t));
 const has=(x,words)=>words.some(t=>x.includes(t));
 const description=r=>r?.slice(0,2).join(' ')||'';
 const other=links.find(([name,url])=>repo(url)&&!pending(name));
 const codeURL=repo(code?.[2])?code[2]:other?.[1];
 const available=!pending(description(code))&&!!(codeURL||a.tags?.includes(dictionary[375]));
 if(available)badges.push([dictionary[375],codeURL||code?.[2]||links.find(([t])=>t.includes(dictionary[228]))?.[1],'ok']);
 else if(code)badges.push([dictionary[376]+code[0],code[2],'muted']);
 let model=false;
 if(weights){
  const [label,,url]=weights,desc=description(weights);
  const partial=has(label,[dictionary[377],dictionary[378],dictionary[379]])||has(desc,[dictionary[380],dictionary[381]]);
  const positive=has(desc,[dictionary[382],dictionary[383],dictionary[384],dictionary[385],dictionary[386],dictionary[387],dictionary[388],dictionary[389],dictionary[390],dictionary[391],dictionary[392]])||
   /huggingface\.co\/[^/]+\/[^/]+|\/releases\/download\/|\.(?:ckpt|pth|safetensors)\b/i.test(url);
  model=!!url&&!pending(label)&&(partial||(!pending(desc)&&positive));
  badges.push([dictionary[393]+label,url,model?'ok':'muted']);
 }
 if(data)badges.push([dictionary[394]+data[0],data[2],'muted']);
 if(!badges.length)badges.push([dictionary[395],'','muted']);
 return {hasAny:available||model,badges};
}
function matrixPapers(){
 const {lane,kind,rep,q}=matrixState;
 const tokens=q.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const all=papers.filter(a=>a.trial).sort((a,b)=>a.issue-b.issue||a.n-b.n);
 return all.filter(a=>{
  if(lane!=='all'&&!a.areas?.includes(lane)||kind!=='all'&&a.kind!==kind)return false;
  if(rep==='code'&&!reproInfo(a).hasAny||rep==='unread'&&done(a))return false;
  const text=[a.slug,a.title,a.date,a.lens?.question,...(a.fields||[]),...a.trial.flat(),...a.tags].join(' ').toLowerCase();
  return tokens.every(w=>text.includes(w));
 });
}
function matrixEvidence(a){
 const t=a.trial,n=a.figures?.ref||features[a.id]?.ref;
 const url=/#page=\d+/.test(t[1])||!n?t[1]:t[1].split('#')[0]+'#page='+n;
 return {question:a.lens?.question||a.fields[0],method:a.fields[1],setup:t[2],delta:t.at(-2),
  boundary:t.at(-1),label:t[0],url,badges:reproInfo(a).badges};
}
function matrixMarkdown(list){
 const cell=s=>String(s??'').replace(/\\/g,'\\\\').replace(/\|/g,'\\|').replace(/\s+/g,' ').trim()
  .replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const link=(name,u)=>u?.startsWith(dictionary[8])?'['+cell(name).replace(/[[\]]/g,'\\$&')+'](<'+
  u.replace(/[<>\s|]/g,encodeURIComponent)+'>)':cell(name);
 const {lane,kind,rep,q}=matrixState;
 const lines=['---',dictionary[396],'date: '+stamp,'lane: '+lane,'depth: '+kind,'status: '+rep,
  'query: '+JSON.stringify(q),'papers: '+list.length,'---','',
  dictionary[397],
  '| --- | --- | --- | --- | --- | --- | --- |'];
 for(const a of list){
  const e=matrixEvidence(a);
  lines.push('| '+[a.date,link(a.slug+' · '+a.title,a.links[0][1]),cell(e.question),cell(e.method),
   link(e.label,e.url)+' '+cell(e.setup)+' '+cell(e.delta),cell(e.boundary),
   e.badges.map(([label,url])=>link(label,url)).join(' · ')].join(' | ')+' |');
 }
 return lines.join('\n')+'\n';
}
function matrixBar(){
 const ids=matrixState.picked,pair=ids.length===2;
 const msg=pair?dictionary[398]+ids.map(id=>safe(get(id).slug)).join(' vs '):dictionary[399]+ids.length+'/2）';
 return '<div class="matrixBar" id="matrixBar"><span aria-live="polite">'+msg+'</span>'+
  (pair?'<a class="action primary" id="matrixCompareGo" href="#compare/'+ids.join('/')+'">'+I('columns-2',15)+dictionary[400]:'')+
  (ids.length?dictionary[401]:'')+
  '<button class="action" data-cmd="exportMatrix">'+I('file-down',15)+dictionary[402];
}
function matrixRow(a){
 const e=matrixEvidence(a),picked=matrixState.picked.includes(a.id);
 const cells=[
  '<div class="matrixMeta"><time>'+safe(a.date)+'</time><b>'+safe(a.kind)+'</b>'+readBadge(a)+'</div>'+
   '<a class="matrixPaper" href="#paper/'+a.id+'"><strong>'+safe(a.slug)+'</strong>'+safe(a.title)+'</a>'+
   '<button class="matrixPick" aria-pressed="'+picked+'" data-cmd="pickMatrix:'+a.id+'">'+(picked?dictionary[403]:dictionary[404])+'</button>',
  safe(e.question),safe(e.method),
  ex(e.url,safe(e.label),'matrixLink')+'<p>'+safe(e.setup)+'</p><strong>'+safe(e.delta)+'</strong>',
  safe(e.boundary),
  e.badges.map(([label,url,tone])=>ex(url,safe(label),'matrixBadge '+tone)||'<span class="matrixBadge '+tone+'">'+safe(label)+'</span>').join('')
 ];
 return '<tr data-paper="'+a.id+'" class="'+(picked?'chosen':'')+'">'+cells.map((s,i)=>
  '<td data-col="'+safe(matrixCols[i])+'">'+s+'</td>').join('')+'</tr>';
}
function matrixResults(){
 const list=matrixPapers();
 return dictionary[405]+list.length+dictionary[406]+
  (list.length?dictionary[407]+
   matrixCols.map(t=>'<th scope="col">'+safe(t)+'</th>').join('')+'</tr></thead><tbody>'+
   list.map(matrixRow).join('')+'</tbody></table>':dictionary[408]);
}
function matrixView(){
 const {lane,kind,rep,q}=matrixState;
 const filter=(name,label,opts,value)=>'<div class="matrixFilter"><b>'+label+'</b>'+segment(name,opts,value)+'</div>';
 return head(dictionary[105],dictionary[409])+
  '<section class="panel matrixFilters">'+filter('matrixLane',dictionary[410],[['all',dictionary[169]],...lanes],lane)+
  '<div class="matrixOptions">'+filter('matrixKind',dictionary[411],[['all',dictionary[169]],[dictionary[69],dictionary[69]],[dictionary[70],dictionary[70]]],kind)+
  filter('matrixRep',dictionary[412],[['all',dictionary[169]],['code',dictionary[413]],['unread',dictionary[173]]],rep)+
  '<label class="matrixSearch">'+I('search',16)+dictionary[414]+safe(q)+'"></label></div></section>'+
  matrixBar()+'<section id="matrixResults">'+matrixResults()+'</section>';
}
function matrixAction(cmd,val){
 if(cmd==='exportMatrix'){
  const filtered=matrixPapers();
  downloadText('llman-matrix-'+(matrixState.lane||'all')+'-'+stamp+'.md',matrixMarkdown(filtered),'text/markdown');
  return;
 }
 if(cmd==='pickMatrix'||cmd==='clearMatrixPick'){
  const ids=matrixState.picked,id=Number(val);
  if(cmd==='clearMatrixPick')matrixState.picked=[];
  else if(ids.includes(id))ids.splice(ids.indexOf(id),1);
  else if(get(id)?.trial){if(ids.length===2)ids.shift();ids.push(id)}
  const y=scrollY;
  $('#matrixBar').outerHTML=matrixBar();
  $$('.matrixPick').forEach(b=>{
   const picked=matrixState.picked.includes(Number(b.closest('tr').dataset.paper));
   b.closest('tr').classList.toggle('chosen',picked);
   b.setAttribute('aria-pressed',String(picked));
   b.textContent=picked?dictionary[403]:dictionary[404];
  });
  scrollTo(0,y);
  return;
 }
 if(cmd==='matrixLane'){
  matrixState.lane=val;
  lastHome='matrix'+(val==='all'?'':'/'+val);
  history.replaceState(null,'','#'+lastHome);
 }else if(cmd==='matrixKind')matrixState.kind=val;
 else matrixState.rep=val;
 rerender();
}
document.addEventListener('input',e=>{
 if(e.target.id!=='matrixQuery')return;
 matrixState.q=e.target.value;
 $('#matrixResults').innerHTML=matrixResults();
});

// Feedback stays in this browser. List numbers refer to this snapshot, not the published digest.
const feedState={tab:'picks',source:'',topic:'',q:'',page:1};
const entrySites={
 'arXiv':dictionary[415],'RS Daily':dictionary[416],
 'Hugging Face':dictionary[417],'alphaXiv':dictionary[418],
 'AI News Radar':dictionary[419],[dictionary[420]]:dictionary[419],
 [dictionary[421]]:dictionary[419],'Skills':dictionary[422],'GitHub Trending':dictionary[423]
};
function sourceTitle(n){return ({'RS Daily':dictionary[424],'AI News Radar':dictionary[425],'Skills':dictionary[426]})[n]||n}
const feedTopics=[dictionary[1],dictionary[4],dictionary[2],dictionary[3],dictionary[6],dictionary[5],dictionary[7]];
let sourceItems=discovery.items;
const sourceNotes={
 [dictionary[427]]:[dictionary[428],dictionary[429],dictionary[430]],
 [dictionary[431]]:[dictionary[432],dictionary[433],dictionary[434]],
 [dictionary[435]]:[dictionary[436],dictionary[437],dictionary[438]],
 [dictionary[439]]:[dictionary[440],dictionary[441],dictionary[442]],
 [dictionary[443]]:[dictionary[444],dictionary[445],dictionary[446]],
 [dictionary[447]]:[dictionary[448],dictionary[449],dictionary[450]],
 [dictionary[451]]:[dictionary[452],dictionary[453],dictionary[454]],
 [dictionary[455]]:[dictionary[456],dictionary[457],dictionary[458]]
};
const paperByURL=new Map(papers.flatMap(a=>a.links.map(([,url])=>[url,a])));
const relatedStory=r=>paperByURL.get(r.url)||(r.url.startsWith(dictionary[0])?lookup.get(r.url.split('/').pop()):undefined);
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
  const status=(r.firstPublished?dictionary[459]+r.firstPublished+' · ':'')+(a?(isToday(r)?dictionary[460]:dictionary[461]):r.recent?dictionary[461]:r.supplement?dictionary[462]:r.backfill?dictionary[463]:dictionary[464]);
  const note=r.kind===dictionary[144]?sourceNotes[r.url.split('/').pop()]:null;
  const meta=r.origins.map(([n,t])=>'<p>'+safe(n)+(t?'　'+safe(t):'')+'</p>').join('');
  return '<article class="leadRow"><div class="by"><b>'+safe(r.kind)+'</b>'+safe(r.channels.map(sourceTitle).join(' · '))+'<em></em>'+safe(origin)+'<span>'+status+'</span></div>'+
   '<h3>'+ex(r.url,safe(note?.[0]||r.title))+'</h3>'+(note?'<small>'+safe(r.title)+dictionary[465]+safe(note[1])+dictionary[466]+safe(note[2])+'</p></div>':'')+'<div class="trigger">'+(r.topic!==dictionary[467]?'<strong>'+safe(r.topics.join(' · '))+'</strong> · ':'')+safe(r.reason)+'</div>'+
   '<div class="leadOps">'+(a?'<a href="#paper/'+a.id+'">'+I('book-open-text',15)+dictionary[468]:'')+
   '<button data-cmd="later:'+i+'" aria-pressed="'+star+'">'+I(star?'check':'bookmark',14)+(star?dictionary[469]:dictionary[470])+'</button>'+
   (r.topic!==dictionary[467]?'<button data-cmd="boost:'+i+'" aria-pressed="'+boost+'">'+I('trending-up',15)+(boost?dictionary[471]:dictionary[472])+'</button>':'')+
   '<button data-cmd="skip:'+i+'">'+I(minus?'history':'x',14)+(minus?dictionary[473]:dictionary[474])+'</button></div>'+
   dictionary[475]+(r.also.length?dictionary[476]+r.also.length+dictionary[477]:'')+'</summary>'+meta+r.also.map(link=>ex(link,safe(new URL(link).hostname),'source')).join('')+'</details></article>';
 }).join('');
 return dictionary[478]+rows.length+dictionary[50]+(rows.length?dictionary[321]+(offset+1)+'–'+Math.min(offset+20,rows.length)+dictionary[50]:'')+dictionary[479]+
 (hits||'<div class="empty">'+(fm.source==='alphaXiv'&&!sourceCounts('alphaXiv')?dictionary[480]:fm.topic===dictionary[1]?dictionary[481]:dictionary[482])+dictionary[483])+
 (rows.length>20?'<div class="pages"><button class="quiet" data-cmd="feedPage:-1" '+(offset?'':'disabled')+dictionary[484]+fm.page+' / '+Math.ceil(rows.length/20)+'</small><button class="quiet" data-cmd="feedPage:1" '+(offset+20>=rows.length?'disabled':'')+dictionary[485]:'')
}
function sourcesView(){
 if(discovery.missing)return head(dictionary[36],stamp,syncActions())+dictionary[486];
 const fm=feedState;
 const t=new Date(Date.parse(discovery.time)+8*3600000).toISOString().slice(0,16).replace('T',' ');
 const links=Object.entries(entrySites).map(([k,url])=>{
  const count=sourceCounts(k);
  return '<div class="siteLine"><button class="'+(fm.source===k?'selected':'')+'" data-cmd="site:'+safe(k)+'">'+safe(sourceTitle(k))+'<small>'+(count||(discovery.sources.find(s=>s.name===k)?.status||dictionary[487]))+'</small></button>'+ex(url,dictionary[488]+safe(sourceTitle(k))+dictionary[489]+I('external-link',14)+'</span>', 'visit')+'</div>'
 }).join('');
 const time=s=>s.date?.includes('T')&&Number.isFinite(Date.parse(s.date))?new Date(Date.parse(s.date)+28800000).toISOString().slice(5,16).replace('T',' '):s.date||'';
 const health=discovery.sources.map(s=>'<div><b>'+safe(s.name)+'</b> · '+s.count+dictionary[490]+safe([s.channel,time(s),s.cached?dictionary[491]+new Date(Date.parse(s.cached)+28800000).toISOString().slice(11,16):'',s.note||s.status].filter(Boolean).join(' / '))+'</div>').join('');
 return head(dictionary[36],dictionary[492]+t+dictionary[493]+sourceItems.length+dictionary[494],syncActions()+'<button class="quiet" data-cmd="feedHealth">'+I('radar',16)+dictionary[495])+
 '<div class="layout news"><div><div class="feedtabs">'+segment('feedTab',[['picks',dictionary[496]],['all',dictionary[169]],['linked',dictionary[497]],['read',dictionary[470]],['skip',dictionary[498]]],fm.tab)+'</div>'+
 '<div class="newsQuery">'+I('search',17)+dictionary[499]+safe(fm.q)+dictionary[500]+Object.keys(entrySites).map(k=>'<option value="'+safe(k)+'" '+(k===fm.source?'selected':'')+'>'+safe(sourceTitle(k))+'</option>').join('')+'</select></div>'+
 '<div class="feedChips">'+['',...feedTopics].map((t,i)=>'<button class="'+(t===fm.topic?'selected':'')+'" data-cmd="topicPick:'+i+'">'+(t||dictionary[501])+(prefs.boost.includes(t)?' ↑':'')+'</button>').join('')+'</div>'+
 '<section id="matches">'+feedRows()+'</section></div><aside class="rail"><section class="panel">'+heading(dictionary[502],'panels-top-left')+links+
 dictionary[503]+heading(dictionary[504],'list-filter')+
 dictionary[505]+health+'</template>';
}
function feedAction(cmd,val){
 const fm=feedState,r=sourceItems[Number(val)];
 if(cmd==='feedHealth'){modal(dictionary[506]+$('#health').innerHTML+'</div>');return}
 if(cmd==='feedPage'){fm.page+=Number(val);$('#matches').innerHTML=feedRows();jump('matches');return}
 if(cmd==='feedTab'){fm.tab=val;fm.source='';fm.q='';fm.topic=''}
 if(cmd==='clearFilters'){fm.q='';fm.topic='';fm.source=''}
 if(cmd==='site'){fm.source=fm.source===val?'':val;fm.tab='all';fm.topic='';fm.q=''}
 if(cmd==='topicPick')fm.topic=['',...feedTopics][+val];
 if(['boost','skip','later'].includes(cmd)){
  if(!r)return;
  const list=prefs[cmd],x=cmd==='boost'?r.topic:r.url,j=list.indexOf(x);
  if(j===-1)list.push(x);else list.splice(j,1);
  persist();toast(cmd==='boost'?(j===-1?dictionary[507]+r.topic+'」':dictionary[508]):cmd==='skip'?(j===-1?dictionary[509]:dictionary[510]):(j===-1?dictionary[511]:dictionary[512]));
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
