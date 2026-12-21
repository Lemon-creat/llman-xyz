// An illustrative landscape. All coordinates are synthetic.
(()=>{
const c=document.querySelector('#map'); if(!c)return;
const ctx=c.getContext('2d'), W=1440,H=840,cx=W/2,cy=H/2;
c.width=W;c.height=H;
let state=781;const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
const {sin,cos,exp,hypot}=Math;
const pix=ctx.createImageData(W,H),d=pix.data;
function height(x,y){
 const a=x+38*sin(y*.011+x*.003)+9*cos(x*.035+y*.019)+3*sin(x*.04+y*.077),
 b=y+27*cos(x*.009+y*.005)+8*sin(y*.026-x*.021)+3*cos(x*.1-y*.05);
 return 50+33*sin(a*.0048+b*.0027)+26*cos(b*.008-a*.002)+16*sin(b*.005+a*.009)+6*cos(b*.019-a*.012)+33*exp(-(((a-170)/175)**2+((b-130)/175)**2));
}
const field=new Float32Array(W*H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++)field[y*W+x]=height(x,y)
for(let p=0;p<W*H;p++){
 const h=field[p],s=(field[p+1]||h)-(field[p-1]||h),t=(field[p+W]||h)-(field[p-W]||h);
 let z=Math.min(1,Math.max(0,(h-4)/115)),shadow=Math.min(30,Math.max(-40,(s+t)*22))+(rand()-.5)*17;
 const gap=Math.abs(h/5.5-Math.round(h/5.5))*11/(hypot(s,t)+.025);
 if(gap<1.45)shadow-=(1.45-gap)*(Math.round(h/5.5)%5===0?43:23);
 d[p*4]=238-z*132+shadow;d[p*4+1]=233-z*74+shadow;d[p*4+2]=204-z*67+shadow;d[p*4+3]=255
}
ctx.putImageData(pix,0,0);
function line(path,color,w,dash=[]){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.setLineDash(dash);ctx.stroke(new Path2D(path))}
ctx.lineCap='round';ctx.lineJoin='round';
let river='M 850 -60 C 810 160 1150 104 1080 280 S 1190 364 1260 518 S 1110 696 1200 900';
line(river,'#6c9e99',65);line(river,'#9fcace',61);line(river,'#b3d5d3',51);line(river,'#8cbab8',1.7,[12,10]);
for(const [x,y,ang] of [[275,562,-.4],[475,217,.25],[970,669,.55],[1330,235,-.4],[860,102,-.12]]){
 ctx.save();ctx.translate(x,y);ctx.rotate(ang);
 for(let i=-6;i<7;i++)for(let j=-4;j<5;j++){
  if(rand()>.67||i*i+j*j>rand()*61)continue;
  ctx.fillStyle=rand()>.4?'#48655368':'#6e705b60';ctx.fillRect(i*29,j*30,7+rand()*16,7+rand()*13)
 }
 for(let i=-2;i<=2;i++)line('M-190 '+(i*60-5)+'h370','#fffbe1bc',3);
 for(let i=-3;i<=3;i++)line('M'+(i*58-5)+' -120v229','#fffbe1b5',3);ctx.restore()
}
for(const road of ['M-10 280Q200 352 315 266T623 205L735 130Q810 85 935 98T1210 -5','M144 865Q185 740 340 740T618 688L906 628Q1310 571 1465 755','M215 -45C213 118 90 204 185 393S347 661 336 877','M845 850 Q778 622 955 454 T1355 125L1460 120','M0 75Q143 69 191 145L345 426L618 688L745 841','M415 880L504 649Q555 525 437 378L315 266L406 -49','M1325 871Q1321 486 1443 420']){
 line(road,'#957f616b',10);line(road,'#fff7d9',7)
}
for(let i=0;i<W;i+=120)line('M'+i+' 0V840','#284d4328',1.4,[5,5]);
for(let i=0;i<H;i+=120)line('M0 '+i+'H1440','#284d4328',1.4,[5,5]);
const a='M400 -35 C397 220 556 251 720 420 S961 684 989 916',b='M-30 698 C319 689 528 535 720 420 S1115 227 1470 170';
function highway(p,fill,w){line(p,'#394634aa',w+10);line(p,'#fff8e5',w+6);line(p,fill,w);line(p,'#fffbeed9',2.2,[18,13])}
highway(a,'#28625b',31);
const under=ctx.getImageData(0,0,W,H);
function paint(flat){
 ctx.putImageData(under,0,0);
 if(!flat){ctx.save();ctx.shadowColor='#283c39b8';ctx.shadowBlur=21;ctx.shadowOffsetY=15;line('M612 483L828 357','#254638',53);ctx.restore()}
 highway(b,'#e85928',36)
 if(!flat){for(let i of [-1,1]){ctx.save();ctx.translate(720+i*102,420-i*60);ctx.rotate(-.527);line('M0 -29V29','#fdf8e7',8);line('M0 -29V29','#303f36',3);ctx.restore()}}
 else{ctx.fillStyle='#193f35';ctx.beginPath();ctx.arc(cx,cy,27,0,7);ctx.fill();ctx.fillStyle='#fffbeb';ctx.beginPath();ctx.arc(cx,cy,15,0,7);ctx.fill()}
 ctx.setLineDash([9,8]);ctx.strokeStyle='#183e37';ctx.lineWidth=2.8;ctx.beginPath();ctx.arc(cx,cy,158,0,Math.PI*2);ctx.stroke();
 for(let i=0;i<4;i++){ctx.save();ctx.translate(cx,cy);ctx.rotate(i*Math.PI/2);line('M0 -144V-174','#183e37',3);ctx.restore()}
}
paint(false);
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{
 const flat=btn.dataset.mode==='flat';paint(flat);
 document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',x===btn));
 document.querySelector('#desc').textContent=flat?'平面交叉 · 交点可转向':'分层跨越 · 交点不连通';
 c.setAttribute('aria-label',document.querySelector('#desc').textContent+'，示意图')
})
})();
