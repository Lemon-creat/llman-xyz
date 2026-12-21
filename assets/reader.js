'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const paths={save:'M6 3H18V21L12 17L6 21Z',search:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',moon:'M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15Z',sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 2V4M12 20V22M2 12H4M20 12H22M5 5L6.5 6.5M17.5 17.5L19 19M5 19L6.5 17.5M17.5 6.5L19 5',lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17'};
const icon=(k,filled=false)=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
let issues=[],list=[],issue,view='latest',tag='全部',active,db,book=new Set(),size=17;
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
function title(a){return '<div class="meta"><b>'+esc(a.tag)+'</b><span>'+esc(a.source)+'</span><span>'+mins(a)+'</span></div>'}
function render(){
 const q=$('query').value.trim().toLowerCase(),first=issue.articles[0],home=view==='latest'&&!q,cover=home&&tag==='全部';
 $('edition').hidden=!home;$('hero').hidden=!cover;
 $('edition').innerHTML='<span><i></i>第 '+esc(issue.num)+' 期　 /　'+issue.date.replaceAll('-','.')+'　周'+'日一二三四五六'[new Date(issue.date+'T12:00:00').getDay()]+'</span><span>'+issue.articles.length+' 篇选读　·　约 '+Math.ceil(issue.articles.reduce((s,a)=>s+a.words,0)/320)+' 分钟</span>';
 $('lead').innerHTML='<div class="eyebrow"><i></i>本期焦点　 /　'+esc(first.tag)+'</div><h1>'+esc(first.title).replace(/^(.{4,8}，)(?=.{4,9}$)/,s=>s+'<br>')+'</h1><p>'+esc(first.summary)+'</p><div class="row"><a class="btn" href="#read/'+first.id+'">阅读专题　→</a>'+save(first)+'</div>';
 document.querySelector('figure').hidden=issue.date!=='2026-12-21';
 $('hero').classList.toggle('noart',issue.date!=='2026-12-21');
 for(const b of document.querySelectorAll('[data-view]')) b.classList.toggle('current',b.dataset.view===view);
 const base=view==='saved'?list.filter(a=>book.has(a.id)):view==='archive'||q?list:issue.articles;
 const matches=base.filter(a=>!q||[a.title,a.slug,a.summary,a.tag,a.date,...a.body,...a.links.flat()].join(' ').toLowerCase().includes(q));
 const labels=['全部',...new Set(matches.map(a=>a.tag))];if(!labels.includes(tag))tag='全部';
 $('tags').innerHTML=labels.map(t=>'<button data-tag="'+esc(t)+'" aria-pressed="'+(t===tag)+'">'+esc(t)+'</button>').join('');
 $('title').textContent=q?'搜索结果':view==='saved'?'我的收藏':view==='archive'?'历史归档':cover?'本期选读':'分类阅读';
 if(view==='archive'&&!q&&tag==='全部'){
 $('feed').innerHTML=issues.map(i=>'<a class="archive" href="#issue/'+i.date+'"><small>'+i.date+'　/　VOL. '+esc(i.num)+'</small><strong>'+esc(i.articles[0].title)+'</strong><span>'+i.articles.length+' 篇　→</span></a>').join('');return
 }
 const rows=matches.filter(a=>(tag==='全部'||tag===a.tag)&&(!cover||a!==first));
 $('feed').innerHTML=rows.map(a=>'<div class="entry"><a href="#read/'+a.id+'"><span class="no">'+String(a.n+1).padStart(2,'0')+'</span><div>'+title(a)+'<h3>'+esc(a.title)+'</h3><p>'+esc(a.summary)+'</p></div><small>'+(home?esc(a.slug):a.date)+'　↗</small></a>'+save(a)+'</div>').join('')||'<p class="empty">'+(q?'没有匹配的文章，试试其他关键词。':view==='saved'?'点文章旁的书签，就能在这里回看。':'本期文章已列在上方。')+'</p>'
}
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
 const nxt=list.find(x=>x.date===a.date&&x.n===a.n+1);
 $('article').innerHTML='<small>VOL. '+esc(a.num)+'　 /　'+a.date+'</small><h2 id="headline">'+esc(a.title)+'</h2>'+title(a)+'<p class="abstract">'+esc(a.summary)+'</p>'+html+'<h3>原文与资料</h3>'+a.links.filter(l=>l[1].startsWith('https://')).map(([l,u])=>'<a class="src" href="'+esc(u)+'" target="_blank" rel="noreferrer">'+esc(l)+' ↗</a>').join('')+(nxt?'<a class="next" href="#read/'+nxt.id+'">下一篇　'+esc(nxt.title)+' →</a>':'<button class="next" id="end">回到目录 ↑</button>');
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
 if(prev===hash&&$('feed').children.length){render();return}
 prev=hash;view=['archive','saved'].includes(dest)?dest:'latest';
 issue=issues.find(it=>dest==='issue'&&it.date===x)||issues[0];
 tag='全部';$('query').value='';render();scrollTo(0,0)
}
function back(){location.hash=ret||''}
$('close').onclick=back;$('reader').oncancel=e=>{e.preventDefault();back()};
$('reader').onclick=e=>{if(e.target===$('reader')&&(e.clientX<e.target.getBoundingClientRect().left||e.clientX>e.target.getBoundingClientRect().right))back()};
$('larger').onclick=()=>zoom(1);$('smaller').onclick=()=>zoom(-1);$('fav').onclick=()=>toggle(active.id);
window.onhashchange=route;
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.tag){tag=b.dataset.tag;render();$('shelf').scrollIntoView()}
 if(b.dataset.id)toggle(b.dataset.id);
 if(b.dataset.view){prev='!';location.hash=b.dataset.view==='latest'?'':b.dataset.view;route()}
});
$('query').oninput=()=>{tag='全部';render();if(!$('query').value)scrollTo(0,0)};
savedKey('get').then(k=>{if(k)unlock(k,true)}).catch(()=>{});
