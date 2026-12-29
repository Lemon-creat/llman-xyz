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
const get=k=>{try{return localStorage.getItem(k)}catch{}};
function put(k,v){try{localStorage.setItem(k,v)}catch{}}
function theme(dark){document.body.classList.toggle('dark',dark);$('theme').innerHTML=icon(dark?'sun':'moon');put('theme',dark?'dark':'light')}
theme(get('theme')==='dark');$('theme').onclick=()=>theme(!document.body.classList.contains('dark'));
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
// Shared non-extractable CryptoKey in the existing device vault.
if(/^#(?:read|discover|desk|search|saved-old)\//.test(location.hash)||/^#(?:discover|desk|search)$/.test(location.hash)){
 location.replace('/classic.html'+location.hash);
}
let opening=false;
async function unlock(key,stored=false){
 if(opening)return;
 opening=true;
 $('message').textContent='\u6b63\u5728\u6253\u5f00\u6863\u6848…';
 try{
 if(!window.crypto.subtle)throw Error('\u8bf7\u4f7f\u7528 HTTPS \u6253\u5f00\u7f51\u7ad9。');
 if(!stored){
  if(!/^[a-f\d]{64}$/i.test(key))throw Error('\u9700\u8981 64 \u4f4d\u9605\u8bfb\u5bc6\u94a5，\u8bf7\u91cd\u65b0\u9009\u62e9\u5bc6\u94a5\u6587\u4ef6。');
  key=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 }
 const client=await archiveClient(key);
 const [latest,pack]=await Promise.all([client.load(client.index.rows[0]),client.asset('dd0160ff25a4b73c')]);
 if(!stored&&$('remember').checked)await savedKey('set',key).catch(()=>alert('\u6d4f\u89c8\u5668\u672a\u80fd\u4fdd\u5b58\u5bc6\u94a5，\u672c\u6b21\u4ecd\u53ef\u9605\u8bfb。'));

 const css=document.createElement('link');css.rel='stylesheet';css.href='/assets/v6/studio.css?v=bb58881cadaac09f';
 const ready=new Promise((yes,no)=>{css.onload=yes;css.onerror=no});
 css.media='print';document.head.append(css);await ready;
 const lock=async()=>{try{await savedKey('del')}catch{alert('\u8bf7\u5728\u6d4f\u89c8\u5668\u4e2d\u6e05\u9664\u6b64\u7ad9\u70b9\u7684\u6570\u636e。')}location.replace('/')};
 document.querySelectorAll('link[rel="stylesheet"]').forEach(el=>{if(el!==css)el.disabled=true});
 css.media='all';
 document.body.className='';
 document.body.innerHTML='<div id="app"></div><dialog id="pop"></dialog><div id="toast" role="status"></div>';
 await showStudio([latest],pack,client.asset,lock,client);
 }catch(e){
  opening=false;
  if($('message'))$('message').textContent=e.message||'\u65b0\u7248\u6682\u4e0d\u53ef\u7528，\u8bf7\u4f7f\u7528\u7ecf\u5178\u7248。';
  else document.body.innerHTML='<main><p>\u65b0\u7248\u672a\u80fd\u8f7d\u5165，\u8bf7\u5237\u65b0\u91cd\u8bd5。</p><a href="/classic.html">\u4f7f\u7528\u7ecf\u5178\u7248</a></main>';
 }
}

$('manual').onclick=()=>{$('paste').hidden=!$('paste').hidden;if(!$('paste').hidden)$('secret').focus()};
$('paste').onsubmit=e=>{e.preventDefault();const s=$('secret').value.trim();$('secret').value='';unlock(s)};
$('choose').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}};
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>1024){$('message').textContent='\u8bf7\u9009\u62e9\u9605\u8bfb\u5bc6\u94a5\u6587\u672c\u6587\u4ef6。';return}unlock((await f.text()).trim())};
savedKey('get').then(k=>{if(k)unlock(k,true)}).catch(()=>{});
