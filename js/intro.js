/* Opening screen. Markup is at the top of <body> in index.html.
   One small WebGL fragment shader draws a dim hallway seen from a low camera, with a real door (casing, panels, knob,
   light under it) at the far end. No three.js, no textures, no model files. It renders below native resolution,
   pauses in hidden tabs and is removed after the intro. If WebGL is missing, a dark gradient is shown instead.
   "Open Portfolio" is the click browsers need before allowing sound, so the music starts there. The camera walks toward
   the door, its light floods the screen, and the page is revealed. script.js waits for 'portfolio:open' to play the name animation. */
(() => {
  const root = document.documentElement, el = document.getElementById('intro')
  if (!el || !root.hasAttribute('data-intro')) return
  const btn = el.querySelector('#intro-open'), canvas = el.querySelector('.bk-gl')
  const rm = matchMedia('(prefers-reduced-motion:reduce)').matches
  const coarse = matchMedia('(pointer:coarse)').matches
  const behind = [...document.querySelectorAll('body > header, body > main, body > footer')]
  const lock = (on) => behind.forEach((n) => { n.inert = on })
  lock(true)
  try { scrollTo(0, 0) } catch (e) {}

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uT; uniform float uZ; uniform vec2 uLook; uniform vec2 uShift;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
const float W=1.5, H=1.3, LAMP=4.6, END=20., DX=.2;
float lampOn(float id){
  float tt=floor(uT*9.+id*3.7), r=h(vec2(id,tt));
  float f=r>.955?.12:(r>.9?.55:1.);
  if(mod(id,5.)==2.) f*=(h(vec2(tt,id))>.5?1.:.35);
  return f*(1.-.035*sin(uT*100.));
}
vec3 light(vec3 p){
  float base=floor(p.z/LAMP); vec3 acc=vec3(0.);
  for(int i=-1;i<3;i++){
    float id=base+float(i); float lz=(id+.5)*LAMP;
    if(lz<END-.8){ vec3 d=p-vec3(0.,H-.05,lz); acc+=vec3(1.,.93,.62)*lampOn(id)*2.1/(1.+dot(d,d)*.55); }
  }
  vec3 g=p-vec3(DX,-H+.1,END-.15);                       /* light leaking from under the door */
  acc+=vec3(1.,.78,.42)*1.7/(1.+dot(g,g)*.9);
  return acc+vec3(.04,.034,.017);
}
float pnl(vec2 d,vec2 c,vec2 hb){
  vec2 q=d-c, a=abs(q)-hb; float sd=max(a.x,a.y);
  float inner=smoothstep(.004,-.004,sd);
  float band=inner*smoothstep(-.05,-.022,sd);
  vec2 r=q/hb; float lit=abs(r.y)>abs(r.x)?-sign(r.y):-sign(r.x)*.45;
  return -.16*inner+band*lit*.34;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-uRes*uShift)/uRes.y;
  vec3 ro=vec3(-.3,-1.12,uZ);                               /* camera close to the floor */
  vec3 rd=normalize(vec3(uv,1.15));
  float cy=cos(uLook.x),sy=sin(uLook.x),cp=cos(uLook.y),sp=sin(uLook.y);
  rd=vec3(rd.x*cy+rd.z*sy,rd.y,-rd.x*sy+rd.z*cy); rd=vec3(rd.x,rd.y*cp-rd.z*sp,rd.y*sp+rd.z*cp);
  float tx=(sign(rd.x)*W-ro.x)/rd.x, ty=(sign(rd.y)*H-ro.y)/rd.y, tz=(END-ro.z)/rd.z;
  float t=min(min(tx,ty),tz);
  vec3 p=ro+rd*t, col;
  if(tz<=min(tx,ty)){
    /* end wall with the door */
    vec3 base=vec3(.60,.53,.27);
    float stripe=.5+.5*smoothstep(-.1,.1,sin(p.x*13.));
    vec3 c=base*(.86+.14*stripe)*(.72+.5*fbm(vec2(p.x*.9,p.y*1.2)+3.));
    vec2 d=vec2(p.x-DX,p.y+H);                              /* x from door centre, y above floor */
    float casing=step(abs(d.x),.58)*step(d.y,2.22);
    float leaf=step(abs(d.x),.46)*step(d.y,2.1);
    vec3 wood=vec3(.40,.27,.13)*(.8+.4*n(vec2(d.x*26.,d.y*2.2)));
    vec3 trim=vec3(.30,.21,.11)*(.85+.3*n(vec2(d.x*20.,d.y*3.)));
    c=mix(c,trim,casing);
    c=mix(c,vec3(.03,.025,.012),casing*step(abs(d.x),.472)*step(d.y,2.112)); /* shadow gap round the leaf */
    float sh=1.+pnl(d,vec2(-.205,1.6),vec2(.15,.3))+pnl(d,vec2(.205,1.6),vec2(.15,.3))+pnl(d,vec2(-.205,.66),vec2(.15,.4))+pnl(d,vec2(.205,.66),vec2(.15,.4));
    c=mix(c,wood*sh,leaf);
    float kd=length(d-vec2(.36,1.03));
    c=mix(c,vec3(.78,.62,.30)*(.7+1.1*smoothstep(.02,0.,length(d-vec2(.352,1.04)))),smoothstep(.034,.028,kd));
    col=c*light(p)*1.15;
    float gap=leaf*smoothstep(.016,.004,d.y);               /* the bright line under the door */
    col+=vec3(1.,.82,.48)*gap*5.+vec3(1.,.78,.42)*.55*exp(-d.y*16.)*step(abs(d.x),.7)*smoothstep(.7,.4,abs(d.x))*step(0.,d.y);
  } else if(tx<ty){
    vec2 w=vec2(p.z*sign(rd.x),p.y);
    vec3 base=vec3(.60,.53,.27);
    float stripe=.5+.5*smoothstep(-.1,.1,sin(w.x*13.));
    float motif=smoothstep(.12,.0,abs(fract(w.x*2.2)-.5)*.9+abs(fract(w.y*1.9)-.5)*.9-.3)*.5;
    vec3 c=base*(.86+.14*stripe)*(1.-.12*motif);
    c*=.72+.5*fbm(vec2(w.x*.7,w.y*1.3)+3.);
    c*=1.-smoothstep(.2,1.3,p.y)*.35*fbm(vec2(w.x*3.,5.));
    c=mix(c,vec3(.17,.13,.07),smoothstep(-H+.2,-H+.17,p.y));  /* skirting board */
    col=c*light(p);
  } else if(rd.y<0.){
    vec2 q=p.xz; float g=n(q*70.), g2=n(q*18.+4.);
    vec3 c=vec3(.40,.34,.16)*(.62+.5*g)*(.8+.4*g2)*(.6+.7*fbm(q*.9));
    col=c*light(p);
  } else {
    vec2 q=p.xz/vec2(1.2,.6); vec2 f=fract(q); vec2 e=min(f,1.-f);
    float grid=smoothstep(.0,.035,min(e.x,e.y));
    vec3 c=mix(vec3(.18,.16,.1),vec3(.62,.6,.46)*(.82+.18*n(q*9.)),grid)*(.8+.3*fbm(p.xz*1.1));
    col=c*light(p)*.85;
    float id=floor(p.z/LAMP); float lz=(id+.5)*LAMP;
    if(lz<END-.8 && abs(p.x)<.6 && abs(p.z-lz)<.3){ float m=smoothstep(.6,.52,abs(p.x))*smoothstep(.3,.24,abs(p.z-lz)); col=mix(col,vec3(1.,.96,.78)*2.2*lampOn(id),m); }
  }
  col*=exp(-t*.06);
  col+=vec3(.02,.017,.008)*(1.-exp(-t*.08));
  col*=1.6; col=col/(1.+col*.55); col=pow(col,vec3(.92));
  vec3 gray=vec3(dot(col,vec3(.3,.59,.11))); col=mix(gray,col,.82);
  vec2 s=gl_FragCoord.xy/uRes-.5; col*=clamp(1.-dot(s,s)*1.5,0.,1.);
  col+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.045;
  gl_FragColor=vec4(col,1.);
}`

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' })
  let ok = false, U = {}
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s }
  try {
    if (!gl) throw 0
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr))
    gl.useProgram(pr)
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    ;['uRes', 'uT', 'uZ', 'uLook', 'uShift'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k) })
    ok = true
  } catch (e) { console.warn('intro shader off', e) }

  let z = 0, going = false, goT = 0, look = [0, 0], tgt = [0, 0], t0 = performance.now(), last = t0, raf = 0, alive = true
  const SCALE = coarse ? 0.6 : 0.8
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2) * SCALE
    const w = Math.max(2, Math.round(innerWidth * d)), hh = Math.max(2, Math.round(innerHeight * d))
    if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; ok && gl.viewport(0, 0, w, hh) }
  }
  const mix = (a, b, k) => a + (b - a) * k
  const frame = (now) => {
    if (!alive) return
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    const t = (now - t0) / 1000
    let speed = rm ? 0 : .08
    if (going) { goT += dt; speed = .8 + Math.pow(goT, 2.6) * 9 }
    z = Math.min(z + speed * dt, 17.5)
    look[0] += (tgt[0] - look[0]) * Math.min(1, dt * 3); look[1] += (tgt[1] - look[1]) * Math.min(1, dt * 3)
    const portrait = innerWidth / innerHeight < 0.8
    const k = going ? Math.min(1, goT / 1.4) : 0            /* while walking, the door drifts to the middle of the screen */
    const sx = mix(portrait ? .64 : .70, .5, k), sy = mix(portrait ? .29 : .40, .46, k)
    gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uT, t); gl.uniform1f(U.uZ, z)
    gl.uniform2f(U.uLook, look[0], look[1]); gl.uniform2f(U.uShift, sx, sy)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    if (rm && !going) return
    raf = requestAnimationFrame(frame)
  }
  const start = () => { if (!ok || raf || document.hidden) return; last = performance.now(); raf = requestAnimationFrame((n) => { raf = 0; frame(n) }) }
  if (ok) {
    size(); el.classList.add('gl'); start()
    addEventListener('resize', () => { size(); if (rm && !going) { last = performance.now(); frame(last) } })
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0 } else start() })
    if (!coarse) addEventListener('pointermove', (e) => { tgt = [(e.clientX / innerWidth - .5) * .1, -(e.clientY / innerHeight - .5) * .05] }, { passive: true })
  }

  let opened = false
  btn.addEventListener('click', () => {
    if (opened) return; opened = true
    btn.disabled = true
    try { window.__music && window.__music.start() } catch (e) {}
    going = true; if (ok && rm) frame(performance.now())
    el.classList.add('bk-go')
    setTimeout(() => {
      lock(false); try { scrollTo(0, 0) } catch (e) {}
      el.classList.add('bk-out'); root.setAttribute('data-opened', ''); dispatchEvent(new Event('portfolio:open'))
    }, rm ? 0 : 1600)
    setTimeout(() => {
      alive = false; cancelAnimationFrame(raf); root.removeAttribute('data-intro')
      const lc = gl && gl.getExtension('WEBGL_lose_context'); lc && lc.loseContext()
      el.remove()
    }, rm ? 350 : 2400)
  })
})()