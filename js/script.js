(()=>{
const $=s=>document.querySelector(s),root=document.documentElement,RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* EDIT: your profile links. They are filled into the hero and the Contact section (every link with data-link="github" / "linkedin") */
const LINKS={github:'https://github.com/lev-ackerman-com',linkedin:'https://www.linkedin.com/in/lev-ackerman-com/'};
document.querySelectorAll('[data-link]').forEach(a=>{const u=LINKS[a.dataset.link];if(u)a.href=u});
/* theme toggle */
const isDark=()=>root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
try{root.dataset.theme=localStorage.getItem('theme')==='dark'?'dark':'light'}catch(e){root.dataset.theme='light'}
{const tc=document.querySelector('meta[name="theme-color"]'),sy=()=>{tc&&tc.setAttribute('content',root.dataset.theme==='dark'?'#090a1c':'#ece4d3')};sy();new MutationObserver(sy).observe(root,{attributes:true,attributeFilter:['data-theme']})}
$('#theme').onclick=ev=>{const go=()=>{root.dataset.theme=isDark()?'light':'dark';try{localStorage.setItem('theme',root.dataset.theme)}catch(e){}starColor();wakeSky()};
  if(!document.startViewTransition||RM){go();return}
  /* the new theme grows out of the button like a circle */
  const r=ev.currentTarget.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  document.startViewTransition(go).ready.then(()=>root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${R}px at ${x}px ${y}px)`]},{duration:750,easing:'cubic-bezier(.65,0,.35,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{})};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>setTimeout(()=>{starColor();wakeSky()},0));
/* big name (hero + footer): one glyph per letter, built like the template: glyph > ink (outline + cut line + echo) */
document.querySelectorAll('.mark').forEach(m=>{const n=[...m.dataset.name],N=n.length,c=(N-1)/2,dmax=Math.max(1,Math.floor(N/2)-(N%2?0:1));
  m.style.setProperty('--len',N);
  n.forEach((ch,i)=>{const g=document.createElement('span'),k=document.createElement('span'),d=Math.min(i,N-1-i);
    g.className='m-mark__glyph';g.setAttribute('aria-hidden','true');
    g.style.setProperty('--hero-i',i);
    g.style.setProperty('--ax',((i<N/2?-1:1)*(56+26*d/dmax)).toFixed(3));   /* hero: how far each letter flies sideways (vw) */
    g.style.setProperty('--fx',((i-c)*(84/Math.max(1,N-1))).toFixed(3));      /* footer: where each letter slides in from (vw) */
    g.style.setProperty('--s0',(1.2+(c?Math.abs(i-c)/c:0)).toFixed(3));       /* footer: starting streak length */
    k.className='m-mark__ink';k.dataset.glyph=ch;k.textContent=ch;g.appendChild(k);m.appendChild(g)})});
/* fit the name to its box: all reads first, then all writes (one layout, not one per letter); the intro starts only after the font is in, so it never jumps */
let fitW=-1;
const fit=(force)=>{const ms=[...document.querySelectorAll('.mark')],w0=innerWidth;if(!force&&w0===fitW)return;fitW=w0;
  const box=ms.map(m=>{const p=m.parentElement,cs=getComputedStyle(p);return p.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)});
  ms.forEach(m=>{m.style.fontSize='400px'});
  const sw=ms.map(m=>[...m.children].reduce((a,g)=>a+g.offsetWidth,0));
  ms.forEach((m,i)=>{m.style.fontSize=(400*box[i]*.97/sw[i])+'px'})};
let fq=0;const refit=(force)=>{cancelAnimationFrame(fq);fq=requestAnimationFrame(()=>fit(force))};
fit(true);
{let went=false;const go=()=>{if(went)return;if(document.documentElement.hasAttribute('data-intro')&&!document.documentElement.hasAttribute('data-opened')){addEventListener('portfolio:open',go,{once:true});return}went=true;fit(true);requestAnimationFrame(()=>requestAnimationFrame(()=>{const h=document.getElementById('hero');h&&h.classList.add('name-go')}))};
 document.fonts.ready.then(go);setTimeout(go,1500)}
document.fonts.addEventListener('loadingdone',()=>refit(true));addEventListener('resize',()=>refit(false));
/* pause the echo sway while the hero is off screen */
const heroEl=$('#hero');if(heroEl&&'IntersectionObserver' in window)new IntersectionObserver(([e])=>heroEl.toggleAttribute('data-paused',!e.isIntersecting)).observe(heroEl);
/* starfield + cursor glow (dark mode only) */
const cv=$('#sky'),cx=cv.getContext('2d'),glow=$('#glow');
const CO=matchMedia('(pointer:coarse)').matches;let W,H,S=[],col='255,255,255',M={x:-999,y:-999,nx:0,ny:0};
function starColor(){col=getComputedStyle(root).getPropertyValue('--star').trim()}
function size(){const d=devicePixelRatio||1;W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0);starColor();
  S=Array.from({length:Math.min(CO?60:150,(W*H/9000)|0)},()=>({x:Math.random()*W,y:Math.random()*H,z:Math.random()*.8+.2,v:Math.random()*.12+.03}))}
function draw(){
  cx.clearRect(0,0,W,H);if(!isDark())return;const near=[];
  for(const s of S){
    if(!RM){s.y+=s.v*s.z*sdt;if(s.y>H+5)s.y=-5}
    const x=s.x-M.nx*s.z*24,y=s.y-M.ny*s.z*24;
    cx.fillStyle=`rgba(${col},${.25+s.z*.6})`;cx.beginPath();cx.arc(x,y,s.z*1.5,0,6.283);cx.fill();
    if(Math.hypot(x-M.x,y-M.y)<150)near.push([x,y]);
  }
  for(let i=0;i<near.length;i++)for(let j=i+1;j<near.length;j++){
    const d=Math.hypot(near[i][0]-near[j][0],near[i][1]-near[j][1]);
    if(d<110){cx.strokeStyle=`rgba(${col},${.35*(1-d/110)})`;cx.beginPath();cx.moveTo(...near[i]);cx.lineTo(...near[j]);cx.stroke()}
  }
}
let raf=0,lt=0,sdt=1;function loop(t=performance.now()){sdt=lt?Math.min(3,(t-lt)/16.667):1;lt=t;draw();raf=isDark()?requestAnimationFrame(loop):0}
const wakeSky=()=>{if(!RM&&!raf&&!document.hidden&&isDark()){lt=0;loop()}};
size();let sw0=innerWidth;addEventListener('resize',()=>{if(innerWidth===sw0)return;sw0=innerWidth;size()});
if(RM)draw();else{loop();document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(raf);raf=0;lt=0;if(!document.hidden)loop()})}
addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;M.x=e.clientX;M.y=e.clientY;M.nx=e.clientX/W-.5;M.ny=e.clientY/H-.5;glow.style.opacity=1;glow.style.transform=`translate(${e.clientX}px,${e.clientY}px)`});
document.addEventListener('pointerleave',()=>{M.x=M.y=-999;glow.style.opacity=0});
/* about: interactive keyboard (type on your keyboard or tap the keys) */
const kbEl=$('#kb'),wrap=$('#kbwrap'),out=$('#kbout'),mb=$('#kbmute');
if(kbEl){
const K=(l,c,w=1,x='',k=l.toLowerCase())=>({l,c,w,x,k});
const letters=s=>[...s].map(l=>K(l,'Key'+l)),digits=[...'1234567890'].map(d=>K(d,'Digit'+d,1,'',d));
const rows=[
 [K('`','Backquote'),...digits,K('-','Minus'),K('=','Equal'),K('⌫','Backspace',2,'hot','Backspace')],
 [K('Tab','Tab',1.5,'mod',''),...letters('QWERTYUIOP'),K('[','BracketLeft'),K(']','BracketRight'),K('\\','Backslash',1.5,'mod','\\')],
 [K('Caps','CapsLock',1.75,'mod',''),...letters('ASDFGHJKL'),K(';','Semicolon'),K("'",'Quote'),K('Enter','Enter',2.25,'acc','Enter')],
 [K('Shift','ShiftLeft',2.25,'mod',''),...letters('ZXCVBNM'),K(',','Comma'),K('.','Period'),K('/','Slash'),K('Shift','ShiftRight',2.75,'mod','')],
 [K('Ctrl','ControlLeft',1.25,'mod',''),K('❖','MetaLeft',1.25,'mod',''),K('Alt','AltLeft',1.25,'mod',''),K('','Space',6.25,'',' '),K('Alt','AltRight',1.25,'mod',''),K('❖','MetaRight',1.25,'mod',''),K('☰','ContextMenu',1.25,'mod',''),K('Ctrl','ControlRight',1.25,'mod','')]
];
const keys={};
rows.forEach(r=>{const row=document.createElement('div');row.className='kr';
  r.forEach(o=>{const k=document.createElement('div');k.className='k '+o.x;k.dataset.c=o.c;k.dataset.k=o.k;k.style.setProperty('--w',o.w);k.style.gridColumn='span '+Math.round(o.w*4);
    const cap=document.createElement('div');cap.className='cap';cap.textContent=o.l;k.appendChild(cap);row.appendChild(k);keys[o.c]=k});
  kbEl.appendChild(row)});
const press=(c,on)=>{const k=keys[c];if(k)k.classList.toggle('dn',on)};
let txt='';
const type=k=>{if(k==='Backspace')txt=txt.slice(0,-1);else if(k==='Enter'){if(txt.trim()){if(dispatchEvent(new CustomEvent('kbsubmit',{detail:txt.trim(),cancelable:true})))txt=''}else txt=''}else if(k.length===1&&txt.length<80)txt+=k;else return;setOut()};
const setOut=()=>{out.value=txt;out.scrollLeft=out.scrollWidth};
/* the message box is a real input now: the phone's own keyboard opens when you tap it, and it stays in sync with the 3D keys */
if(matchMedia('(pointer:coarse)').matches)out.placeholder='Tap here, or the keys below\u2026';
out.addEventListener('input',()=>{txt=out.value.slice(0,80)});
out.addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();if(!txt.trim()){dispatchEvent(new CustomEvent('kbempty'));return}type('Enter')});
addEventListener('kbrestore',e=>{if(!txt){txt=String(e.detail||'');setOut()}});
const sb=$('#kbsend');if(sb)sb.addEventListener('click',()=>{if(!txt.trim()){dispatchEvent(new CustomEvent('kbempty'));return}type('Enter');wrap.focus({preventScroll:true})});
/* sound: tiny synthesized click, no audio files */
let ac,mute=false;
mb.onclick=()=>{mute=!mute;mb.setAttribute('aria-pressed',mute)};
const click=(v=1)=>{if(mute)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const t=ac.currentTime,n=ac.sampleRate*.04|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;s.playbackRate.value=.9+Math.random()*.25;f.type='bandpass';f.frequency.value=1800+Math.random()*600;g.gain.value=.5*v;
  s.connect(f);f.connect(g);g.connect(ac.destination);s.start(t);
  const o=ac.createOscillator(),og=ac.createGain();o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(70,t+.06);og.gain.setValueAtTime(.25*v,t);og.gain.exponentialRampToValueAtTime(.001,t+.07);
  o.connect(og);og.connect(ac.destination);o.start(t);o.stop(t+.08)}catch(e){}};
