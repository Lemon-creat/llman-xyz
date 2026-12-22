'use strict';
// Deterministic vector illustrations. All positions are synthetic, unrelated
// to any input image, coordinates or model output. No external assets.
const illustrations=(()=>{
 const tileCache=new Map();
 const path=(d,c,w=1,x='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" '+x+'/>';
 const line=(a,b,c,d,color,w=1,x='')=>path('M'+a+' '+b+' L'+c+' '+d,color,w,x);
 const box=(x,y,w,h,c,a='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" '+a+'/>';
 const dot=(x,y,r,c,edge='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+edge+'" stroke-width="'+w+'"/>';
 const txt=(x,y,s,c='#eef5e7',z=13,anchor='middle')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+anchor+'" font-family="Arial, sans-serif" font-size="'+z+'">'+s+'</text>';
 const tan='#f4e3ac',sea='#96e8d6',orange='#ff8554',cream='#f8f5de',bg='#103d38',gold='#ffcf73';
 const group=(content,a)=>'<g '+a+'>'+content+'</g>';
 const rnd=seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 const curve=(f,n=32)=>Array.from({length:n+1},(_,i)=>(i?'L':'M')+f(i/n).map(a=>Math.round(a*10)/10).join(' ')).join('');
 function plate(type){
  if(tileCache.has(type))return tileCache.get(type);
  const random=rnd(117),round=Math.round;
  let s=box(0,0,640,264,({wave:'#132e46',forest:'#173f34',filament:'#421f25',cloud:'#222543'})[type]||'#0b3531');
  const grid=(step,color)=>{let g='';for(let x=0;x<=640;x+=step)g+=line(x,0,x,264,color,.6);for(let y=0;y<=264;y+=step)g+=line(0,y,640,y,color,.6);return g};
  if(type==='junction'||type==='grid'){
   // Contours, parcels, water, carriageways and a highlighted graph.
   let blocks='';
   for(let i=-2;i<21;i++)for(let j=-4;j<13;j++){
    if(random()<.24)continue;
    const x=i*35,y=j*29;
    const c=['#1b5147','#2b5f52','#18483e','#245f4f','#356558'][round(random()*4)];
    blocks+=box(x,y,32,26,c,'rx="1.4"');
    if(random()<.64)blocks+=box(x+3,y+3,4+round(random()*17),4+round(random()*13),'#638476','opacity=".53" rx="1"');
   }
   s+=group(blocks,'transform="rotate(-21 320 132)" opacity=".8"');
   const river='M-25 163C68 112 120 230 227 190S391 152 418 76S572 46 673 -45';
   s+=path(river,'#447c6c',29)+path(river,'#0d393c',26)+path(river,'#3c7467',1);
   let cont='';
   for(let i=-10;i<20;i++){
    cont+=path(curve(t=>[640*t,i*15+20*Math.cos(t*8)+12*Math.sin(t*21+i*.35)+2.5*Math.cos(85*t+i*.3)],68),'#a7d9ab',.6);
   }
   s+=group(cont,'opacity=".24"');
   for(const [j,d] of [
     'M-10 38 L140 130Q253 202 284 288','M-20 239 Q90 165 140 75T254 -12','M420 -10 Q415 80 500 110T670 144','M415 285Q410 187 501 165T673 79',
     'M108 287L202 107 Q219 69 334 91 T500 72L638 -26','M117 -10L266 69 Q366 122 466 206L540 273'
   ].entries())s+=path(d,'#0e3834',j<4?6:5)+path(d,'#8fae92',j<4?2.4:1.4);
   const chord='M183 -20 C220 43 263 62 318 127S392 209 443 288';
   const main='M-24 220 C122 190 219 146 318 127 S501 112 686 60';
   const ramps=[
    'M202 8 C221 46 227 71 226 104 C226 148 288 131 269 98 C245 59 199 104 175 145 Q157 168 111 182',
    'M510 109 C453 111 415 66 376 68 C319 71 325 124 376 110 C404 102 385 75 362 85 Q333 101 307 106',
    'M132 177 C216 152 227 225 289 205 C324 194 307 138 266 162 C235 186 319 185 337 235 Q348 257 359 285',
    'M425 258 C390 187 442 184 421 145 C395 98 343 154 382 174 C406 185 425 155 450 137 Q465 125 524 106'];
   for(const d of ramps)s+=path(d,'#0b322e',9)+path(d,'#b4c7a6',3.8);
   function track(d,c){return path(d,'#091f20',21)+path(d,c,16)+path(d,'#284736',2)+path(d,'#193a30',.8,'stroke-dasharray="4 6"')}
   s+=track(chord,'#9cd0bb')+track(main,'#f1d9a6');
   s+=path(main,orange,3)+path('M132 177 C216 152 227 225 289 205 C324 194 307 138 266 162',orange,2);
   s+=dot(318,127,59,'none','#faf3c2',1)+dot(318,127,50,'none','#faf3c2',.55);
   for(const [x,y,label] of [[132,178,'A'],[498,104,'B']])s+=dot(x,y,7,orange,cream,2.5)+line(x,y-8,x,y-33,cream)+box(x-11,y-53,22,20,cream,'rx="4"')+txt(x,y-39,label,'#103f38',13);
   for(const [x,y] of [[226,149],[405,115],[265,72],[379,196],[286,205]])s+=dot(x,y,4.4,'#164f43',cream,1.8);
   s+=path('M318 56v22 M318 177v22 M246 127h22 M368 127h22',cream,1.6);
   s+=txt(605,37,'N',cream,11)+path('M600 60 L605 42 610 60 605 55Z',cream,1.4);
  }else if(type==='forest'){
   // A sequence of offset observation planes with a changing perimeter.
   s+=group(grid(21,'#8dc796'),'opacity=".18"');
   for(let i=0;i<24;i++)s+=path(curve(t=>[t*640,12*i+34*Math.sin(t*6.4+i*.11)+9*Math.sin(16*t-i*.2)],24),'#406557',.9);
   for(let k=0;k<3;k++){
    let g=box(0,0,162,152,'#10322e','stroke="#bbe4b7" stroke-width="1.7" rx="3"');
    const r=rnd(17),greens=['#387455','#679458','#255945','#a8bc66','#86b27b'];
    for(let i=0;i<13;i++)for(let j=0;j<12;j++){
     const a=r(),b=r(),t=(i-6)**2+(j-6)**2+r()*9+5*Math.sin(i+j);
     let hot=t<k*11;
     g+=box(4+12*i,5+12*j,11.5,11.5,hot?(b>.5?orange:gold):greens[Math.floor(a*greens.length)]);
    }
    g+=path('M25 -1Q29 38 45 43 T105 85 Q129 126 114 153','#184838',9)+path('M25 -1Q29 38 45 43 T105 85 Q129 126 114 153',sea,3);
    if(k)g+=dot(77,74,k*15+18,'none',cream,1.4);
    s+=group(g,'transform="translate('+(48+k*142)+' '+(96-k*13)+') matrix(1 -.28 .35 .9 0 0)"');
   }
   s+=path('M182 248 L521 192 l-11 -4',cream,1.3)+dot(383,214,5,orange)+txt(445,236,'t + Δt',cream,15);
  }else if(type==='filament'){
   s+=dot(320,132,118,'#f08242','#feb45f',3);
   for(let i=0;i<95;i++){
    const t=random()*Math.PI*2,l=Math.sqrt(random())*105,x=round(320+Math.sin(t)*l),y=round(132+Math.cos(t)*l);
    s+=path('M'+x+' '+y+' q12 -14 17 1',random()>.5?'#f8ba5b':'#bd4932',round(random()*4)+1);
   }
   for(const d of ['M272 49Q330 51 307 88 T375 96','M227 110C248 174 331 137 262 205','M300 201Q351 183 335 171 T417 147'])s+=path(d,'#a53a24',8)+path(d,'#4a2026',3.5);
   s+=group(grid(38,cream),'opacity=".1"')+dot(320,132,132,'none',cream,1);
  }else if(type==='cloud'){
   s+=group(grid(25,'#e1ddf2'),'opacity=".18"')+box(390,80,198,110,'#95bfde','opacity=".13"');
   for(let i=0;i<45;i++){
    const y=round(19+random()*224),yy=round(80+random()*110),cy=round(random()*295);
    s+=path('M69 '+y+' C166 '+cy+' 275 '+cy+' 410 '+yy+' S500 '+yy+' 571 '+yy,i%3?sea:gold,.9,'opacity=".68"')+dot(70,y,2.4,cream)+dot(571,yy,3.2,i%3?sea:gold);
   }
   s+=path('M381 80 H590M381 190H590',cream,1.3,'stroke-dasharray="6 5"');
  }else{
   s+=group(grid(21,'#6ebdcc'),'opacity=".26"');
   for(let i=0;i<70;i++){
    const d=curve(t=>[640*t,85+i*1.45+Math.sin(t*9+i*.049)*65*Math.sin(t*2.75)+Math.cos(11*t+i*.03)*26],52);
    s+=path(d,i%9===0?'#f8edcb':i>36?'#58d4c3':'#6f9fe5',i%9===0?1.6:.65,'opacity=".87"');
   }
   s+=path('M0 137C93 121 213 254 294 127S456 -7 640 161',orange,4.2);
   for(let i=0;i<7;i++){let x=164+52*i,y=72+i*10;s+=box(x,y,6,6,tan)+line(x+3,y+6,x+3,206,'#ffffff',.9,'stroke-dasharray="2 5"')}
   s+=box(275,62,90,140,'none','stroke="#e1ebeb" stroke-width="1.5" stroke-dasharray="6 4"');
  }
  for(let i=0;i<4;i++)s+=line(22+i*15,242,36+i*15,242,i%2?cream:'#94b4a4',3);
  const value='<svg class="plate" aria-hidden="true" viewBox="0 0 640 264" preserveAspectRatio="xMidYMid slice">'+s+'</svg>';
  tileCache.set(type,value);return value;
 }
 function frame(type,k){
  const main='#cdf4dc',dim='#527a70',hot=orange;
  let s=box(0,0,460,164,'#123c37');
  for(let i=0;i<24;i++)s+=line(i*20,0,i*20,164,'#1e4b44');
  for(let i=0;i<9;i++)s+=line(0,i*20,460,i*20,'#1e4b44');
  if(type==='junction'||type==='grid'){
   const c=type==='grid';
   if(k===2&&c){
    for(let j=0;j<2;j++){
     const x=28+j*229;
     s+=box(x,15,173,123,'#225748','stroke="#8bbfac" rx="6"');
     const one='M'+(x+43)+' 22l84 106',two='M'+(x+10)+' 102l151 -55';
     s+=path(one,sea,10)+path(two,bg,26)+path(two,tan,13);
     if(j)s+=dot(x+84,75,11,bg,sea,5);
     s+=txt(x+85,158,j?'−':'+',j?hot:sea,23);
    }
   }else if(k===1&&!c){
    for(const [x,y,u,v] of [[56,55,201,55],[201,55,360,55],[179,122,297,122]])s+=line(x,y,u,v,main,2.4);
    for(const [x,y,j] of [[56,55,1],[201,55,2],[360,55,3],[179,122,4],[297,122,5]])s+=dot(x,y,17,j<4?hot:sea)+txt(x,y+5,'e'+j,bg,14);
    s+=line(204,76,181,100,dim,2,'stroke-dasharray="4 5"')+txt(222,95,'×',cream,18);
   }else{
    const p='M29 113L151 85 300 66 431 41',q='M183 15L212 57 292 151';
    s+=path(q,dim,20)+path(q,sea,8)+path(p,'#0c312d',30)+path(p,k===0?tan:hot,10);
    if(k===0||!c){
     for(const [x,y,j] of [[90,120,1],[183,107,2],[373,82,3],[230,29,4],[303,124,5]])s+=txt(x,y,'e'+j,j<=3?tan:sea,17);
     for(const [x,y] of [[29,113],[151,85],[300,66],[431,41],[183,15],[212,57],[292,151]])s+=dot(x,y,5,cream,bg,1.2);
    }
    s+=dot(226,75,k===0?30:38,'none',main,1.5);
    if(k===2&&!c){
     s+=path('M151 85L212 57',hot,1.5,'stroke-dasharray="3 5"')+txt(177,70,'×',cream,21);
     for(let i=1;i<=4;i++)s+=dot(153+i*29,85-i*3.8,3,bg);
    }
    if(c&&k>0)s+=path(p,tan,2,'stroke-dasharray="9 5"')+path('M14 57 L149 15M353 138L450 106',dim,3);
   }
  }else if(type==='wave'){
   const strip=(x,y,t)=>box(x,y,60,80,'#29706b','rx="4" stroke="#a0ddc7"')+path('M'+(x+7)+' '+(y+60)+'q13 -23 46 -13',main,3)+dot(x+12+t*8,y+25,6,hot);
   if(k!==1){
    for(let i=0;i<5;i++)s+=strip(24+i*87,35,i)+txt(54+i*87,138,'t'+i,cream);
    if(k===2)s+=line(36,60,402,60,hot,1.6,'stroke-dasharray="4 5"');
   }else{
    s+=box(43,35,86,86,sea,'rx="7"')+txt(86,83,'c',bg,23)+txt(155,85,'+',cream,28);
    for(let i=0;i<4;i++)s+=box(186+i*60,53,46,49,hot,'rx="6"')+txt(209+i*60,83,'m'+(i+1),bg,15);
    s+=txt(295,133,'K = 4',main);
   }
  }else if(type==='forest'){
   const p=[.22,.85,.46,.64,.90,.93,.78,.49,.91],counts=[0,1,0,1,2,3,0,0,0];
   for(let i=0;i<9;i++){
    const x=39+i*48,h=k===0?p[i]*100:counts[i]*29;
    s+=box(x-11,131-h,22,h,p[i]>.6?hot:dim,'rx="3"')+txt(x,150,'t'+i,main,11);
    if(k===1)s+=txt(x,121-h,counts[i],cream,13);
   }
   s+=line(17,k?44:71,441,k?44:71,main,1,'stroke-dasharray="6 4"');
   if(k===2)s+=box(297,19,144,113,'#55766f','opacity=".45"')+dot(279,44,8,gold)+txt(277,24,'!',gold,17)+txt(372,79,'365 d',main,16);
   else s+=txt(431,k?32:61,k?'μ = 3':'η = .6',cream,13,'end');
  }else if(type==='cloud'){
   const rand=rnd(3);
   s+=box(320,42,125,78,'#275b4f')+path('M320 42H445 M320 120H445',main,1,'stroke-dasharray="6 4"');
   for(let i=0;i<11;i++){
    const x=24,y=22+rand()*125,yy=k===2?48+rand()*66:12+rand()*142;
    const color=k?(yy>42&&yy<120?sea:dim):tan;
    s+=path('M'+x+' '+y+' C140 '+(110-y/2)+' 223 '+yy+' 418 '+yy,color,1.5)+dot(24,y,4,tan)+dot(418,yy,4,color);
   }
  }else if(type==='filament'){
   for(let i=0;i<2;i++){
    const x=125+212*i;
    s+=dot(x,82,66,'#d78c4b',tan,2);
    const d='M'+(x-41)+' 46q50 47 56 18t19 42q-12 -14 -46 18';
    s+=path(d,'#562c30',5);
    if(k===0) s+=line(x-66,82,x+66,82,cream,1.5)+line(x,16,x,148,cream,1.5);
    if((i===0&&k===2)||(i===1&&k===1))s+=box(x-12,63,27,21,'#d78c4b')+dot(x,74,19,'none',cream,1.6);
    if(i===1&&k===2)s+=path(d,'#fe4',2.2);
   }
   s+=txt(231,91,k===1?'+':'→',main,24);
  }else{
   for(let i=0;i<3;i++)s+=dot(74+i*156,82,32,k===i?hot:dim)+txt(74+i*156,88,'0'+(i+1),cream,16)+(i<2?line(112+i*156,82,184+i*156,82,main,2):'')
  }
  return '<svg aria-hidden="true" class="sketch" viewBox="0 0 460 164">'+s+'</svg>'
 }
 return {plate,frame}
})();

function formulaMarkup(node){
 if(typeof node==='string')return esc(node);
 const [tag,attrs,...children]=node;
 if(!/^(math|semantics|m(row|sub|sup|subsup|i|o|n|frac|style|under|over|underover|text|sqrt|root|space|table|tr|td|padded))$/.test(tag))return '';
 const spec=Object.entries(attrs).filter(([k])=>/^(mathvariant|displaystyle|display|scriptlevel|stretchy|separator|accent|width|lspace|rspace)$/.test(k));
 return '<'+tag+spec.map(([k,v])=>' '+k+'="'+esc(v)+'"').join('')+'>'+children.map(formulaMarkup).join('')+'</'+tag+'>';
}
function methodPanel(a){
 const l=a.lens;if(!l)return '';
 const m=l.math;
 return '<section class="methodBlock" id="visual"><div class="micro">01　/　方法图解</div><h3>'+esc(l.question)+'</h3><div class="steps" role="group" aria-label="方法步骤">'+l.steps.map(([label],i)=>'<button data-step="'+i+'" aria-pressed="'+(i===0)+'">'+(i+1)+'　'+esc(label)+'</button>').join('')+'</div><div id="sketchBody" aria-live="polite">'+stepView(l,0)+'</div>'+
 (m?'<div class="mathBox"><a class="micro" href="'+esc(m[3])+'" target="_blank" rel="noreferrer">'+esc(m[0])+' ↗</a><div class="equation" tabindex="0">'+formulaMarkup(m[4])+'</div><p>'+esc(m[2])+'</p></div>':'')+'</section>';
}
function stepView(l,k){
 return illustrations.frame(l.art,k)+'<div class="sketchCaption"><span>原理示意 · 非实验输出</span><button id="nextStep" data-step="'+((k+1)%3)+'">'+(k<2?'下一步 →':'重新看 ↺')+'</button></div><p>'+esc(l.steps[k][1])+'</p>'
}
function contrastFigure(a,choice=0){
 const p=a.lens?.plot;if(!p)return '';
 const [start,end]=choice?p.alt:p.pair,rows=a.guide.trial.slice(3,-2),across=p.axis==='column';
 const names=across?rows[0].slice(1):rows.slice(1).map(r=>r[0]);
 const columns=across?rows.slice(1).map(r=>r[0]):rows[0].slice(1);
 const delta=p.axis==='delta',raw=(index,k)=>delta&&index===0?'0':String(across?rows[k+1][index+1]:rows[index+1][k+1]);
 const number=s=>parseFloat(s.replace('−','-'));
 const button=(pair,k)=>'<button data-plot="'+k+'" aria-pressed="'+(choice===k)+'">'+esc(names[pair[0]])+' → '+esc(names[pair[1]])+'</button>';
 const tracks=columns.map((label,i)=>{
  const x=raw(start,i),y=raw(end,i),xx=number(x),yy=number(y);
  const vals=names.map((_,j)=>Math.abs(number(raw(j,i))));
  const max=delta?Math.max(1,...columns.flatMap((_,j)=>names.map((_,n)=>Math.abs(number(raw(n,j)))))):Math.max(1,...vals);
  const difference=+(yy-xx).toFixed(5),precision=Math.min(5,Math.max(...[x,y].map(z=>(z.match(/\.(\d+)/)?.[1]||'').length)));
  const value=(difference>0?'+':'')+difference.toFixed(precision);
  function bar(v,cls){
   const half=delta||Math.min(...names.map((_,j)=>number(raw(j,i))))<0;
   const w=Math.round(Math.abs(v)/max*(half?99:200)*100)/100,x=half?100-(v<0?w:0):0;
   return '<svg aria-hidden="true" viewBox="0 0 200 9" preserveAspectRatio="none"><rect x="0" y="1" width="200" height="7" rx="1.5" fill="var(--rule)" opacity=".56"/><rect class="'+cls+'" x="'+x+'" y="1" width="'+w+'" height="7" rx="1"/>'+(half?'<path d="M100 0v9" stroke="currentColor" stroke-width="1" />':'')+'</svg>'
  }
  return '<div class="plotRow"><span>'+esc(label)+'</span><div>'+bar(xx,'from')+bar(yy,'to')+'</div><div class="plotNums">'+esc(x)+' → '+esc(y)+'<strong>'+esc(value+' '+p.units[i])+'</strong></div></div>'
 }).join('');
 return '<div class="chartBox" id="plot"><div class="micro">读图　/　'+(delta?'相对参考行的变化':'同一行内比较')+'</div>'+
 (p.alt?'<div class="flip">'+button(p.pair,0)+button(p.alt,1)+'</div>':'')+
 '<div class="legend"><span>'+esc(names[start])+'</span><span>'+esc(names[end])+'</span></div>'+tracks+'<p>'+esc(p.caption)+'</p><small>数值来自下表，差值按后者减前者计算。'+(delta?'中线为零。':'各指标分别设定横轴上限，条形从零开始。')+'</small></div>'
}
