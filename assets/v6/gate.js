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
// Shared non-extractable CryptoKey in the existing device vault.
if(/^#(?:read|discover|compare|desk|search|topics|saved-old)\//.test(location.hash)||/^#(?:discover|compare|desk|topics|search)$/.test(location.hash)){
 location.replace('/classic.html'+location.hash);
}
let opening=false;
async function unlock(key,stored=false){
 if(opening)return;
 opening=true;
 $('message').textContent='正在打开档案…';
 try{
 if(!window.crypto.subtle)throw Error('请使用 HTTPS 打开网站。');
 if(!stored){
  if(!/^[a-f\d]{64}$/i.test(key))throw Error('需要 64 位阅读密钥，请重新选择密钥文件。');
  key=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 }
 const decrypt=async(path,archive=false)=>{
  const response=await fetch(path,{cache:archive?'no-store':'default'}).catch(()=>null);
  if(!response?.ok)throw Error('无法读取档案，请检查网络后重试。');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12)).catch(()=>{throw Error('密钥不匹配或档案不完整，请核对后重试。')});
  return JSON.parse(new TextDecoder().decode(buf));
 };
 const openAsset=ref=>{
  if(!/^[0-9a-f]{16}$/.test(ref))throw Error('图版索引无效');
  return decrypt('/assets/v6/'+ref+'.bin');
 };
 const issues=await decrypt('/library.bin?ts='+Date.now(),true);
 if(!stored&&$('remember').checked)await savedKey('set',key).catch(()=>alert('浏览器未能保存密钥，本次仍可阅读。'));
 const pack=await openAsset('09ca96fe6ebd1431');
 const css=document.createElement('link');css.rel='stylesheet';css.href='/assets/v6/studio.css?v=354a3029614520f9';
 const ready=new Promise((yes,no)=>{css.onload=yes;css.onerror=no});
 css.media='print';document.head.append(css);await ready;
 const lock=async()=>{try{await savedKey('del')}catch{alert('请在浏览器中清除此站点的数据。')}location.replace('/')};
 document.querySelectorAll('link[rel="stylesheet"]').forEach(el=>{if(el!==css)el.disabled=true});
 css.media='all';
 document.body.className='';
 document.body.innerHTML='<div id="app"></div><dialog id="pop"></dialog><div id="toast" role="status"></div>';
 showStudio(issues,pack,openAsset,lock);
 }catch(e){
  opening=false;
  if($('message'))$('message').textContent=e.message||'新版暂不可用，请使用经典版。';
  else document.body.innerHTML='<main><p>新版未能载入，请刷新重试。</p><a href="/classic.html">使用经典版</a></main>';
 }
}

$('manual').onclick=()=>{$('paste').hidden=!$('paste').hidden;if(!$('paste').hidden)$('secret').focus()};
$('paste').onsubmit=e=>{e.preventDefault();const s=$('secret').value.trim();$('secret').value='';unlock(s)};
$('choose').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click()}};
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>1024){$('message').textContent='请选择阅读密钥文本文件。';return}unlock((await f.text()).trim())};
savedKey('get').then(k=>{if(k)unlock(k,true)}).catch(()=>{});