/* floating logo keycaps: they drift like in space, can be dragged / thrown, bounce off the screen edges and each other, then float back */
const sk={};document.querySelectorAll('.deal li').forEach(li=>{sk[li.querySelector('span').textContent.trim()]=li});
const stage=$('.kb-stage'),fly=document.createElement('div');fly.className='fly';document.body.appendChild(fly);
const rnd=(a,b)=>a+Math.random()*(b-a),sm=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
/* phones / tablets: just 5 keycaps (lighter, calmer). Kotlin has no logo in the skills grid, so its keycap logo is made here. */
const MOB=matchMedia('(max-width:899px), (pointer:coarse)').matches;
sk.Kotlin=(()=>{const l=document.createElement('li');l.style.setProperty('--c','#7F52FF');l.innerHTML='<svg viewBox="0 0 24 24" role="img" aria-label="Kotlin"><path d="M24 24H0V0h24L12 12Z"/></svg>';return l})();
const PY=[0,52,14,64,6,46],F=[];let vw=innerWidth,vh=innerHeight,amp=1,tk=0,last=0,running=false,near=false,lastHit=0;
(MOB?[['#fl-l',['HTML','CSS','JavaScript']],['#fl-r',['Kotlin','Node.js']]]:[['#fl-l',['JavaScript','TypeScript','React','HTML','CSS','Tailwind']],['#fl-r',['Node.js','Git','GitHub','Python','MySQL']]]).forEach(([sel,names])=>{
  const box=$(sel);if(!box)return;
  names.forEach((n,i)=>{const li=sk[n];if(!li)return;
    const slot=document.createElement('div');slot.className='fs';slot.style.setProperty('--y',PY[i]+'px');box.appendChild(slot);
    const el=document.createElement('div');el.className='fk';el.dataset.n=n;el.style.setProperty('--c',li.style.getPropertyValue('--c'));
    const rot=document.createElement('div');rot.className='fkr';
    const b=document.createElement('button');b.type='button';b.className='fkc';b.setAttribute('aria-label',n+' (drag me)');
    const sv=li.querySelector('svg').cloneNode(true);sv.removeAttribute('role');sv.removeAttribute('aria-label');sv.setAttribute('aria-hidden','true');
    b.appendChild(sv);rot.appendChild(b);el.appendChild(rot);fly.appendChild(el);
    F.push({n,el,rot,b,slot,r:28,x:0,y:0,vx:0,vy:0,a:rnd(-25,25),w:0,bw:RM?0:(Math.random()<.5?-1:1)*rnd(4,12),sc:0,tx:0,ty:0,hx:0,hy:0,free:0,drag:false,moved:false,init:false,
      ax:rnd(.9,1.5),ay:rnd(.9,1.5),f1:rnd(.3,.6),f2:rnd(.5,.9),f3:rnd(.3,.6),f4:rnd(.5,.9),p1:rnd(0,6.3),p2:rnd(0,6.3),p3:rnd(0,6.3),p4:rnd(0,6.3),hist:[],gx:0,gy:0,sx:0,sy:0})})});
