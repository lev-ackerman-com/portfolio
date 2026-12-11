/* Water background for LIGHT mode only.
   Idea from tahabakri/webgl-fluid-lab (MIT): a discrete 2D wave equation solved in a fragment shader (ping-pong float textures),
   with the pointer dropping energy into the field. Here it is rewritten as a tiny dependency-free WebGL2 layer that only shades the
   page background (highlights + soft shadows of the water surface), so text and layout are never distorted.
   Optimised: low-res simulation (~3 CSS px per cell), fixed 60 Hz timestep, half-float textures, and the loop sleeps when the water is calm. */
const boot = () => {
  const canvas = document.getElementById('fluid')
  if (!canvas || matchMedia('(prefers-reduced-motion:reduce)').matches) return
  /* phones/tablets: no cursor to make ripples, and a full-screen WebGL layer makes scrolling lag, so skip it */
  if (matchMedia('(hover:none), (pointer:coarse)').matches || innerWidth < 900) { canvas.remove(); return }
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' })
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return

  const root = document.documentElement
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches

  /* ---- tunables ---- */
  const CELL = 3            // CSS px per simulation cell (bigger = faster, softer)
  const DAMP = 0.985        // how long ripples live
  const BRUSH = 2.5         // pointer radius, in cells
  const POWER = 0.045       // energy dropped under the pointer
  const BUMP = 9.0          // surface steepness used for shading
  const HIGHLIGHT = 1.1     // strength of the white glints
  const SHADOW = 0.9        // strength of the soft shadows
  const SLEEP_MS = 4500     // stop simulating this long after the last pointer movement

  const vs = `#version 300 es
  in vec2 p; out vec2 vUv; void main(){ vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`
  const simFs = `#version 300 es
  precision highp float;
  uniform sampler2D uPrev; uniform vec2 uTexel; uniform float uDamp; uniform vec4 uSeg; uniform float uBrush; uniform float uPower;
  in vec2 vUv; out vec4 o;
  void main(){
    vec2 c = texture(uPrev, vUv).rg;
    float n = texture(uPrev, vUv + vec2(0., uTexel.y)).r, s = texture(uPrev, vUv - vec2(0., uTexel.y)).r;
    float e = texture(uPrev, vUv + vec2(uTexel.x, 0.)).r, w = texture(uPrev, vUv - vec2(uTexel.x, 0.)).r;
    float next = ((n + s + e + w) * .5 - c.g) * uDamp;
    if (uPower > 0.) {
      vec2 q = gl_FragCoord.xy, a = uSeg.xy, ab = uSeg.zw - a;
      float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 1e-4), 0., 1.);
      next += smoothstep(uBrush, 0., distance(q, a + ab * t)) * uPower;
    }
    o = vec4(clamp(next, -1.5, 1.5), c.r, 0., 1.);
  }`
  const showFs = `#version 300 es
  precision highp float;
  uniform sampler2D uSim; uniform vec2 uTexel; uniform vec3 uInk; uniform float uBump, uHi, uSh;
  in vec2 vUv; out vec4 o;
  void main(){
    float hL = texture(uSim, vUv - vec2(uTexel.x, 0.)).r, hR = texture(uSim, vUv + vec2(uTexel.x, 0.)).r;
    float hD = texture(uSim, vUv - vec2(0., uTexel.y)).r, hU = texture(uSim, vUv + vec2(0., uTexel.y)).r;
    vec3 nrm = normalize(vec3(-(hR - hL) * uBump, -(hU - hD) * uBump, 1.));
    vec3 L = normalize(vec3(-.45, .55, .7));
    float d = dot(nrm, L) - L.z;                                  // 0 on flat water
    vec3 H = normalize(L + vec3(0., 0., 1.));
    float spec = max(0., pow(max(dot(nrm, H), 0.), 70.) - pow(H.z, 70.));
    float hi = clamp(max(d, 0.) * uHi * 2.2 + spec * uHi * 1.6, 0., .5);
    float sh = clamp(max(-d, 0.) * uSh * 2.6, 0., .22);
    o = vec4(vec3(1.) * hi + uInk * sh, clamp(hi + sh, 0., 1.));   // premultiplied
  }`
  const prog = (f) => {
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x }
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm) }
    return { p, u }
  }
  let sim, show
  try { sim = prog(simFs); show = prog(showFs) } catch (e) { console.warn('fluid disabled', e); return }

  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  let W = 0, H = 0, tex = [], fbo = [], cur = 0
  const makeRT = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT)
    return [t, f]
  }
  const clearAll = () => { fbo.forEach((f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT) }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
  const resize = () => {
    const w = Math.max(32, Math.min(640, Math.ceil(innerWidth / CELL))), h = Math.max(32, Math.min(640, Math.ceil(innerHeight / CELL)))
    if (w === W && h === H) return
    W = w; H = h; canvas.width = W; canvas.height = H
    tex.forEach((t) => gl.deleteTexture(t)); fbo.forEach((f) => gl.deleteFramebuffer(f)); tex = []; fbo = []
    for (let i = 0; i < 2; i++) { const [t, f] = makeRT(); tex.push(t); fbo.push(f) }
    cur = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
  }

  /* ink colour for the soft shadows = the page text colour */
  const ink = () => { const c = document.createElement('canvas').getContext('2d'); c.canvas.width = c.canvas.height = 1; c.fillStyle = getComputedStyle(root).getPropertyValue('--fg').trim() || '#1d1a16'; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255] }
  let INK = ink()

  /* ---- pointer -> a segment of energy per step ---- */
  let seg = null, lastX = -1, lastY = -1, lastIn = 0
  const drop = (cx, cy, strong) => {
    const x = cx / innerWidth * W, y = (1 - cy / innerHeight) * H
    const x0 = lastX < 0 ? x : lastX, y0 = lastX < 0 ? y : lastY
    seg = seg ? [seg[0], seg[1], x, y, Math.max(seg[4], strong)] : [x0, y0, x, y, strong]
    lastX = x; lastY = y; lastIn = performance.now(); wake()
  }
  /* only real pointer events: the 3D keyboard re-dispatches synthetic ones with no coordinates, which used to draw a long streak from the top-left corner */
  addEventListener('pointermove', (e) => { if (e.isTrusted) drop(e.clientX, e.clientY, 1) }, { passive: true })
  addEventListener('pointerdown', (e) => { if (!e.isTrusted) return; lastX = -1; drop(e.clientX, e.clientY, 2.2) }, { passive: true })
  document.addEventListener('pointerleave', () => { lastX = -1 })

  /* ---- loop: 60 Hz fixed step, sleeps when calm ---- */
  let running = false, acc = 0, last = 0
  const step = () => {
    const nxt = 1 - cur
    gl.useProgram(sim.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[nxt]); gl.viewport(0, 0, W, H)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur]); gl.uniform1i(sim.u.uPrev, 0)
    gl.uniform2f(sim.u.uTexel, 1 / W, 1 / H); gl.uniform1f(sim.u.uDamp, DAMP); gl.uniform1f(sim.u.uBrush, BRUSH)
    if (seg) { gl.uniform4f(sim.u.uSeg, seg[0], seg[1], seg[2], seg[3]); gl.uniform1f(sim.u.uPower, POWER * seg[4]); seg = null } else gl.uniform1f(sim.u.uPower, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); cur = nxt
  }
  const paint = () => {
    gl.useProgram(show.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur]); gl.uniform1i(show.u.uSim, 0)
    gl.uniform2f(show.u.uTexel, 1 / W, 1 / H); gl.uniform3f(show.u.uInk, INK[0], INK[1], INK[2])
    gl.uniform1f(show.u.uBump, BUMP); gl.uniform1f(show.u.uHi, HIGHLIGHT); gl.uniform1f(show.u.uSh, SHADOW)
    gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const frame = (now) => {
    acc += Math.min(100, now - last); last = now
    let n = 0; while (acc >= 16.67 && n < 3) { step(); acc -= 16.67; n++ }
    if (n) paint()
    if (isDark() || document.hidden) { running = false; return }
    if (now - lastIn > SLEEP_MS && !seg) { running = false; clearAll(); return }     // calm: stop drawing, free the GPU
    requestAnimationFrame(frame)
  }
  function wake() { if (!running && !isDark() && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame) } }

  const sync = () => { INK = ink(); if (isDark()) { running = false; clearAll() } }
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => setTimeout(sync, 0))
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { resize(); wake() }, 150) })
  resize()
}
/* start after the page and the name intro are done */
const later = () => setTimeout(boot, 1800)
document.readyState === 'complete' ? later() : addEventListener('load', later)