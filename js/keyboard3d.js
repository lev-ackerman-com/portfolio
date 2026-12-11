/* Real-time 3D keyboard on the GPU (three.js), using the keycap model from the 3D portfolio (assets/keyboard/keycaps.glb).
   The flat keyboard built by script.js stays in the page as the logic layer: clicks on the 3D keys are forwarded to it,
   and its pressed state (physical keyboard, mouse, touch) is mirrored here. If WebGL or the model fails, the flat keyboard stays visible. */

;(async () => {
  const wrap = document.getElementById('kbwrap'), kb = document.getElementById('kb'), root = document.documentElement
  if (!wrap || !kb || !kb.querySelector('.k')) return
  /* wait until the keyboard is close to the screen, then load three.js + the model (keeps the first load light) */
  await new Promise((res) => { const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); res() } }, { rootMargin: '1500px' }); io.observe(wrap) })
  let THREE, GLTFLoader, RoomEnvironment
  try {
    const [t, g, r] = await Promise.all([import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/environments/RoomEnvironment.js')])
    THREE = t; GLTFLoader = g.GLTFLoader; RoomEnvironment = r.RoomEnvironment
  } catch (e) { return }
  let renderer
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: matchMedia('(pointer:coarse)').matches ? 'default' : 'high-performance' }) } catch (e) { return }
  let gltf
  try { gltf = await new GLTFLoader().loadAsync('assets/keyboard/keycaps.glb') } catch (e) { renderer.dispose(); return }
  const capSrc = gltf.scene.getObjectByName('keycap')
  if (!capSrc || !capSrc.geometry) { renderer.dispose(); return }

  const RM = matchMedia('(prefers-reduced-motion:reduce)').matches
  const canvas = renderer.domElement
  canvas.className = 'kb3d'; canvas.setAttribute('aria-hidden', 'true')
  wrap.appendChild(canvas)
  const COARSE = matchMedia('(pointer:coarse)').matches
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, COARSE ? 1.5 : 2))
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false
  renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200)
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(-7, 12, 6); sun.castShadow = true
  sun.shadow.mapSize.set(COARSE ? 1024 : 1536, COARSE ? 1024 : 1536); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 40 })
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x888888, 0.5))
  const board = new THREE.Group(); scene.add(board)

  /* ---------- colours: same palette as the page, both themes ---------- */
  const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  cx.canvas.width = cx.canvas.height = 1
  const rgb = (css) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = css; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace) }
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches
  const palette = () => {
    const d = isDark(), cs = getComputedStyle(root), g = (n) => cs.getPropertyValue(n).trim()
    const acc = g('--acc'), hot = g('--hot'), card = g('--card'), fg = g('--fg'), mut = g('--mut'), bg = g('--bg')
    const kcase = d ? '#181b42' : '#1d1a16', kcap = d ? `color-mix(in srgb,${acc} 24%,${card})` : card
    return { kcase: rgb(kcase), plate: rgb(d ? '#0a0b22' : '#100d0a'), n: rgb(kcap), mod: rgb(`color-mix(in srgb,${kcap} 72%,${kcase})`), acc: rgb(acc), hot: rgb(hot),
      text: { n: fg, mod: mut, acc: bg, hot: bg }, press: rgb(acc) }
  }
  let P = palette()

  /* ---------- keys, read from the flat keyboard so layout + labels stay in one place ---------- */
  const U = 1.045                                    // key pitch (from the 3D portfolio)
  const rows = [...kb.querySelectorAll('.kr')].map((r) => [...r.querySelectorAll('.k')])
  const keys = []
  const geoCache = new Map()
  const widen = (capW) => {                           // keep the corner radii, only stretch the middle of the cap
    const k = capW.toFixed(3); if (geoCache.has(k)) return geoCache.get(k)
    const g = capSrc.geometry.clone(), pos = g.attributes.position, dx = (capW - 1) / 2
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), a = Math.min(1, Math.abs(x) / 0.35), s = a * a * (3 - 2 * a)
      pos.setX(i, x + Math.sign(x) * dx * s)
    }
    pos.needsUpdate = true; g.computeBoundingSphere(); geoCache.set(k, g); return g
  }
  const KEY_Y = 0.6 + 0.632, TRAVEL = 0.34
  const font = getComputedStyle(kb.querySelector('.cap')).fontFamily || 'sans-serif'
  const makeLabel = (k) => {
    const pxu = 160, w = Math.max(1, Math.round(k.capW * pxu * 0.9)), h = Math.round(pxu * 0.9)
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    k.label = { c, t, w, h }
    k.labelMesh = new THREE.Mesh(new THREE.PlaneGeometry(k.capW * 0.9, 0.9), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }))
    k.labelMesh.rotation.x = -Math.PI / 2; k.labelMesh.position.y = 0.137; k.labelMesh.renderOrder = 2
    k.group.add(k.labelMesh)
  }
  const paintLabel = (k) => {
    const { c, t, w, h } = k.label, x = c.getContext('2d')
    x.clearRect(0, 0, w, h); x.fillStyle = P.text[k.type]; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.font = `600 ${k.text.length > 1 && k.text.length < 6 ? 44 : 52}px ${font}`
    x.fillText(k.text, w / 2, h / 2 + 3); t.needsUpdate = true
  }
  rows.forEach((row, ri) => {
    let cur = 0
    row.forEach((el) => {
      const w = parseFloat(el.style.getPropertyValue('--w')) || 1, capW = w * U - (U - 1)
      const type = el.classList.contains('acc') ? 'acc' : el.classList.contains('hot') ? 'hot' : el.classList.contains('mod') ? 'mod' : 'n'
      const k = { el, type, capW, text: el.querySelector('.cap').textContent, x: cur + (w * U) / 2, z: ri * U, y: 0, ty: 0, hover: 0, hov: false }
      cur += w * U
      k.group = new THREE.Group()
      k.mat = new THREE.MeshPhysicalMaterial({ color: P[type], roughness: 0.4, clearcoat: 0.12, clearcoatRoughness: 0.4, envMapIntensity: 0.55 })
      k.mesh = new THREE.Mesh(widen(capW), k.mat); k.mesh.castShadow = true; k.mesh.receiveShadow = true; k.mesh.userData.k = k
      k.group.add(k.mesh)
      if (k.text.trim()) makeLabel(k)
      keys.push(k); board.add(k.group)
    })
  })
  const totalW = 15 * U, totalD = rows.length * U
  keys.forEach((k) => { k.group.position.set(k.x - totalW / 2 + (U - 1) / 2 * 0 , KEY_Y, k.z - totalD / 2 + U / 2) })

  /* ---------- case: thick body, rim with chamfer, sunken plate ---------- */
  const keysW = totalW - (U - 1), keysD = totalD - (U - 1), RIM = 0.55, R = 0.38
  const openHW = keysW / 2 + 0.1, openHD = keysD / 2 + 0.1, outHW = openHW + RIM, outHD = openHD + RIM
  const rr = (hw, hd, r, p) => { p.moveTo(-hw + r, -hd); p.lineTo(hw - r, -hd); p.absarc(hw - r, -hd + r, r, -Math.PI / 2, 0); p.lineTo(hw, hd - r); p.absarc(hw - r, hd - r, r, 0, Math.PI / 2); p.lineTo(-hw + r, hd); p.absarc(-hw + r, hd - r, r, Math.PI / 2, Math.PI); p.lineTo(-hw, -hd + r); p.absarc(-hw + r, -hd + r, r, Math.PI, 1.5 * Math.PI); return p }
  const ext = (shape, depth, bev) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 28 }); g.rotateX(-Math.PI / 2); return g }
  const caseMat = new THREE.MeshStandardMaterial({ color: P.kcase, roughness: 0.55, envMapIntensity: 0.5 })
  const plateMat = new THREE.MeshStandardMaterial({ color: P.plate, roughness: 0.85, envMapIntensity: 0.2 })
  const bev = 0.05
  const body = new THREE.Mesh(ext(rr(outHW - bev, outHD - bev, R - bev, new THREE.Shape()), 0.6 - 2 * bev, bev), [plateMat, caseMat])
  body.geometry.computeBoundingBox(); body.position.y = -body.geometry.boundingBox.min.y
  const ringShape = rr(outHW - bev, outHD - bev, R - bev, new THREE.Shape()); ringShape.holes.push(rr(openHW + bev, openHD + bev, 0.16, new THREE.Path()))
  const ring = new THREE.Mesh(ext(ringShape, 0.17 - 2 * bev, bev), [caseMat, caseMat])
  ring.geometry.computeBoundingBox(); ring.position.y = 0.6 - 0.02 - ring.geometry.boundingBox.min.y
  for (const m of [body, ring]) { m.castShadow = true; m.receiveShadow = true; board.add(m) }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.32 }))
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; floor.receiveShadow = true; scene.add(floor)

  const applyTheme = () => {
    P = palette(); caseMat.color.copy(P.kcase); plateMat.color.copy(P.plate)
    keys.forEach((k) => { k.mat.color.copy(P[k.type]); if (k.label) paintLabel(k) })
    dirty = true
  }
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => setTimeout(applyTheme, 0))
  document.fonts.ready.then(() => { keys.forEach((k) => k.label && paintLabel(k)); dirty = true })

  /* ---------- mirror the pressed state of the flat keyboard (physical keys, mouse, touch) ---------- */
  new MutationObserver((ms) => ms.forEach((m) => {
    const el = m.target, k = keys.find((q) => q.el === el); if (!k) return
    k.ty = el.classList.contains('dn') ? -TRAVEL : 0; dirty = true; wake()
  })).observe(kb, { subtree: true, attributes: true, attributeFilter: ['class'] })

  /* ---------- pointer: ray-pick a key, forward to the flat keyboard so every existing behaviour (typing, sound, send) is kept ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), caps = keys.map((k) => k.mesh)
  const pick = (e) => {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(caps, false)[0]; return h ? h.object.userData.k : null
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return
    const k = pick(e); if (!k) { wrap.focus({ preventScroll: true }); return }
    k.el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: e.pointerId, pointerType: e.pointerType, button: 0, clientX: e.clientX, clientY: e.clientY }))
  })
  canvas.addEventListener('pointermove', (e) => {
    const k = e.pointerType === 'touch' ? null : pick(e)
    keys.forEach((q) => { q.hov = q === k }); canvas.style.cursor = k ? 'pointer' : 'default'; wake()
  })
  canvas.addEventListener('pointerleave', () => { keys.forEach((q) => { q.hov = false }); canvas.style.cursor = 'default'; wake() })

  /* ---------- size + camera (tilt / lean come from the same CSS variables the flat board used) ---------- */
  const BW = outHW * 2 + 0.5
  let W = 0, H = 0, dirty = true
  const size = () => {
    W = wrap.clientWidth; if (!W) return; dirty = true; H = Math.round(W * 0.6)
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; canvas.style.top = (kb.offsetTop + kb.offsetHeight / 2 - H / 2) + 'px'
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); dirty = true
  }
  new ResizeObserver(size).observe(wrap); size()
  const num = (s, d) => { const v = parseFloat(s); return Number.isFinite(v) ? v : d }
  const aim = () => {
    const cs = getComputedStyle(kb), tx = num(cs.getPropertyValue('--tx'), 40), ry = num(cs.getPropertyValue('--ry'), 0), rz = num(cs.getPropertyValue('--rz'), -4)
    const el = THREE.MathUtils.degToRad(90 - tx), az = THREE.MathUtils.degToRad(ry) * 0.7
    const D = BW / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect) * 1.1
    camera.position.set(Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D, Math.cos(az) * Math.cos(el) * D)
    camera.lookAt(0, 0.55, 0.3); board.rotation.y = THREE.MathUtils.degToRad(-rz)
    return tx + '|' + ry.toFixed(2) + '|' + rz.toFixed(2) + '|' + camera.aspect.toFixed(3)
  }

  /* ---------- render loop: only while on screen ---------- */
  let running = false, onScreen = true, last = performance.now(), sig = '', idle = 0
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    let moving = false
    for (const k of keys) {
      const a = Math.min(1, dt * (k.ty < k.y ? 40 : 22)), ny = k.y + (k.ty - k.y) * a
      if (Math.abs(ny - k.y) > 0.0005) moving = true
      k.y = ny; k.group.position.y = KEY_Y + k.y
      const hv = (k.hov ? 1 : 0) - k.hover; if (Math.abs(hv) > 0.002) { k.hover += hv * Math.min(1, dt * 14); moving = true }
      const pr = Math.min(1, -k.y / TRAVEL)
      k.mat.emissive.copy(P.press).multiplyScalar(0.07 * k.hover + 0.4 * pr)
    }
    const s2 = aim(), changed = dirty || moving || s2 !== sig; sig = s2
    if (changed) { if (moving || dirty) renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); dirty = false; idle = 0 } else idle++
    if (onScreen && !document.hidden && idle < 30) requestAnimationFrame(frame); else running = false
  }
  function wake() { if (!running && onScreen && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame) } }
  wrap.addEventListener('pointermove', wake, { passive: true }); addEventListener('resize', () => { dirty = true; wake() })
  new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; wake() }, { rootMargin: '200px' }).observe(wrap)
  document.addEventListener('visibilitychange', wake)
  applyTheme(); wake()
  wrap.classList.add('gl')
})()