const meas=()=>{vw=document.documentElement.clientWidth;vh=innerHeight;amp=vw>=1180?1:.5;
  F.forEach(k=>{const r=k.slot.getBoundingClientRect();if(!r.width)return;k.r=r.width/2;const nx=r.left+r.width/2+scrollX,ny=r.top+r.height/2+scrollY;
    if(k.init&&!k.drag&&!(k.free>0)&&(Math.abs(nx-k.hx)>.5||Math.abs(ny-k.hy)>.5)){k.x+=nx-k.hx;k.y+=ny-k.hy}   /* the page moved under it: move with it, no fall */
    k.hx=nx;k.hy=ny})};
const hit=(k,s)=>{const t=performance.now();if(s>380&&t-lastHit>70){lastHit=t;click(Math.min(.55,s/2600))}};
/* phones/tablets: the keycaps hold still while the page is scrolling (only their position follows the page), and drift again once the scroll stops.
   Their float clock (vt) is frozen during the scroll, so they resume exactly where they were, without a jump. */
let vt=0;
function frame(now){
    const dt=Math.min(.033,(now-last)/1000),sx=scrollX,sy=scrollY,calm=false;last=now;                               /* the keys keep floating while the page scrolls */
  if(calm&&!F.some(k=>k.drag||k.free>0)){requestAnimationFrame(frame);return}  /* scrolling: touch nothing, the browser scrolls the keys with the page */
  if(!calm)vt+=dt;const t=MOB?vt:now/1000;
  if(!calm&&now-tk>330){tk=now;meas()}
  let busy=near;
  for(const k of F){
    let ox=0,oy=0;
    if(!RM){const A=k.r*2*amp;ox=A*k.ax*(.75*Math.sin(k.f1*t+k.p1)+.35*Math.sin(k.f2*t+k.p2));oy=A*k.ay*(.75*Math.sin(k.f3*t+k.p3)+.35*Math.sin(k.f4*t+k.p4))}
    k.tx=Math.min(sx+vw-k.r-6,Math.max(sx+k.r+6,k.hx+ox));k.ty=k.hy+oy;
    const vy=k.hy-sy,tsc=sm((vh-vy)/(vh*.22))*sm((vy-40)/(vh*.14));
    if(!k.init){k.x=k.tx;k.y=k.ty;k.vx=k.vy=0;k.init=true}
    if(!k.drag&&k.free>0)k.free-=dt;
    const act=k.drag||k.free>0;let snapped=false;
    if(k.drag){k.vx=k.vy=0}
    else if(calm&&!act){k.vx=k.vy=0;snapped=true}                 /* scrolling: hold still */
    else if(!act&&tsc===0&&k.sc<.05){k.x=k.tx;k.y=k.ty;k.vx=k.vy=0;snapped=true}
    else{const pull=k.free>0?Math.max(0,1-k.free/1.2):1,kk=7*pull,c=.35+2.55*pull;
      k.vx+=(kk*(k.tx-k.x)-c*k.vx)*dt;k.vy+=(kk*(k.ty-k.y)-c*k.vy)*dt;
      const sp=Math.hypot(k.vx,k.vy);if(sp>3200){k.vx*=3200/sp;k.vy*=3200/sp}
      k.x+=k.vx*dt;k.y+=k.vy*dt}
    if(!snapped&&(act||tsc>=.99)){
      const bl=sx+k.r,br=sx+vw-k.r,bt=sy+60+k.r,bb=sy+vh-k.r;
      if(k.x<bl){k.x=bl;if(k.vx<0){hit(k,-k.vx);k.vx*=-.8;k.w+=k.vy*.06}}else if(k.x>br){k.x=br;if(k.vx>0){hit(k,k.vx);k.vx*=-.8;k.w-=k.vy*.06}}
      if(k.y<bt){k.y=bt;if(k.vy<0){hit(k,-k.vy);k.vy*=-.8;k.w-=k.vx*.06}}else if(k.y>bb){k.y=bb;if(k.vy>0){hit(k,k.vy);k.vy*=-.8;k.w+=k.vx*.06}}}
    if(!(calm&&!act)){k.w+=((k.drag?k.bw+k.vx*0:k.bw)-k.w)*Math.min(1,dt*.7);k.a+=k.w*dt}
    k.sc+=((act?1:tsc)-k.sc)*Math.min(1,dt*9);
    if(act||k.sc>.01)busy=true}
  /* key vs key (only when one of them is flying or held) */
  for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const a=F[i],b=F[j];
    if(a.sc<.3||b.sc<.3||(calm&&!(a.free>0||a.drag||b.free>0||b.drag)))continue;
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),m=(a.r+b.r)*.92;if(d>=m*(a.free>0||a.drag||b.free>0||b.drag?1:1.25)||!d)continue;
    if(!(a.free>0||a.drag||b.free>0||b.drag)){const f=(m*1.25-d)*14*dt,nx=dx/d,ny=dy/d;a.vx-=nx*f;a.vy-=ny*f;b.vx+=nx*f;b.vy+=ny*f;continue}
    const nx=dx/d,ny=dy/d,ov=m-d,am=a.drag?0:1,bm=b.drag?0:1,tm=am+bm;if(!tm)continue;
    a.x-=nx*ov*am/tm;a.y-=ny*ov*am/tm;b.x+=nx*ov*bm/tm;b.y+=ny*ov*bm/tm;
    const vn=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
    if(vn<0){const jj=-(1.75)*vn/tm;a.vx-=jj*nx*am;a.vy-=jj*ny*am;b.vx+=jj*nx*bm;b.vy+=jj*ny*bm;
      const vt=(b.vx-a.vx)*-ny+(b.vy-a.vy)*nx;a.w+=vt*.1;b.w+=vt*.1;hit(a,-vn)}}
  for(const k of F){
    const act=k.drag||k.free>0,hid=k.sc<.01&&!act;
    k.el.classList.toggle('mv',(k.drag&&k.moved)||k.free>0);
    if(hid){k.el.style.visibility='hidden';continue}
    k.el.style.visibility='visible';
    k.el.style.transform=`translate3d(${(k.x-k.r).toFixed(1)}px,${(k.y-k.r).toFixed(1)}px,0)`;
    k.rot.style.transform=`rotate(${k.a.toFixed(1)}deg) scale(${k.sc.toFixed(3)})`}
  if(busy)requestAnimationFrame(frame);else running=false}
