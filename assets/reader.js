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
  if(!response?.ok)throw Error('\u65e0\u6cd5\u8bfb\u53d6\u6863\u6848，\u8bf7\u68c0\u67e5\u7f51\u7edc\u540e\u91cd\u8bd5。');
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(hash){
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(actual.slice(0,hash.length)!==hash)throw Error('\u6863\u6848\u6821\u9a8c\u5931\u8d25，\u8bf7\u5237\u65b0\u91cd\u8bd5。');
  }
  const params={name:'AES-GCM',iv:bytes.slice(0,12)};
  if(name)params.additionalData=new TextEncoder().encode('llman/issues/v1/'+name);
  const raw=await crypto.subtle.decrypt(params,key,bytes.slice(12)).catch(()=>{throw Error('\u5bc6\u94a5\u4e0d\u5339\u914d\u6216\u6863\u6848\u4e0d\u5b8c\u6574，\u8bf7\u6838\u5bf9\u540e\u91cd\u8bd5。')});
  return JSON.parse(new TextDecoder().decode(raw));
 }
 const path='/issues/v1/';
 const index=await decode(path+'index.bin?ts='+Date.now(),'index.bin');
 if(index.version!==1||!index.rows?.length||index.rows[0].date!==index.latest||!/^[a-f0-9]{16}$/.test(index.discoveryHash)||
  !index.rows.every(({date,hash},i)=>/^\d{4}-\d\d-\d\d$/.test(date)&&(!i||date<index.rows[i-1].date)&&/^[a-f0-9]{64}$/.test(hash)))throw Error('\u6863\u6848\u76ee\u5f55\u65e0\u6548');
 const load=async({date,hash,count,num})=>{
  const name=date+'.bin',data=await decode(path+name+'?h='+hash.slice(0,16),name,hash);
  if(data.date!==date||!data.articles?.length||data.articles.length!==count||data.num!==num)throw Error('\u671f\u53f7\u4e0d\u7b26');
  return data;
 };
 const snapshot=async()=>{
  const data=await decode(path+'discovery.bin?h='+index.discoveryHash,'discovery.bin',index.discoveryHash);
  if(data.stamp!==index.latest)throw Error('\u5feb\u7167\u65e5\u671f\u4e0d\u7b26');
  return data;
 };
 const asset=ref=>{
  if(!/^[0-9a-f]{16}$/.test(ref))throw Error('\u56fe\u7248\u7d22\u5f15\u65e0\u6548');
  return decode('/assets/v6/'+ref+'.bin');
 };
 const audio=()=>decode(path+'audio.bin?ts='+Date.now(),'audio.bin').catch(()=>({version:1,items:{}}));
 return {index,load,snapshot,asset,audio};
}
async function unlock(key,stored=false){
 $('message').textContent='\u6b63\u5728\u6253\u5f00\u6863\u6848…';
 try{
 if(!window.crypto.subtle)throw Error('\u8bf7\u4f7f\u7528 HTTPS \u6253\u5f00\u7f51\u7ad9。');
 if(!stored){
 if(!/^[a-f\d]{64}$/i.test(key))throw Error('\u9700\u8981 64 \u4f4d\u9605\u8bfb\u5bc6\u94a5，\u8bf7\u91cd\u65b0\u9009\u62e9\u5bc6\u94a5\u6587\u4ef6。');
 key=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 }
 const client=await archiveClient(key);
 issues=await Promise.all(client.index.rows.map(client.load));issue=issues[0];
 list=issues.flatMap(i=>i.articles.map((a,n)=>Object.assign(a,{id:i.date+'-'+n,n,date:i.date,num:i.num,words:a.body.join('').length})));
 enrich();indexArchive();
 if(!stored&&$('remember').checked)await savedKey('set',key).catch(()=>alert('\u6d4f\u89c8\u5668\u672a\u80fd\u4fdd\u5b58\u5bc6\u94a5，\u672c\u6b21\u4ecd\u53ef\u9605\u8bfb。'));
 $('message').textContent='';$('access').hidden=$('seal').hidden=true;
 $('hero').hidden=true;document.body.classList.add('opened');
 for(let id of ['nav','shelf','lock','archiveBtn','lookup'])$(id).hidden=false;
 $('note').textContent='\u79c1\u4eba\u6863\u6848　/　\u8fdb\u5ea6\u4e0e\u504f\u597d\u4fdd\u5b58\u5728\u6b64\u6d4f\u89c8\u5668';
 route()
 }catch(e){$('message').textContent=e.message}
}
$('manual').onclick=()=>{$('paste').hidden=!$('paste').hidden;if(!$('paste').hidden)$('secret').focus()};
$('paste').onsubmit=e=>{e.preventDefault();const s=$('secret').value.trim();$('secret').value='';unlock(s)};
$('choose').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}};
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>1024){$('message').textContent='\u8bf7\u9009\u62e9\u9605\u8bfb\u5bc6\u94a5\u6587\u672c\u6587\u4ef6。';return}unlock((await f.text()).trim())};
$('lock').onclick=async()=>{try{await savedKey('del')}catch{alert('\u65e0\u6cd5\u8bbf\u95ee\u8bbe\u5907\u5b58\u50a8，\u8bf7\u5728\u6d4f\u89c8\u5668\u4e2d\u6e05\u9664\u6b64\u7ad9\u70b9\u7684\u6570\u636e。')}location.replace('/')};
const mins=a=>Math.max(1,Math.ceil(a.words/320))+' \u5206\u949f';
function save(a){return '<button class="pin" aria-label="\u6536\u85cf\u6587\u7ae0" aria-pressed="'+book.has(a.id)+'" data-id="'+a.id+'">'+icon('save',book.has(a.id))+'</button>'}
function title(a){return '<div class="meta"><b>'+esc(a.guide?.kind||a.tag)+'</b><span>'+esc(a.source)+'</span><span>'+mins(a)+'</span></div>'}
const fieldLabels={
 \u7cbe\u8bfb:['\u7814\u7a76\u80cc\u666f','\u6838\u5fc3\u65b9\u6cd5','\u5148\u770b\u54ea\u6761\u8bc1\u636e'],
 \u91cd\u70b9\u89e3\u8bfb:['\u7814\u7a76\u80cc\u666f','\u65b9\u6cd5\u62c6\u89e3','\u5173\u952e\u8bc1\u636e'],
 \u5feb\u89c8:['\u8981\u89e3\u51b3\u7684\u95ee\u9898','\u6838\u5fc3\u601d\u8def','\u503c\u5f97\u8ffd\u95ee'],
 \u5bfc\u8bfb:['\u95ee\u9898\u4ece\u54ea\u91cc\u6765','\u65b9\u6cd5\u601d\u8def','\u9605\u8bfb\u65f6\u8981\u6838\u5bf9'],
 \u9879\u76ee:['\u9002\u7528\u573a\u666f','\u4ece\u54ea\u91cc\u4e0a\u624b','\u91c7\u7528\u6761\u4ef6'],
 \u5de5\u5177:['\u8981\u89e3\u51b3\u7684\u9ebb\u70e6','\u8f93\u5165\u4e0e\u64cd\u4f5c','\u600e\u4e48\u9a8c\u6536'],
 \u6280\u80fd:['\u9002\u5408\u4ec0\u4e48\u65f6\u5019\u8c03\u7528','\u53ef\u590d\u5236\u7684\u4efb\u52a1\u793a\u4f8b','\u9a8c\u6536\u4e0e\u6743\u9650'],
 \u5de5\u4f5c\u6d41:['\u5e38\u89c1\u9057\u6f0f','\u6267\u884c\u987a\u5e8f','\u5931\u8d25\u65f6\u600e\u4e48\u5224\u65ad']
};
let kind='',scope='all',selected=new Set(),ordered=[];
function enrich(){
 for(const i of issues){
  const picks=i.picks||i.articles.slice(0,6).map(a=>a.slug);
  for(const a of i.articles){
   a.guide=i.notes?.[a.slug];
   if(i.github&&a.source.startsWith('GitHub \u65e5\u699c #'))a.source='\u9009\u7a3f\u65f6 · '+a.source;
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
 const labels=fieldLabels[g.kind],canCopy=g.kind==='\u6280\u80fd';
 let s='<section class="guide" id="guide"><div class="guideTop">'+esc(g.kind)+'　/　'+esc(a.slug)+'</div>';
 s+=g.fields.map((v,i)=>'<div class="part"><b>'+labels[i]+'</b><p>'+esc(v)+'</p>'+(canCopy&&i===1?'<button id="copyExample">\u590d\u5236\u4efb\u52a1\u793a\u4f8b</button>':'')+'</div>').join('')+'</section>';
 s+=methodPanel(a);
 if(g.trial){
  const t=g.trial;
  s+='<section class="evidence" id="evidence"><h3>\u8bfb\u61c2\u5173\u952e\u5bf9\u7167</h3><a class="paperRef" href="'+esc(t[1])+'" rel="noreferrer" target="_blank">'+esc(t[0])+' ↗</a><p>'+esc(t[2])+'</p>'+contrastFigure(a)+'<div class="table"><table>'+t.slice(3,-2).map((r,i)=>{const c=i?'td':'th';return '<tr>'+r.map(v=>'<'+c+'>'+esc(v)+'</'+c+'>').join('')+'</tr>'}).join('')+'</table></div><p>'+esc(t.at(-2))+'</p><div class="caution"><b>\u7ed3\u8bba\u8fb9\u754c</b> '+esc(t.at(-1))+'</div></section>';
 }else if(['\u5bfc\u8bfb','\u5feb\u89c8'].includes(g.kind))s+='<p class="fine">\u6309\u8bba\u6587\u6458\u8981\u6216\u5df2\u6838\u5bf9\u7247\u6bb5\u5bfc\u8bfb，\u672a\u505a\u5b8c\u6574\u5b9e\u9a8c\u590d\u6838。</p>';
 else s+='<p class="fine">\u4f9d\u636e\u9879\u76ee\u8d44\u6599\u6574\u7406，\u64cd\u4f5c\u4e3a\u4f7f\u7528\u5efa\u8bae，\u672a\u5728\u672c\u673a\u8bd5\u8dd1。</p>';
 return s+'<h3 class="subhead" id="text">'+({\u6280\u80fd:'\u7ed3\u5408\u5b9e\u4f8b\u770b\u7528\u6cd5',\u9879\u76ee:'\u9879\u76ee\u8bf4\u660e',\u5de5\u4f5c\u6d41:'\u6848\u4f8b\u590d\u76d8',\u5de5\u5177:'\u64cd\u4f5c\u7ec6\u8282'}[g.kind]||'\u65b9\u6cd5\u4e0e\u5ef6\u4f38')+'</h3>'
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
 const modes=[['all','\u5168\u90e8\u4fe1\u606f',()=>true],['picks','\u7cbe\u9009',a=>a.priority>=0],['papers','\u8bba\u6587',isPaper],['repos','GitHub',a=>a.tags.includes('GitHub')],['skills','Skills',a=>a.tags.includes('Skills')],['unread','\u672a\u8bfb',a=>!progressOf(a.id).done]];
 $('strip').hidden=!home;
 $('strip').innerHTML=modes.map(([id,name,fn])=>'<button data-scope="'+id+'" aria-pressed="'+(scope===id)+'">'+name+' <b>'+matches.filter(fn).length+'</b></button>').join('');
 const chosen=home?matches.filter(modes.find(m=>m[0]===scope)[2]):matches;
 const kinds=Object.keys(fieldLabels).filter(k=>chosen.some(a=>a.guide?.kind===k));
 $('types').innerHTML=kinds.length?'<span>\u5185\u5bb9\u7c7b\u578b</span>'+['',...kinds].map(k=>'<button data-kind="'+k+'" aria-pressed="'+(k===kind)+'">'+((k||'\u4e0d\u9650')+' '+chosen.filter(a=>!k||a.guide?.kind===k).length)+'</button>').join(''):'';
 const pool=chosen.filter(a=>!kind||a.guide?.kind===kind);
 const labels=[...new Set(pool.flatMap(a=>a.tags))].filter(t=>!home||scope==='all'||scope==='picks'||t!==modes.find(m=>m[0]===scope)[1]);
 const test=a=>[...selected].every(t=>a.tags.includes(t));
 ordered=pool.filter(test);
 if(home&&scope==='picks')ordered.sort((a,b)=>a.priority-b.priority);
 if(home&&['papers','repos','skills'].includes(scope))ordered.sort((a,b)=>(a.rank||1e6)-(b.rank||1e6));
 const choose=(t,on,ct)=>'<button data-tag="'+esc(t)+'" aria-pressed="'+on+'" '+(ct===0&&!on?'disabled':'')+'>'+esc(t)+(ct===undefined?'':' <em>'+ct+'</em>')+'</button>';
 $('tags').innerHTML=choose('\u5168\u90e8',!selected.size)+labels.map(t=>choose(t,selected.has(t),ordered.filter(a=>a.tags.includes(t)).length)).join('');
 const archive=view==='archive'&&!q&&!kind&&!selected.size;
 $('title').textContent=q?'\u641c\u7d22\u7ed3\u679c':view==='saved'?'\u6211\u7684\u6536\u85cf':view==='archive'?'\u5386\u53f2\u5f52\u6863':'\u672c\u671f\u9605\u8bfb';
 $('filterHead').textContent=[kind,...selected].filter(Boolean).join(' + ')||'\u6309\u7c7b\u578b\u548c\u6807\u7b7e\u7b5b\u9009';
 $('clear').hidden=!selected.size&&!kind&&!q;
 $('count').textContent=archive?issues.length+' \u671f · '+list.length+' \u6761':ordered.length+' \u6761'+(selected.size?' · \u540c\u65f6\u5305\u542b '+[...selected].join(' + '):' · \u53ef\u7ec4\u5408\u9009\u62e9\u591a\u4e2a\u6807\u7b7e');
 if(archive){
 $('feed').innerHTML=issues.map(i=>'<a class="archive" href="#issue/'+i.date+'"><small>'+i.date+'　/　VOL. '+esc(i.num)+'</small><strong>'+esc(i.articles[0].title)+'</strong><span>'+i.articles.length+' \u6761　→</span></a>').join('');return
 }
 const rows=ordered;
 $('feed').innerHTML=rows.map((a,i)=>'<div class="entry"><a href="#read/'+a.id+'"><span class="no">'+String(i+1).padStart(2,'0')+'</span><div><div class="meta">'+(readState(a)?'<span class="readBadge">'+readState(a)+'</span>':'')+(a.priority>=0?'<strong>\u7cbe\u9009</strong>':'')+'<b>'+esc(a.guide?.kind||a.tag)+'</b><span>'+esc(a.source)+'</span><span>'+mins(a)+'</span></div><h3>'+esc(a.title)+'</h3><p>'+esc(a.summary)+'</p><div class="labels">'+a.tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div></div><small>'+(home?esc(a.slug):a.date)+'　↗</small></a>'+save(a)+'</div>').join('')||'<p class="empty">'+(q||selected.size?'\u6ca1\u6709\u5339\u914d\u7684\u6587\u7ae0，\u8bd5\u8bd5\u5176\u4ed6\u5173\u952e\u8bcd。':view==='saved'?'\u70b9\u6587\u7ae0\u65c1\u7684\u4e66\u7b7e，\u5c31\u80fd\u5728\u8fd9\u91cc\u56de\u770b。':'\u672c\u671f\u6682\u65e0\u8fd9\u7c7b\u4fe1\u606f。')+'</p>'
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
 if(a.guide?.extend)html='<details class="extraRead"><summary>\u5c55\u5f00\u8865\u5145\u8bf4\u660e\u4e0e\u4f8b\u5b50</summary>'+html+'</details>';
 const pos=ordered.indexOf(a),nxt=pos<0?null:ordered[pos+1];
 const links=a.links.filter(l=>l[1].startsWith('https://')).map(([l,u])=>external(l,u,'src')).join('');
 const guided=!!a.guide, headings=guided?[['guide','\u5bfc\u8bfb'],a.lens&&['visual','\u56fe\u89e3'],findTrial(a)&&['evidence','\u8bc1\u636e'],['text','\u6b63\u6587'],['sources','\u539f\u4ef6']].filter(Boolean):[];
 const sourceChecks=isPaper(a)?availability(a):'';
 const prompt=a.lens?.ask?'<details class="ask"><summary>\u5e26\u7740\u95ee\u9898\u7ee7\u7eed\u67e5\u539f\u6587</summary><p id="followup">'+esc(a.lens.ask)+'<br>'+esc(a.guide.trial[1])+'</p><button id="copyQuestion">\u590d\u5236\u7ed9 Codex</button></details>':'';
 const candidate=inboxPapers.get(a.paperID);
 $('article').innerHTML='<small>VOL. '+esc(a.num)+'　 /　'+a.date+(candidate?'　·　'+candidate.date+' \u6536\u5165\u5019\u9009':'')+'</small><h2 id="headline">'+esc(a.title)+'</h2>'+title(a)+(a.guide?.byline?'<p class="fine byline">'+esc(a.guide.byline)+'</p>':'')+'<p class="abstract">'+esc(a.summary)+'</p>'+
 (headings.length?'<div class="jump">'+headings.map(([id,text])=>'<button data-jump="'+id+'">'+text+'</button>').join('')+'</div>':'')+
 '<section id="prefPanel">'+selections(a)+'</section>'+study(a)+html+
 (a.lens?.test?'<section class="hypothesis"><h3>\u53ef\u4ee5\u600e\u6837\u9a8c\u8bc1</h3><p>'+esc(a.lens.test)+'</p><small>\u8fc1\u79fb\u5047\u8bbe · \u5c1a\u672a\u5b9e\u6d4b</small></section>':'')+
 '<h3 id="sources">\u539f\u6587\u4e0e\u8d44\u6599</h3>'+sourceChecks+
 (a.lens?.resources?'<p class="fine">\u5165\u53e3\u6838\u5bf9\u622a\u81f3 '+a.date+'，\u4e0d\u4ee3\u8868\u5df2\u4e0b\u8f7d、\u8fd0\u884c\u6216\u590d\u73b0\u8bba\u6587\u7ed3\u679c。</p>':'')+
 links+'<div id="watchPanel">'+watchPanel(a)+'</div>'+prompt+connections(a)+relatedBlock(a)+
 '<div class="endRow">'+control('react','done',progressOf(a.id).done?'\u5df2\u8bfb ✓':'\u6807\u4e3a\u5df2\u8bfb',!!progressOf(a.id).done)+'<button data-jump="start">\u56de\u5230\u5f00\u5934 ↑</button></div>'+
 (nxt?'<a class="next" href="#read/'+nxt.id+'">\u4e0b\u4e00\u7bc7　'+esc(nxt.title)+' →</a>':'<button class="next" id="end">\u8fd4\u56de\u76ee\u5f55 ↑</button>');
 if(a.lens?.art==='grid'&&$('visual')){
  const more=document.createElement('details');more.className='example';
  more.innerHTML='<summary>\u8bd5\u4e00\u8bd5　\u5207\u6362\u7acb\u4ea4\u6865\u4e0e\u5e73\u9762\u8def\u53e3</summary>';
  more.append($('map').closest('figure'));$('visual').append(more)
 }
 if(a.guide?.kind==='\u7cbe\u8bfb'){
  const hs=[...$('article').querySelectorAll('h3:not(.subhead)')];
  const links=document.createElement('details');links.className='chapters';
  links.innerHTML='<summary>\u7ae0\u8282\u5bfc\u822a　·　'+hs.length+' \u8282</summary>'+hs.map((h,i)=>'<button data-chapter="'+i+'">'+String(i+1).padStart(2,'0')+'　'+esc(h.textContent)+'</button>').join('');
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
 try{await navigator.clipboard.writeText(value);button.textContent='\u5df2\u590d\u5236'}catch{button.textContent='\u8bf7\u957f\u6309\u4e0a\u65b9\u6587\u5b57\u590d\u5236'}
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
 if(!$('pageMark').firstChild)$('pageMark').innerHTML='<button data-jump="start" title="\u56de\u5230\u5f00\u5934"></button>';
 $('pageMark').firstChild.textContent=pct+'% ↑';
 const last=progressOf(active.id),done=last.done||(!opening&&ratio>=.985&&last.ratio<.985);
 if(opening||done!==last.done||Math.abs(ratio-(last.ratio||0))>.002)saveProgress(active,ratio,!!done);
 for(const button of d.querySelectorAll('[data-react=done]')){
  button.textContent=done?'\u5df2\u8bfb ✓':'\u6807\u4e3a\u5df2\u8bfb';button.setAttribute('aria-pressed',!!done);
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
  end.setAttribute('aria-pressed',!!progressOf(active.id).done);end.textContent=progressOf(active.id).done?'\u5df2\u8bfb ✓':'\u6807\u4e3a\u5df2\u8bfb'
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
 if(b.dataset.tag){const t=b.dataset.tag;if(t==='\u5168\u90e8')selected.clear();else if(selected.has(t))selected.delete(t);else selected.add(t);refresh()}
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