function wake(){F.forEach(k=>{if(k.sc<.05&&!k.drag&&k.free<=0)k.init=false});if(!running){running=true;last=performance.now();requestAnimationFrame(frame)}}
meas();addEventListener('resize',()=>{meas();wake()});
/* work-book.js moves the layout (the book section shrinks when it is closed): re-measure the keycap slots RIGHT NOW, before the next frame, so the keys never draw one frame against stale positions (that was the blink) */
addEventListener('portfolio:relayout',()=>{meas();wake()});if(window.ResizeObserver)new ResizeObserver(()=>meas()).observe(document.body);document.fonts.ready.then(()=>{meas();wake()});
new IntersectionObserver(es=>{near=es[0].isIntersecting;if(near)wake()},{rootMargin:'200px'}).observe(stage);
F.forEach(k=>{
  k.b.addEventListener('pointerdown',e=>{if(e.button>0)return;k.b.setPointerCapture(e.pointerId);
    k.drag=true;k.moved=false;k.free=0;k.vx=k.vy=0;k.sx=e.clientX;k.sy=e.clientY;k.gx=k.x-(e.clientX+scrollX);k.gy=k.y-(e.clientY+scrollY);k.hist=[[performance.now(),e.clientX,e.clientY]];wake()});
  k.b.addEventListener('pointermove',e=>{if(!k.drag)return;
    if(!k.moved&&Math.hypot(e.clientX-k.sx,e.clientY-k.sy)<6)return;k.moved=true;
    k.x=e.clientX+scrollX+k.gx;k.y=e.clientY+scrollY+k.gy;
    const t=performance.now();k.hist.push([t,e.clientX,e.clientY]);while(k.hist.length>2&&t-k.hist[0][0]>100)k.hist.shift()});
  const up=()=>{if(!k.drag)return;k.drag=false;if(!k.moved)return;
    const h=k.hist,t=performance.now();let vx=0,vy=0;
    if(h.length>1&&t-h[h.length-1][0]<80){const a=h[0],b=h[h.length-1],d=Math.max(.016,(b[0]-a[0])/1000);vx=(b[1]-a[1])/d;vy=(b[2]-a[2])/d}
    let sp=Math.hypot(vx,vy);if(sp>3200){vx*=3200/sp;vy*=3200/sp;sp=3200}
    k.vx=vx;k.vy=vy;k.w=vx*.06;k.free=sp<120?.35:1.8+Math.min(2.4,sp/650);wake()};
  k.b.addEventListener('pointerup',up);k.b.addEventListener('pointercancel',up);
  k.b.addEventListener('click',()=>{if(k.moved){k.moved=false;return}
    click();txt=k.n;setOut();k.b.classList.add('dn');setTimeout(()=>k.b.classList.remove('dn'),150);
    k.vx+=rnd(-160,160);k.vy-=rnd(180,320);k.w+=rnd(-140,140);wake()})});
/* physical keyboard: lights up while the keyboard is on screen; only grabs keys once it is clicked */
let seen=false;new IntersectionObserver(es=>{seen=es[0].isIntersecting},{threshold:.25}).observe(wrap);
addEventListener('keydown',e=>{if(e.target.closest&&(e.target.closest('.fk')||e.target.closest('input,textarea,select,[contenteditable]')))return;const foc=document.activeElement===wrap;if(!seen&&!foc)return;
  if(e.key==='Escape'&&foc){wrap.blur();return}
  press(e.code,true);if(!e.repeat)click();
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(foc&&e.key!=='Tab'&&!/^F\d/.test(e.key))e.preventDefault();
  type(e.key)});
addEventListener('keyup',e=>press(e.code,false));
addEventListener('blur',()=>Object.values(keys).forEach(k=>k.classList.remove('dn')));
/* mouse / touch */
let held=null;const rel=()=>{if(held){press(held,false);held=null}};
kbEl.addEventListener('pointerdown',e=>{const k=e.target.closest('.k');if(!k)return;wrap.focus({preventScroll:true});held=k.dataset.c;press(held,true);click();type(k.dataset.k)});
addEventListener('pointerup',rel);addEventListener('pointercancel',rel);
/* board leans toward the cursor */
if(!RM){let tx=0,cur=0,run=false;
  const step=()=>{cur+=(tx-cur)*.1;kbEl.style.setProperty('--ry',(cur*14).toFixed(2)+'deg');kbEl.style.setProperty('--rz',(-4-cur*5).toFixed(2)+'deg');if(Math.abs(tx-cur)>.002)requestAnimationFrame(step);else run=false};
  const go=()=>{if(!run){run=true;requestAnimationFrame(step)}};
  wrap.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=wrap.getBoundingClientRect();tx=(e.clientX-r.left)/r.width-.5;go()});
  wrap.addEventListener('pointerleave',()=>{tx=0;go()})}
}
/* contact form: sends to data-endpoint (Formspree etc.) if set, otherwise opens the visitor's email app with the message ready */
const cf=$('#cform');
if(cf){
  const mail=($('#contact a.big').getAttribute('href')||'').replace(/^mailto:/,'');
  const bigA=$('#contact a.big');
  /* make the email fill the left column on one line */
  const fitBig=()=>{const w=bigA.parentElement.clientWidth;if(!w)return;bigA.style.fontSize='100px';bigA.style.fontSize=Math.min(104,100*w*.995/bigA.scrollWidth)+'px'};
  fitBig();document.fonts.ready.then(fitBig);document.fonts.addEventListener('loadingdone',fitBig);let bw=innerWidth;addEventListener('resize',()=>{if(innerWidth===bw)return;bw=innerWidth;fitBig()});
  document.querySelectorAll('#contact [data-mail]').forEach(el=>{if(el.tagName==='A')el.href='mailto:'+mail;else el.textContent=mail});
  const f={name:cf.elements.name,email:cf.elements.email,msg:cf.elements.message},btn=cf.querySelector('.send'),st=cf.querySelector('.fstatus'),dt=$('#donetxt');
  const rules={name:v=>v.trim().length<2&&'Please tell me your name.',email:v=>!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())&&'That email doesn\u2019t look right.',msg:v=>v.trim().length<5&&'Write a short message first.'};
  const err=(k,m)=>{const box=f[k].parentElement;box.classList.toggle('bad',!!m);box.querySelector('.err').textContent=m||'';f[k].setAttribute('aria-invalid',!!m)};
  Object.keys(f).forEach(k=>f[k].addEventListener('input',()=>{if(f[k].parentElement.classList.contains('bad'))err(k,rules[k](f[k].value))}));
  const done=txt=>{dt.textContent=txt;cf.classList.add('sent');btn.removeAttribute('aria-busy');st.textContent=''};
  cf.addEventListener('submit',async e=>{e.preventDefault();
    let first=null;Object.keys(f).forEach(k=>{const m=rules[k](f[k].value);err(k,m);if(m&&!first)first=f[k]});
    if(first){first.focus();return}
    if(cf.elements._gotcha.value){done('Thanks!');return}
    btn.setAttribute('aria-busy','true');st.className='fstatus';st.textContent='';
    const data={name:f.name.value.trim(),email:f.email.value.trim(),message:f.msg.value.trim()},ep=cf.dataset.endpoint;
    if(ep){
      try{const r=await fetch(ep,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(data)});
        if(!r.ok)throw 0;done('Your message is on its way. I\u2019ll reply to '+data.email+' soon.')}
      catch(_){btn.removeAttribute('aria-busy');st.className='fstatus bad';st.textContent='Couldn\u2019t send that. Try the Email button instead.'}
    }else{
      setTimeout(()=>{location.href='mailto:'+mail+'?subject='+encodeURIComponent('Message from '+data.name)+'&body='+encodeURIComponent(data.message+'\n\n\u2014 '+data.name+' ('+data.email+')');
        done('Your email app should open with your message ready. Just press send.')},700)}
  });
  $('#again').onclick=()=>{cf.reset();Object.keys(f).forEach(k=>err(k,''));cf.classList.remove('sent');f.name.focus({preventScroll:true})};
}
/* ===== MOTION KIT – ported from the SERRAFORM template (OpenLandingPage), anime.js 4.5.0 (MIT).
   Folding letters (heading), line masks (lines), unfold, pop, rule, frame, scramble, pleat ruler, pleated edge, velocity ticker,
   and ONE pleat curtain that plays a single time when you reach Contact. Colours / fonts stay Levy's. ===== */
const ru=$('.srf-ruler');
if(ru)ru.innerHTML=Array.from({length:16},(_,i)=>`<span class="srf-ruler-tick" data-m-item><i>${String(i+1).padStart(2,'0')}</i></span>`).join('');
document.querySelectorAll('.deal li').forEach(li=>li.setAttribute('data-m-item',''));
const A=window.anime;
if(A&&!RM){
const {animate,createTimeline,stagger,splitText,utils,svg}=A;
root.classList.add('m-ready');
const clear=(els,...p)=>els.forEach(e=>p.forEach(x=>e.style.removeProperty(x)));
const seen=el=>{el.dataset.mIn=''};
const GLYPHS='/\\|<>^v-_=+';
const FX={
  /* letters slide in from the left */
  slide(el,d){const sp=splitText(el,{chars:true});utils.set(sp.chars,{opacity:0,x:'-0.5em'});seen(el);animate(sp.chars,{opacity:1,x:0,duration:800,ease:'outExpo',delay:stagger(35,{start:d}),onComplete:()=>sp.revert()})},
  /* letters fold up out of the baseline, one by one */
  heading(el,d){const sp=splitText(el,{words:true,chars:true});
    sp.words.forEach(w=>{w.style.perspective='700px'});
    sp.chars.forEach(c=>{c.style.transformOrigin='50% 100%';c.style.backfaceVisibility='hidden'});
    utils.set(sp.chars,{opacity:0,rotateX:-94,y:'0.18em'});seen(el);
    animate(sp.chars,{opacity:{to:1,duration:260,ease:'out(2)'},rotateX:0,y:0,duration:1050,ease:'outExpo',delay:stagger(24,{start:d}),onComplete:()=>sp.revert()})},
  /* paragraph lines rise out of a mask */
  lines(el,d){const sp=splitText(el,{lines:{wrap:'clip'}});let ran=false;
    sp.addEffect(s=>{if(ran)return;ran=true;const L=s.lines;if(!L.length){seen(el);return}
      L.forEach(l=>{l.style.transformOrigin='0% 100%'});utils.set(L,{y:'108%',rotate:2.5});seen(el);
      animate(L,{y:'0%',rotate:0,duration:900,ease:'outExpo',delay:stagger(70,{start:d}),onComplete:()=>sp.revert()})})},
  /* text decodes from symbols */
  scramble(el,d){const t=el.textContent,n=t.length;if(!n){seen(el);return}
    const o={p:0},paint=()=>{const k=Math.floor(o.p*n);let r=t.slice(0,k);for(let i=k;i<n;i++)r+=(t[i]===' '||i>k+5)?' ':GLYPHS[Math.floor(Math.random()*GLYPHS.length)];el.textContent=r};
    el.style.whiteSpace='pre';paint();seen(el);
    animate(o,{p:1,duration:Math.min(1100,260+n*22),delay:d,ease:'inOut(2)',onUpdate:paint,onComplete:()=>{el.textContent=t;el.style.removeProperty('white-space')}})},
  /* a hairline draws across */
  rule(el,d){el.style.transformOrigin='0% 50%';utils.set(el,{scaleX:0});seen(el);
    animate(el,{scaleX:1,duration:1100,delay:d,ease:'inOutQuart',onComplete:()=>clear([el],'transform')})},
  /* items fold down like pleats (alternating hinges); ticks spring up; logos also draw themselves */
  unfold(el,d){const it=[...el.querySelectorAll('[data-m-item]')],a=it.length?it:[el];
    if(el.dataset.mFx==='tick'){utils.set(a,{scaleY:0,opacity:0});seen(el);
      animate(a,{scaleY:[{to:1.5,duration:260,ease:'out(3)'},{to:1,duration:420,ease:'outElastic(1, 0.6)'}],opacity:{to:1,duration:120},delay:stagger(38,{start:d}),onComplete:()=>clear(a,'transform','opacity')});return}
    a.forEach((n,i)=>{utils.set(n,{opacity:0,perspective:900,rotateX:i%2?78:-78,y:26});n.style.transformOrigin=i%2?'50% 100%':'50% 0%'});seen(el);
    if(el.hasAttribute('data-m-ink')){a.forEach(n=>n.style.setProperty('--d',0));
      animate(a,{'--d':[0,1],duration:1300,ease:'inOutQuart',delay:stagger(95,{start:d+250})})}
    animate(a,{opacity:{to:1,duration:320,ease:'out(2)'},rotateX:0,y:0,duration:1100,ease:'outElastic(1, 0.78)',delay:stagger(95,{start:d}),onComplete:()=>clear(a,'transform','opacity','transform-origin')})},
  /* hinge pop */
  pop(el,d){const a=[...el.children];utils.set(a,{scale:0});seen(el);
    animate(a,{scale:[{to:1.25,duration:220,ease:'out(3)'},{to:1,duration:380,ease:'outElastic(1, 0.6)'}],delay:stagger(60,{start:d+120}),onComplete:()=>clear(a,'transform')})},
  /* the resume sheet prints out top to bottom, its lines write in one by one, then the PDF tag pops */
  paper(el,d){const pp=el.querySelector('.pp'),ln=pp?[...pp.children]:[],tag=el.querySelector('.pp-tag');if(!pp){seen(el);return}
    utils.set(pp,{clipPath:'inset(-20% -20% 100% -20%)'});utils.set(ln,{opacity:0,y:8});tag&&utils.set(tag,{scale:0,opacity:0});seen(el);
    animate(pp,{clipPath:'inset(-20% -20% -20% -20%)',duration:1300,delay:d,ease:'inOutQuart',onComplete:()=>clear([pp],'clip-path')});
    animate(ln,{opacity:1,y:0,duration:600,ease:'outCubic',delay:stagger(110,{start:d+350}),onComplete:()=>clear(ln,'transform','opacity')});
    tag&&animate(tag,{scale:[{to:1.2,duration:220,ease:'out(3)'},{to:1,duration:380,ease:'outElastic(1, 0.6)'}],opacity:{to:1,duration:120},delay:d+1300,onComplete:()=>clear([tag],'transform','opacity')})},
  /* frame opens from the middle */
  frame(el,d){utils.set(el,{clipPath:'inset(0% 50% 0% 50%)'});seen(el);
    animate(el,{clipPath:'inset(0% 0% 0% 0%)',duration:1300,delay:d,ease:'inOutQuart',onComplete:()=>clear([el],'clip-path')})}
};
/* phones: the elastic scale and 3D folds re-rasterise text every frame and lag, so use a plain fade + rise there */
if(matchMedia('(max-width:899px), (pointer:coarse)').matches){
  FX.pop=(el,d)=>{const a=[...el.children];utils.set(a,{opacity:0,y:18});seen(el);
    animate(a,{opacity:1,y:0,duration:520,ease:'outCubic',delay:stagger(50,{start:d}),onComplete:()=>clear(a,'transform','opacity')})};
  const unf=FX.unfold;
  FX.unfold=(el,d)=>{if(el.dataset.mFx==='tick'){unf(el,d);return}
    const it=[...el.querySelectorAll('[data-m-item]')],a=it.length?it:[el];
    utils.set(a,{opacity:0,y:16});seen(el);
    if(el.hasAttribute('data-m-ink')){a.forEach(n=>n.style.setProperty('--d',0));animate(a,{'--d':[0,1],duration:900,ease:'inOutQuad',delay:stagger(60,{start:d+150})})}
    animate(a,{opacity:1,y:0,duration:600,ease:'outCubic',delay:stagger(60,{start:d}),onComplete:()=>clear(a,'transform','opacity')})};
}
/* the one-time curtain: panels close, the word stretches, panels open. Contact content waits for it. */
let contactGo;const contactReady=new Promise(r=>{contactGo=r});
const ct=$('#curtain'),contact=$('#contact');
function curtain(){
  const panels=[...ct.querySelectorAll('.srf-curtain-panel')],core=ct.querySelector('.srf-curtain-core'),word=ct.querySelector('.srf-curtain-word'),cnt=ct.querySelector('.srf-curtain-count'),zig=ct.querySelector('[data-draw]'),c={n:0};
  let finished=false;const end=()=>{if(finished)return;finished=true;ct.dataset.curtain='done';contactGo()};
  setTimeout(end,5000);
  try{
    const dr=svg.createDrawable(zig);utils.set(dr,{draw:'0 0'});utils.set(panels,{scaleX:0});utils.set(core,{opacity:0});
    ct.dataset.curtain='run';
    createTimeline({onComplete:end})
      .add(panels,{scaleX:1,duration:640,ease:'inOutQuart',delay:stagger(22,{from:'center'})},0)
      .add(core,{opacity:1,duration:160},520)
      .add(dr,{draw:'0 1',duration:820,ease:'inOutQuart'},540)
      .add(word,{letterSpacing:['0.3em','-0.02em'],opacity:[0,1],duration:900,ease:'inOutExpo'},540)
      .add(c,{n:16,duration:820,ease:'inOut(2)',onUpdate:()=>{cnt.textContent=String(Math.round(c.n)).padStart(2,'0')}},540)
      .add(core,{opacity:0,scale:1.08,duration:300,ease:'in(2)'},1350)
      .add(panels,{scaleX:0,duration:780,ease:'inOutQuart',delay:stagger(26,{from:'center'})},1450)
  }catch(e){end()}
}
if(ct&&contact){const co=new IntersectionObserver(([e])=>{if(e.isIntersecting){co.disconnect();curtain()}},{threshold:.3});co.observe(contact)}else contactGo();
/* feature copy waits until the frame has fully opened (section top reaches the viewport top) */
let featureGo;const featureReady=new Promise(r=>{featureGo=r});const featEl=$('#feature');
if(featEl){const chk=()=>{if(featEl.getBoundingClientRect().top<=innerHeight*.12){removeEventListener('scroll',chk);featureGo()}};addEventListener('scroll',chk,{passive:true});chk()}else featureGo();
/* reveal each [data-m] on the way in, and close it again when it leaves, so it replays every time you come back */
const gate=el=>el.closest('#contact')?contactReady:el.closest('.feature__copy,.feature__chips')?new Promise(r=>{const chk=()=>{if(featEl.getBoundingClientRect().top<=innerHeight*.12){removeEventListener('scroll',chk);r()}};addEventListener('scroll',chk,{passive:true});chk()}):Promise.resolve();
const live=new WeakMap();
const io=new IntersectionObserver(es=>es.forEach(e=>{const el=e.target;if(!e.isIntersecting||el.hasAttribute('data-m-in')||el._busy)return;
  el._busy=true;el._want=true;
  gate(el).then(()=>{if(!el._want){el._busy=false;return}
    try{(FX[el.dataset.m]||seen)(el,Number(el.dataset.mDelay||0))}catch(x){seen(el)}
    setTimeout(()=>{el._busy=false;if(el._out)close(el)},2600)})}),{threshold:.18,rootMargin:'0px 0px -7% 0px'});
/* closing: once it is fully out of view, fold it away (instant, off-screen) so the next visit plays the opening again */
function close(el){if(!el.hasAttribute('data-m-in')){el._want=false;return}el.removeAttribute('data-m-in')}
const out=new IntersectionObserver(es=>es.forEach(e=>{const el=e.target;el._out=!e.isIntersecting;
  if(e.isIntersecting){el._want=true;return}
  el._want=false;if(!el._busy)close(el)}),{threshold:0,rootMargin:'0px'});
document.querySelectorAll('[data-m]').forEach(el=>{io.observe(el);out.observe(el)});
/* velocity ticker: drifts on its own, speeds up and leans with your scroll, flips direction when you scroll back up */
const tk=$('[data-ticker]'),tr=tk&&tk.querySelector('[data-ticker-track]');
if(tk&&tr){let x=0,dir=-1,skew=0,vel=0,last=performance.now(),ly=scrollY,vis=true;
  new IntersectionObserver(([e])=>{vis=e.isIntersecting}).observe(tk);
  const tick=now=>{const dt=Math.max(0,Math.min(64,now-last))/1000;last=now;
    if(dt){const y=scrollY,v=(y-ly)/Math.max(dt,.001);ly=y;vel+=(v-vel)*Math.min(1,dt*8);
      if(vis){if(Math.abs(vel)>40)dir=vel>0?-1:1;const half=tr.scrollWidth/2;
        if(half>0){x+=dir*(70+Math.min(1400,Math.abs(vel))*.55)*dt;if(x<=-half)x+=half;if(x>0)x-=half;
          const sk=Math.max(-14,Math.min(14,vel*-.012));skew+=(sk-skew)*Math.min(1,dt*7);
          tr.style.transform=`translate3d(${x.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`}}}
    requestAnimationFrame(tick)};
  requestAnimationFrame(tick)}
}

/* header logo mark draws itself; footer wordmark stretches in once, then each letter leans toward the pointer (SERRAFORM) */
const {animate,utils,svg}=A||{};
const wm=$('[data-wordmark]');
if(wm){const W=112,sp=[...wm.querySelectorAll('span')];
  const fitW=()=>{wm.style.fontSize='100px';wm.style.fontStretch=W+'%';const a=wm.scrollWidth,b=wm.parentElement.clientWidth;if(a>0)wm.style.fontSize=(100*b/a*.985)+'px';wm.style.removeProperty('font-stretch')};
  fitW();document.fonts.ready.then(fitW);let ww=innerWidth;addEventListener('resize',()=>{if(innerWidth===ww)return;ww=innerWidth;fitW()});
  if(A&&!RM){
    /* hidden + squeezed BEFORE it is ever visible, so there is no full-size flash and no jump to the left; it is revealed in the same frame the stretch begins */
    wm.setAttribute('data-pre','');
    let wt=0,seen=false,started=false;
    const begin=()=>{if(started)return;started=true;io.disconnect();wm.style.fontStretch='50%';wm.removeAttribute('data-pre');
      animate(wm,{fontStretch:['50%',W+'%'],ease:'out(2)',duration:1100,onComplete:()=>wm.style.removeProperty('font-stretch')})};
    /* only start once the wordmark has really stayed on screen (a layout jump can make it touch the screen for one frame); keep re-checking while it is visible */
    const check=()=>{clearTimeout(wt);if(started||!seen)return;
      wt=setTimeout(()=>{const r=wm.getBoundingClientRect();
        if(r.bottom<=0||r.top>=innerHeight||r.height*.3>Math.min(r.bottom,innerHeight)-Math.max(r.top,0)){if(seen)check();return}
        begin()},180)};
    const io=new IntersectionObserver(([e])=>{seen=e.isIntersecting;check()},{threshold:.3});io.observe(wm);
    /* safety: never leave it hidden if the observer is unavailable or the page ends up scrolled past it */
    addEventListener('scroll',()=>{if(!started&&wm.getBoundingClientRect().top<innerHeight*.9){seen=true;check()}},{passive:true})}
  if(A&&!RM){
    if(matchMedia('(hover:hover) and (pointer:fine)').matches){
      const cur=sp.map(()=>W),tg=sp.map(()=>W);let run=false,hov=false;
      const step=()=>{let m=false;sp.forEach((s,i)=>{cur[i]+=(tg[i]-cur[i])*.14;if(Math.abs(tg[i]-cur[i])>.15)m=true;s.style.fontStretch=cur[i].toFixed(1)+'%'});
        if(m||hov)requestAnimationFrame(step);else{run=false;sp.forEach(s=>s.style.removeProperty('font-stretch'))}};
      const go=()=>{if(!run){run=true;requestAnimationFrame(step)}};
      wm.addEventListener('pointermove',e=>{hov=true;const w=sp.map(s=>{const r=s.getBoundingClientRect(),k=Math.abs(e.clientX-(r.left+r.width/2))/Math.max(1,r.width*1.6);return Math.exp(-k*k)}),av=w.reduce((a,b)=>a+b,0)/w.length;
        w.forEach((v,i)=>{tg[i]=Math.max(50,Math.min(150,W+(v-av)*62))});go()});
      wm.addEventListener('pointerleave',()=>{hov=false;tg.fill(W);go()})}}}
/* logo mark "LW": the L draws first, then the W (two strokes, one after the other) */
const lm=document.querySelectorAll('header [data-draw]');
if(A&&!RM&&lm.length){const d=svg.createDrawable('header [data-draw]');utils.set(d,{draw:'0 0'});[[650,200],[1000,780]].forEach(([duration,delay],i)=>d[i]&&animate(d[i],{draw:'0 1',duration,ease:'inOutQuart',delay}))}
/* scroll progress bar */
const bar=$('#bar'),prog=()=>{bar.style.transform=`scaleX(${scrollY/Math.max(1,root.scrollHeight-innerHeight)})`};
addEventListener('scroll',prog,{passive:true});prog();
/* Discord has no public link for a username, so the icon copies it */
{const toast=document.createElement('div');toast.className='toast';toast.setAttribute('role','status');document.body.appendChild(toast);let tt=0;
document.querySelectorAll('[data-copy]').forEach(a=>a.addEventListener('click',async ev=>{ev.preventDefault();const v=a.dataset.copy;let ok=false;
  try{await navigator.clipboard.writeText(v);ok=true}catch(e){try{const i=document.createElement('textarea');i.value=v;i.style.cssText='position:fixed;opacity:0';document.body.appendChild(i);i.select();ok=document.execCommand('copy');i.remove()}catch(e2){}}
  toast.textContent=ok?'Discord copied: '+v:'My Discord: '+v;toast.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove('on'),2600)}))}
/* footer year */
const yrEl=$('#yr');if(yrEl)yrEl.textContent=new Date().getFullYear();
})();
/* background music: light theme = song1, dark theme = song2 (each loops).
   Browsers block sound until the visitor interacts, so it starts on the first click/tap/key. The music button pauses it (remembered). */
(()=>{
const btn=document.querySelector('#music');if(!btn)return;
const root=document.documentElement,VOL=.1,
  lists={light:['song1'],dark:['song2']},
  dark=()=>root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
let mode=dark()?'dark':'light',i=0,playing=false,want=true,fadeT;
try{want=localStorage.getItem('music')!=='off'}catch(e){}
const a=new Audio();a.preload='none';a.volume=VOL;
const ui=()=>btn.setAttribute('aria-pressed',playing);
const load=()=>{a.src='assets/musics/'+lists[mode][i]+'.mp3'};
const fade=(to,ms,done)=>{clearInterval(fadeT);const from=a.volume,t0=performance.now();
  fadeT=setInterval(()=>{const p=Math.min(1,(performance.now()-t0)/ms);a.volume=from+(to-from)*p;if(p>=1){clearInterval(fadeT);done&&done()}},40)};
/* 8D effect: songs listed here (all of them) sweep left <-> right (one full round trip every 8 seconds) */
const EIGHT_D=['song1','song2'];let ctx,lfoGain;
const spin=()=>{
  if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;/* audio graphs need a click/tap first */
  const on=EIGHT_D.includes(lists[mode][i])&&location.protocol!=='file:';
  if(!ctx){if(!on)return;
    ctx=new(window.AudioContext||window.webkitAudioContext)();
    const pan=ctx.createStereoPanner(),lfo=ctx.createOscillator();lfoGain=ctx.createGain();
    lfo.frequency.value=.125;lfoGain.gain.value=0;lfo.connect(lfoGain);lfoGain.connect(pan.pan);
    ctx.createMediaElementSource(a).connect(pan);pan.connect(ctx.destination);lfo.start()}
  ctx.resume();lfoGain.gain.setTargetAtTime(on?1:0,ctx.currentTime,.4)};
const play=()=>{spin();return a.play().then(()=>{playing=true;ui()}).catch(()=>{playing=false;ui()})};
load();ui();
a.addEventListener('ended',()=>{i=(i+1)%lists[mode].length;load();if(want)play()});
/* first interaction starts the music (unless the visitor turned it off before) */
const first=e=>{if(e.target.closest&&e.target.closest('#music'))return;if(want&&!playing)play();spin();
  if(playing||!want)['pointerdown','keydown','touchstart'].forEach(t=>removeEventListener(t,first,true))};
['pointerdown','keydown','touchstart'].forEach(t=>addEventListener(t,first,true));
if(want)play();/* works if the browser allows autoplay; otherwise the first interaction does it */
/* the intro's Open Portfolio button turns the music on (even if it was switched off before) */
window.__music={start(){want=true;try{localStorage.setItem('music','on')}catch(e){}if(!playing){a.volume=VOL;play()}else ui()}};
btn.onclick=()=>{
  if(playing){want=false;a.pause();playing=false}else{want=true;a.volume=VOL;play()}
  try{localStorage.setItem('music',want?'on':'off')}catch(e){}ui()};
/* theme switched (button or system setting): swap to that theme's songs */
const sync=()=>{const m=dark()?'dark':'light';if(m===mode)return;mode=m;i=0;
  if(playing){fade(0,400,()=>{load();a.volume=0;play().then(()=>fade(VOL,600))})}else load()};
new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>setTimeout(sync,0));
})();

/* smooth, eased scrolling for every #link (nav, buttons, logo) */
(()=>{
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;let raf;
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a)return;
  const id=a.getAttribute('href');if(id.length<2)return;const t=document.querySelector(id);if(!t)return;
  e.preventDefault();cancelAnimationFrame(raf);
  const hh=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hh'))||56,
    to=id==='#hero'?0:Math.max(0,t.getBoundingClientRect().top+scrollY-(t.id==='feature'?0:hh)),from=scrollY,dist=to-from;
  const finish=()=>{try{history.replaceState(null,'',id)}catch(_){}};
  if(RM||Math.abs(dist)<2){scrollTo(0,to);finish();return}
  const dur=Math.min(1500,Math.max(700,Math.abs(dist)*.45)),t0=performance.now();
  const step=n=>{const p=Math.min(1,(n-t0)/dur);scrollTo(0,from+dist*ease(p));if(p<1)raf=requestAnimationFrame(step);else finish()};
  raf=requestAnimationFrame(step);
  const EV=['wheel','touchstart','keydown','pointerdown'],stop=()=>{cancelAnimationFrame(raf);EV.forEach(v=>removeEventListener(v,stop))};
  EV.forEach(v=>addEventListener(v,stop,{passive:true}));
});
})();

/* Levy Streaming: cursor spotlight + parallax (eased), magnetic button */
(()=>{const f=document.querySelector('#feature'),st=f&&f.querySelector('.feature__stage');
if(!st||matchMedia('(pointer:coarse)').matches||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
let tx=0,ty=0,x=0,y=0,raf=0;
const loop=()=>{x+=(tx-x)*.09;y+=(ty-y)*.09;f.style.setProperty('--px',x.toFixed(3));f.style.setProperty('--py',y.toFixed(3));
  f.style.setProperty('--mx',((x+1)*50).toFixed(1)+'%');f.style.setProperty('--my',((y+1)*50).toFixed(1)+'%');
  raf=(Math.abs(tx-x)>.002||Math.abs(ty-y)>.002)?requestAnimationFrame(loop):0};
const go=()=>{if(!raf)raf=requestAnimationFrame(loop)};
st.addEventListener('pointermove',e=>{const r=st.getBoundingClientRect();tx=(e.clientX-r.left)/r.width*2-1;ty=(e.clientY-r.top)/r.height*2-1;go()});
st.addEventListener('pointerleave',()=>{tx=0;ty=0;go()});
const cta=st.querySelector('.feature__cta');
if(cta){cta.addEventListener('pointermove',e=>{const r=cta.getBoundingClientRect();cta.style.translate=((e.clientX-r.left-r.width/2)*.3)+'px '+((e.clientY-r.top-r.height/2)*.4)+'px'});
  cta.addEventListener('pointerleave',()=>{cta.style.translate=''})}})();
/* mobile menu: the nav links fold into a dropdown on small screens */
(()=>{const hd=document.querySelector('header'),btn=document.getElementById('menu'),box=document.getElementById('navlinks');if(!hd||!btn||!box)return;
const set=o=>{hd.classList.toggle('menu-open',o);btn.setAttribute('aria-expanded',o);btn.setAttribute('aria-label',o?'Close menu':'Open menu')};
btn.addEventListener('click',()=>set(!hd.classList.contains('menu-open')));
box.addEventListener('click',e=>{if(e.target.closest('a'))set(false)});
addEventListener('keydown',e=>{if(e.key==='Escape')set(false)});
document.addEventListener('click',e=>{if(!hd.contains(e.target))set(false)});
matchMedia('(min-width:701px)').addEventListener('change',e=>{if(e.matches)set(false)})})();