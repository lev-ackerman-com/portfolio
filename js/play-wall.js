import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, collection, addDoc, query, orderBy, limit, onSnapshot, serverTimestamp, getCountFromServer }
  from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyAFEilU1uXocCTHCjpGPCnIBtHgk0pO_-w',
  authDomain: 'portfolio-levy.firebaseapp.com',
  projectId: 'portfolio-levy',
  storageBucket: 'portfolio-levy.firebasestorage.app',
  messagingSenderId: '68352187877',
  appId: '1:68352187877:web:934ccb28cb85d963d9630c'
});
const db = getFirestore(app);
const col = collection(db, 'wall');

const $ = id => document.getElementById(id);
const stage = $('wlstage'), emptyEl = $('wlempty'), hintEl = $('wlhint');
const srList = $('wall'), live = $('walllive');
const nameEl = $('kbname'), who = $('kbwho'), msg = $('kbmsg'), wrap = $('kbwrap');
const searchEl = $('wlsearch'), clearEl = $('wlclear'), modeEl = $('wlmode'), countEl = $('wlcount');
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const COARSE = matchMedia('(pointer:coarse)').matches;

if (stage && nameEl) {
  /* =====================  compose  ===================== */
  try { nameEl.value = localStorage.getItem('wall-name') || ''; } catch {}
  nameEl.addEventListener('input', () => {
    who.classList.remove('bad');
    try { localStorage.setItem('wall-name', nameEl.value.trim()); } catch {}
  });
  nameEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); wrap.focus({ preventScroll: true }); } });

  let sayT;
  const say = (text, err = false) => {
    msg.textContent = text; msg.classList.toggle('err', err);
    clearTimeout(sayT); sayT = setTimeout(() => { msg.textContent = ''; }, err ? 9000 : 3500);
  };

  /* =====================  helpers  ===================== */
  const TAU = Math.PI * 2;
  const ago = ms => {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wrapTo = (d, len) => (((d + len / 2) % len) + len) % len - len / 2;      // shortest signed distance on a loop
  const root = document.documentElement;

  /* =====================  wall state (data only, no GL here)  ===================== */
  const MAX = 48;                 // newest notes in the cloud
  const SPIN = RM ? 0 : .2;       // rad/s auto-spin
  const TILT = -.28;              // the cloud leans a little toward the viewer
  const CW = 150, CH = 42;        // resting size of a tag, in px
  const EW = 300;                 // width of a tag when it is opened

  const notes = new Map();        // id -> { id, name, text, ms, pending, fresh, c }
  let order = [], cl = [];
  let total = 0, ownUntil = 0, cT = 0, docsData = [];
  const numOf = id => { const i = order.indexOf(id); return total > 0 && i >= 0 ? total - i : 0; };
  const label = id => { const k = numOf(id); return k ? '#' + k : '#…'; };
  const stamp = n => (n.pending ? 'sending…' : ago(n.ms));

  let W = 0, H = 0, ts = 1, R = 150, Rr = 200, Zd = 150, mode = 'sphere', morph = 0;
  let rotY = 0, rotX = 0, vel = 0, velX = 0, prevX = 0, goal = null, slow = 1, mx = 0, dist = 0, sVel = 0, lastSY = scrollY;
  let dragging = false, down = false, moved = false, mouseIn = false;
  let running = false, onScreen = false, last = 0, still = 0, prevRot = 0, tClock = 0;
  let openC = null, pinned = false, hovC = null, collT, ownT, query_ = '';
  let locked = false;            // touch screens: the wall is locked until the visitor taps "Tap to rotate"

  const mkChip = n => {
    const c = { n, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, px: 0, py: 0, d: .5, dm: 1, e: 0, te: 0, sp: 0, match: true, snap: !n.fresh,
      mesh: null, tex: null, cv: null, xtex: null, xcv: null, ew: EW, eh: 120, xdirty: true };
    n.c = c; return c;
  };

  /* ---- layout: sphere (Fibonacci) or ring (rows around a cylinder) ---- */
  const fib = n => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.399963;
      pts.push({ x: r * Math.cos(th), y, z: r * Math.sin(th) });
    }
    return pts.sort((a, b) => Math.abs(a.y) - Math.abs(b.y));       // newest notes sit nearest the equator
  };
  const layout = () => {
    W = stage.clientWidth || 320; H = stage.clientHeight || 420;
    const n = cl.length;
    R = Math.max(100, Math.min(W * .4, H * .42));
    ts = clamp(H / 440, 1, 1.4);                          // big screens: ring tags grow, phones stay as they are
    Rr = Math.max(110, Math.min(W * .36, H * .55, 400));
    const p = fib(n);
    const gap = clamp(H * .11, 40, 56) * ts, maxRows = Math.max(1, Math.floor((H - 90) / gap));
    const ideal = Math.max(4, Math.floor(TAU * Rr / (CW * ts * 1.08)));
    const rows = Math.min(maxRows, Math.max(1, Math.ceil(n / ideal))), per = Math.max(1, Math.ceil(n / rows));
    cl.forEach((c, i) => {
      if (mode === 'sphere') { c.tx = p[i].x * R; c.ty = p[i].y * R * .95; c.tz = p[i].z * R; }
      else { const r = i % rows, col = Math.floor(i / rows), a = (col + (r % 2) * .5) / per * TAU; c.tx = Math.sin(a) * Rr; c.tz = Math.cos(a) * Rr; c.ty = (r - (rows - 1) / 2) * gap; }
      if (c.snap) { c.x = c.tx; c.y = c.ty; c.z = c.tz; c.sp = 1; c.snap = false; }
    });
    wake();
  };
  const goTo = c => { if (c) { goal = Math.atan2(-c.tx, c.tz); wake(); } };

  /* =====================  GL layer (three.js, loaded when the wall is near the screen)  ===================== */
  let T = null, renderer, scene, camera, group, geo, blank, canvas, qA, qB, qC, eul, vY;
  let COL = { fg: '#1d1a16', mut: '#6b6355', acc: '#c2410c', hot: '#c2410c', bg: '#ece4d3' };
  const FF = '"Instrument Sans","DM Sans",system-ui,sans-serif', MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
  const S = clamp((devicePixelRatio || 1) * 1.25, 2, 3);        // texture sharpness
  const readCols = () => {
    const cs = getComputedStyle(root), g = k => cs.getPropertyValue(k).trim();
    COL = { fg: g('--fg') || COL.fg, mut: g('--mut') || COL.mut, acc: g('--acc') || COL.acc, hot: g('--hot') || COL.hot, bg: g('--bg') || COL.bg };
  };
  const trunc = (g, s, w) => { if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  const scratch = document.createElement('canvas').getContext('2d');
  const mkTex = cv => { const t = new T.CanvasTexture(cv); t.premultiplyAlpha = true; t.anisotropy = 4; return t; };

  const paintCompact = (c, force) => {
    const n = c.n, sig = label(n.id) + '|' + (n.fresh ? 1 : 0) + '|' + COL.acc + COL.fg;
    if (!force && c.sig === sig && c.tex) return;
    c.sig = sig;
    if (!c.cv) { c.cv = document.createElement('canvas'); c.cv.width = CW * S; c.cv.height = CH * S; }
    if (T && !c.tex) c.tex = mkTex(c.cv);
    const g = c.cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.cv.width, c.cv.height); g.setTransform(S, 0, 0, S, 0, 0);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = '700 15px ' + FF; const nm = trunc(g, n.name, CW - 46), w1 = g.measureText(nm).width;
    g.font = '600 10px ' + MONO; const no = label(n.id), w2 = g.measureText(no).width, x0 = (CW - (w1 + 6 + w2)) / 2;
    g.font = '700 15px ' + FF; g.fillStyle = n.fresh ? COL.hot : COL.acc; g.fillText(nm, x0, 17);
    g.font = '600 10px ' + MONO; g.fillStyle = COL.mut; g.fillText(no, x0 + w1 + 6, 17);
    g.textAlign = 'center'; g.font = '500 12px ' + FF; g.fillStyle = COL.fg; g.globalAlpha = .78;
    g.fillText(trunc(g, n.text, CW - 6), CW / 2, 35); g.globalAlpha = 1;
    if (c.tex) c.tex.needsUpdate = true;
  };
  const paintOpen = c => {                                   // the big version, painted only when a tag is first opened
    const n = c.n, PADX = 14, MW = EW - PADX * 2, lines = [];
    scratch.font = '500 16px ' + FF;
    let line = '';
    for (const w of n.text.split(/\s+/)) {
      let word = w;
      while (scratch.measureText(word).width > MW) {          // very long words are cut so they stay inside
        let k = word.length; while (k > 1 && scratch.measureText(word.slice(0, k)).width > MW) k--;
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, k)); word = word.slice(k);
      }
      const t = line ? line + ' ' + word : word;
      if (line && scratch.measureText(t).width > MW) { lines.push(line); line = word; } else line = t;
    }
    if (line) lines.push(line);
    const LH = 23, h = 16 + 26 + 8 + Math.max(1, lines.length) * LH + 10 + 14 + 14;
    if (c.xtex && c.eh !== h) { c.xtex.dispose(); c.xtex = null; if (c.mesh) c.mesh.material.uniforms.uB.value = blank; }
    c.ew = EW; c.eh = h;
    if (!c.xcv) c.xcv = document.createElement('canvas');
    c.xcv.width = EW * S; c.xcv.height = h * S;
    const g = c.xcv.getContext('2d'); g.setTransform(S, 0, 0, S, 0, 0); g.clearRect(0, 0, EW, h);
    g.textBaseline = 'alphabetic'; g.shadowColor = COL.bg; g.shadowBlur = 10;
    g.font = '700 20px ' + FF; const w1 = g.measureText(n.name).width;
    g.font = '600 12px ' + MONO; const no = label(n.id), w2 = g.measureText(no).width, x0 = (EW - (w1 + 8 + w2)) / 2;
    g.textAlign = 'left'; g.font = '700 20px ' + FF; g.fillStyle = COL.acc; g.fillText(n.name, x0, 36);
    g.font = '600 12px ' + MONO; g.fillStyle = COL.mut; g.fillText(no, x0 + w1 + 8, 36);
    g.textAlign = 'center'; g.font = '500 16px ' + FF; g.fillStyle = COL.fg;
    lines.forEach((l, i) => g.fillText(l, EW / 2, 66 + i * LH));
    g.font = '500 11px ' + FF; g.fillStyle = COL.mut; g.fillText(stamp(n), EW / 2, h - 10);
    if (T) { if (!c.xtex) { c.xtex = mkTex(c.xcv); if (c.mesh) c.mesh.material.uniforms.uB.value = c.xtex; } c.xtex.needsUpdate = true; }
    c.xdirty = false;
  };

  const VS = `uniform float uBend,uDist,uT; uniform vec2 uSize; varying vec2 vUv;
  void main(){ vUv=uv; vec3 p=position; float x=p.x*uSize.x;
    p.z -= x*x*uBend;
    p.y += p.x*uDist*.8;
    p.z += sin(p.x*6.+uT*7.)*abs(uDist)*9.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
  const FS = `uniform sampler2D uA,uB; uniform float uMix,uAlpha; varying vec2 vUv;
  void main(){ vec4 c=mix(texture2D(uA,vUv),texture2D(uB,vUv),uMix); gl_FragColor=c*uAlpha; }`;

  const attach = c => {
    if (!T || c.mesh) return;
    paintCompact(c);
    const mat = new T.ShaderMaterial({
      uniforms: { uA: { value: c.tex }, uB: { value: c.xtex || blank }, uMix: { value: 0 }, uAlpha: { value: 0 }, uBend: { value: 0 }, uDist: { value: 0 }, uT: { value: 0 }, uSize: { value: new T.Vector2(CW, CH) } },
      vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: T.DoubleSide
    });
    mat.premultipliedAlpha = true;
    c.mesh = new T.Mesh(geo, mat); c.mesh.frustumCulled = false; c.mesh.userData.c = c; c.mesh.scale.set(.01, .01, 1);
    group.add(c.mesh);
  };
  const detach = c => {
    if (c.mesh) { group.remove(c.mesh); c.mesh.material.dispose(); c.mesh = null; }
    if (c.tex) c.tex.dispose(); if (c.xtex) c.xtex.dispose();
  };
  const repaintAll = () => { readCols(); cl.forEach(c => { c.xdirty = true; if (c.cv) paintCompact(c, true); if (c === openC) paintOpen(c); }); wake(); };

  const sizeGL = () => {
    if (!T) return;
    W = stage.clientWidth || W; H = stage.clientHeight || H;
    renderer.setSize(W, H, false);
    const D = 1000; camera.position.z = D; camera.aspect = W / H; camera.fov = 2 * Math.atan(H / 2 / D) * 180 / Math.PI; camera.updateProjectionMatrix();
  };

  let glStarted = false;
  const startGL = async () => {
    if (glStarted) return; glStarted = true;
    let lib, rd;
    try {
      lib = await import('three');
      rd = new lib.WebGLRenderer({ antialias: false, alpha: true, powerPreference: COARSE ? 'default' : 'high-performance' });
    } catch (e) { stage.classList.add('nogl'); srList.classList.add('show'); hintEl.hidden = true; return; }
    T = lib; renderer = rd;
    canvas = renderer.domElement; canvas.className = 'wl-gl'; canvas.setAttribute('aria-hidden', 'true');
    stage.prepend(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setClearColor(0, 0);
    scene = new T.Scene(); camera = new T.PerspectiveCamera(30, 1, 10, 4000); group = new T.Group(); scene.add(group);
    geo = new T.PlaneGeometry(1, 1, 10, 1);
    blank = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
    qA = new T.Quaternion(); qB = new T.Quaternion(); qC = new T.Quaternion(); eul = new T.Euler(); vY = new T.Vector3(0, 1, 0);
    readCols(); sizeGL(); cl.forEach(attach);
    document.fonts.ready.then(repaintAll);
    layout(); wake();
  };
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); startGL(); } }, { rootMargin: '1200px' }).observe(stage);

  /* ---- open / close one tag ---- */
  const expand = (c, pin) => {
    if (!c) return;
    clearTimeout(collT);
    if (openC && openC !== c) openC.te = 0;
    if (c.xdirty) paintOpen(c);
    if (openC !== c) pinned = !!pin; else if (pin) pinned = true;
    openC = c; c.te = 1; hintEl.classList.add('off'); wake();
  };
  const collapse = () => { clearTimeout(collT); if (openC) openC.te = 0; openC = null; pinned = false; wake(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && openC) collapse(); });

  /* ---- search: name, #number, or message text ---- */
  const isMatch = (n, q) => {
    if (!q) return true;
    const k = numOf(n.id);
    return n.name.toLowerCase().includes(q) || n.text.toLowerCase().includes(q) ||
      (/^\d+$/.test(q) && String(k) === q) || (q.length >= 4 && n.id.toLowerCase().startsWith(q));
  };
  const applySearch = jump => {
    const q = query_.trim().toLowerCase().replace(/^#(?=\d)/, '');
    const hits = [];
    cl.forEach(c => { c.match = isMatch(c.n, q); if (q && c.match) hits.push(c); });
    if (clearEl) clearEl.hidden = !query_;
    if (countEl) countEl.textContent = q ? (hits.length ? hits.length + (hits.length === 1 ? ' note found' : ' notes found') : 'No notes found') : '';
    if (jump && q && hits.length) {
      hits.sort((a, b) => b.d - a.d); goTo(hits[0]);
      if (hits.length === 1) expand(hits[0], true); else if (openC) collapse();
    }
    wake();
  };
  let searchT;
  if (searchEl) {
    searchEl.addEventListener('input', () => { query_ = searchEl.value; clearTimeout(searchT); searchT = setTimeout(() => applySearch(true), 140); });
    searchEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); const h = cl.filter(c => c.match).sort((a, b) => b.d - a.d)[0]; if (h && query_.trim()) { goTo(h); expand(h, true); } searchEl.blur(); }
      if (e.key === 'Escape') { searchEl.value = ''; query_ = ''; applySearch(false); }
    });
  }
  if (clearEl) clearEl.addEventListener('click', () => { searchEl.value = ''; query_ = ''; applySearch(false); searchEl.focus({ preventScroll: true }); });
  if (modeEl) modeEl.addEventListener('click', e => {
    const b = e.target.closest('[data-mode]'); if (!b || b.dataset.mode === mode) return;
    mode = b.dataset.mode;
    modeEl.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b));
    layout();
  });

  /* ---- sr list, numbers, count ---- */
  const renderSr = () => srList.replaceChildren(...docsData.map(d => mk('li', null, label(d.id) + ' ' + d.name + ': ' + d.text)));
  const refreshNums = () => { notes.forEach(n => { n.c.xdirty = true; if (n.c.cv) paintCompact(n.c); if (n.c === openC) paintOpen(n.c); }); renderSr(); if (query_) applySearch(false); };
  const syncCount = () => {                                   // exact total from the server (one cheap aggregate read)
    clearTimeout(cT);
    cT = setTimeout(() => {
      getCountFromServer(col)
        .then(s => { total = s.data().count + [...notes.values()].filter(n => n.pending).length; refreshNums(); })
        .catch(() => { if (!total) { total = order.length; refreshNums(); } });
    }, 250);
  };
  const hintDefault = hintEl.textContent; let hintT;
  const showHint = text => {
    hintEl.textContent = text; hintEl.classList.remove('off');
    clearTimeout(hintT); hintT = setTimeout(() => { hintEl.textContent = hintDefault; hintEl.classList.add('off'); }, 7000);
  };
  setTimeout(() => hintEl.classList.add('off'), 12000);

  /* =====================  render loop  ===================== */
  const frame = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; tClock += dt;
    slow += (((dragging || openC || hovC) ? 0 : 1) - slow) * Math.min(1, dt * 4);
    const sy = scrollY; sVel += (((sy - lastSY) / Math.max(dt, .001)) - sVel) * Math.min(1, dt * 12); lastSY = sy;
    const dTarget = (RM || locked) ? 0 : clamp(sVel / 2600 + (dragging ? vel * .12 : 0), -1, 1);       // page scroll / drag speed bends the text a little
    dist += (dTarget - dist) * Math.min(1, dt * 7);
    if (!dragging) {
      const mouseSpin = mouseIn && !openC && !hovC && !COARSE ? mx * .45 : 0;                // like TagCloud: the cursor steers the spin
      rotY += (SPIN * slow + mouseSpin * slow + vel) * dt; vel *= Math.exp(-dt * 3); if (Math.abs(vel) < .01) vel = 0;
      rotX = clamp(rotX + velX * dt, -1.15, 1.15); velX *= Math.exp(-dt * 3); if (Math.abs(velX) < .01) velX = 0;
      if (goal != null) { const d = wrapTo(goal - rotY, TAU); rotY += d * Math.min(1, dt * 5); if (Math.abs(d) < .003) goal = null; }
    }
    let moving = Math.abs(rotY - prevRot) > 1e-4 || Math.abs(rotX - prevX) > 1e-4 || Math.abs(dist) > .01 || Math.abs(sVel) > 20; prevRot = rotY; prevX = rotX;
    const tm = mode === 'ring' ? 1 : 0; if (Math.abs(tm - morph) > .002) { morph += (tm - morph) * Math.min(1, dt * 5); moving = true; } else morph = tm;
    const cY = Math.cos(rotY), sYY = Math.sin(rotY), tl = TILT + rotX, cX = Math.cos(tl), sX = Math.sin(tl);
    eul.set(tl, rotY, 0, 'XYZ'); group.quaternion.setFromEuler(eul); qB.copy(group.quaternion).invert();     // qB: undo the group spin, so a tag faces the screen
    const k = RM ? 1 : Math.min(1, dt * 5), kd = Math.min(1, dt * 8), ke = Math.min(1, dt * 11);
    Zd = R + (Rr - R) * morph; const bend = morph / (2 * Rr), cx = W / 2, cy = H / 2, q = !!query_;
    for (let i = 0; i < cl.length; i++) {
      const c = cl[i], m = c.mesh; if (!m) continue;
      const ex = c.tx - c.x, ey = c.ty - c.y, ez = c.tz - c.z;
      if (Math.abs(ex) + Math.abs(ey) + Math.abs(ez) > .3) { c.x += ex * k; c.y += ey * k; c.z += ez * k; moving = true; } else { c.x = c.tx; c.y = c.ty; c.z = c.tz; }
      if (c.sp < .999) { c.sp += (1 - c.sp) * Math.min(1, dt * 4); moving = true; } else c.sp = 1;
      if (Math.abs(c.te - c.e) > .003) { c.e += (c.te - c.e) * ke; moving = true; } else c.e = c.te;
      const x1 = c.x * cY + c.z * sYY, z1 = c.z * cY - c.x * sYY;
      const y2 = c.y * cX + z1 * sX, z2 = z1 * cX - c.y * sX;       // same rotation three.js applies to the group (its y points up, ours down)
      const d = clamp((z2 / Zd + 1) / 2, 0, 1);
      const tdm = !c.match ? .09 : (openC && c !== openC ? .22 : (c.n.pending ? .6 : 1));
      if (Math.abs(tdm - c.dm) > .005) { c.dm += (tdm - c.dm) * kd; moving = true; } else c.dm = tdm;
      c.d = d; c.px = cx + x1; c.py = cy + y2;
      const ease = c.e * c.e * (3 - 2 * c.e);
      let a = (.2 + .8 * Math.pow(d, 1.15)) * c.dm; a += (1 - a) * ease;
      const w = CW + (c.ew - CW) * ease, h = CH + (c.eh - CH) * ease, sc = c.sp * (1 + (q && c.match ? .1 : 0)) * (.9 + .1 * d) * ((1 + (ts - 1) * morph) * (1 - ease) + ease);
      m.position.set(c.x, -c.y, c.z);                                               // screen y points down, three's y points up
      m.scale.set(w * sc, h * sc, 1);
      // facing: tag cloud = flat to the screen, ring = outward from the ring, an opened tag = always flat to the screen
      qA.setFromAxisAngle(vY, Math.atan2(c.x, c.z)); qC.copy(qB).slerp(qA, morph); if (ease > 0) qC.slerp(qB, ease); m.quaternion.copy(qC);
      const u = m.material.uniforms;
      u.uAlpha.value = a; u.uBend.value = bend * (1 - ease); u.uDist.value = dist * (1 - ease); u.uT.value = tClock; u.uSize.value.set(w * sc, h * sc);
      u.uMix.value = clamp((ease - .15) / .45, 0, 1); u.uA.value = c.tex;
      const top = ease > .02; if (m.renderOrder !== (top ? 10 : 0)) { m.renderOrder = top ? 10 : 0; m.material.depthTest = !top; }
    }
    renderer.render(scene, camera);
    still = moving || dragging ? 0 : still + 1;
    if (onScreen && !document.hidden && (still < 20 || SPIN * slow > .004)) requestAnimationFrame(frame); else running = false;
  };
  function wake() { still = 0; if (T && !running && onScreen && !document.hidden && cl.length) { running = true; last = performance.now(); lastSY = scrollY; sVel = 0; requestAnimationFrame(frame); } }
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; if (!onScreen && touchMode() && !locked) setLocked(true); wake(); }, { rootMargin: '150px' }).observe(stage);
  document.addEventListener('visibilitychange', () => wake());
  let rz;
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(stage.clientWidth - W) > 1 || Math.abs(stage.clientHeight - H) > 1) { sizeGL(); layout(); } }, 100); }).observe(stage);
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => setTimeout(repaintAll, 0));
  new MutationObserver(repaintAll).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* =====================  pointer  =====================
     mouse: point at a tag and it opens, move away and it closes (a click keeps it open). touch: tap a tag to open it, tap outside to close.
     drag in any direction to spin with inertia. */
  let ray, ndc;
  const pick = e => {
    if (!T || !canvas) return null;
    if (!ray) { ray = new T.Raycaster(); ndc = new T.Vector2(); }
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const list = []; for (const c of cl) if (c.mesh && (c.d > .32 || c === openC)) list.push(c.mesh);
    const hit = ray.intersectObjects(list, false);
    if (!hit.length) return null;
    return hit.some(h => h.object.userData.c === openC) ? openC : hit[0].object.userData.c;
  };
  let px0 = 0, py0 = 0, lt = 0, hoverEv = null, hoverBusy = false;
  stage.addEventListener('pointerdown', e => {
    if (e.button > 0 || (e.target.closest && e.target.closest('.wl-ctl'))) return;
    down = true; moved = false; px0 = e.clientX; py0 = e.clientY; lt = performance.now();
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { const r = stage.getBoundingClientRect(); mouseIn = true; mx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1); }
    if (locked) { if (down && (Math.abs(e.clientX - px0) > 6 || Math.abs(e.clientY - py0) > 6)) moved = true; return; }   // locked: the page scrolls, the wall ignores the finger
    if (down) {
      const dx = e.clientX - px0, dy = e.clientY - py0;
      if (!moved) { if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return; moved = true; dragging = true; goal = null; hintEl.classList.add('off'); try { stage.setPointerCapture(e.pointerId); } catch {} }
      const now = performance.now(), dts = Math.max(.008, (now - lt) / 1000);
      px0 = e.clientX; py0 = e.clientY; lt = now;
      const dr = dx / Math.max(R, 90), dq = dy / Math.max(R, 90);
      rotY += dr; vel = clamp(vel * .5 + (dr / dts) * .5, -7, 7);
      rotX = clamp(rotX + dq, -1.15, 1.15); velX = clamp(velX * .5 + (dq / dts) * .5, -7, 7); wake();
      return;
    }
    if (e.pointerType !== 'mouse') return;
    hoverEv = e; if (hoverBusy) return; hoverBusy = true;
    requestAnimationFrame(() => {
      hoverBusy = false; if (down || !hoverEv) return;
      const c = pick(hoverEv);
      stage.style.cursor = c ? 'pointer' : '';
      if (c !== hovC) {
        hovC = c; clearTimeout(collT);
        if (c) expand(c, false); else if (!pinned) collT = setTimeout(collapse, 150);
        wake();
      }
    });
  });
  stage.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; hoverEv = null; mouseIn = false; hovC = null; stage.style.cursor = ''; if (!pinned) collT = setTimeout(collapse, 150); wake(); });
  const up = e => {
    const wasDown = down; down = false; dragging = false;
    if (locked) { if (wasDown && !moved && e.type === 'pointerup' && openC) collapse(); moved = false; return; }
    if (wasDown && !moved && e.type === 'pointerup') {
      const c = pick(e);
      if (c) { if (openC === c && pinned) collapse(); else expand(c, true); } else collapse();
    }
    moved = false; wake();
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);

  /* =====================  touch lock: "Tap to rotate" / "Cancel"  =====================
     On phones and tablets a full-size WebGL wall under the finger steals the page scroll and fires its animation by accident.
     So it starts locked (the page scrolls normally). "Tap to rotate" unlocks drag + tap-to-open, "Cancel" (or leaving the wall) locks it again. Mouse users are never locked. */
  const rotBtn = $('wlrot'), cancelBtn = $('wlcancel');
  const touchMode = () => !!(rotBtn && cancelBtn) && matchMedia('(pointer:coarse)').matches;
  const ACTIVE_HINT = 'Drag to spin. Tap a note to open it. Press Cancel to scroll the page again.';
  function setLocked(on) {
    locked = on && touchMode();
    stage.dataset.state = locked ? 'locked' : 'active';
    if (rotBtn) rotBtn.setAttribute('aria-pressed', String(!locked));
    if (locked) {
      down = false; dragging = false; moved = false; vel = 0; velX = 0; goal = null;
      if (openC) collapse();
      hintEl.classList.add('off');
    } else if (touchMode()) showHint(ACTIVE_HINT);
    wake();
  }
  const applyMode = () => {
    if (touchMode()) { stage.dataset.lock = '1'; if (!locked) setLocked(true); else stage.dataset.state = 'locked'; stage.setAttribute('aria-label', 'Visitor notes cloud. Press Tap to rotate to spin it.'); }
    else { locked = false; delete stage.dataset.lock; delete stage.dataset.state; stage.setAttribute('aria-label', 'Visitor notes cloud. Drag to spin.'); wake(); }
  };
  if (rotBtn) rotBtn.addEventListener('click', () => setLocked(false));
  if (cancelBtn) cancelBtn.addEventListener('click', () => setLocked(true));
  matchMedia('(pointer:coarse)').addEventListener('change', applyMode);
  applyMode();

  /* =====================  live read  ===================== */
  let seeded = false;
  onSnapshot(query(col, orderBy('t', 'desc'), limit(MAX)), { includeMetadataChanges: true }, snap => {
    const fromServer = !snap.metadata.fromCache;
    if (fromServer) { live.textContent = 'Live'; live.classList.add('on'); }
    let changed = false;
    const ids = new Set(snap.docs.map(d => d.id));
    [...notes.keys()].forEach(id => {
      if (!ids.has(id)) { const n = notes.get(id); if (openC === n.c) collapse(); detach(n.c); notes.delete(id); changed = true; }
    });
    snap.docs.forEach(doc => {
      const d = doc.data({ serverTimestamps: 'estimate' }), pending = doc.metadata.hasPendingWrites;
      const ms = d.t && d.t.toMillis ? d.t.toMillis() : Date.now();
      let n = notes.get(doc.id);
      if (!n) {
        const mine = seeded && pending && Date.now() < ownUntil;
        n = { id: doc.id, name: String(d.name || 'anon'), text: String(d.text || ''), ms, pending, fresh: seeded, c: null };
        mkChip(n); notes.set(doc.id, n); changed = true;
        if (seeded) {
          if (total > 0) total += 1;
          if (mine) setTimeout(() => {                         // show the visitor their own note after the page has scrolled to the wall
            goTo(n.c); expand(n.c, true); clearTimeout(ownT);
            ownT = setTimeout(() => { if (openC === n.c && pinned) collapse(); }, 4500);
          }, 700);
          setTimeout(() => { n.fresh = false; if (n.c.cv) paintCompact(n.c); wake(); }, 6000);
        }
      } else if (n.pending !== pending || n.ms !== ms) { n.pending = pending; n.ms = ms; n.c.xdirty = true; }
    });
    const next = snap.docs.map(d => d.id);
    if (changed || next.join() !== order.join()) { order = next; cl = order.map(id => notes.get(id).c); cl.forEach(attach); layout(); }
    emptyEl.hidden = !(fromServer && order.length === 0);
    docsData = snap.docs.map(d => { const x = d.data(); return { id: d.id, name: String(x.name || 'anon'), text: String(x.text || '') }; });
    refreshNums();
    if (fromServer && (changed || !total)) syncCount();
    if (fromServer) seeded = true;
    wake();
  }, err => {
    console.error('wall read failed', err);
    live.textContent = 'Offline'; live.classList.remove('on');
  });

  /* =====================  write  ===================== */
  let lastSend = 0;
  addEventListener('kbempty', () => say('Type a message on the keyboard first.', true));
  addEventListener('kbsubmit', e => {
    const name = nameEl.value.trim();
    if (!name) {                                   // keep the typed text, ask for a name
      e.preventDefault();
      who.classList.remove('bad'); void who.offsetWidth; who.classList.add('bad');
      nameEl.focus();
      say('Add your name first, so people know who left it.', true);
      return;
    }
    if (Date.now() - lastSend < 4000) {
      e.preventDefault();
      say('Easy there. Give it a few seconds before the next one.', true);
      return;
    }
    lastSend = Date.now(); ownUntil = Date.now() + 6000;
    const text = String(e.detail).slice(0, 80);
    const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur();     // closes the phone keyboard
    if (searchEl && query_) { searchEl.value = ''; query_ = ''; applySearch(false); }       // so the new note is not dimmed
    stage.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });            // take the visitor to the wall
    addDoc(col, { name: name.slice(0, 20), text, t: serverTimestamp() })
      .then(ref => {
        say('Posted. Your ticket is on the wall for everyone.');
        setTimeout(() => showHint(numOf(ref.id) ? 'Posted! Your ticket is ' + label(ref.id) : 'Posted!'), 900);
      })
      .catch(err => {
        console.error('wall write failed', err);
        wrap.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });          // back to the keyboard, the text is returned there
        dispatchEvent(new CustomEvent('kbrestore', { detail: text }));   // give the text back
        lastSend = 0;
        say(err.code === 'permission-denied'
          ? 'Firestore rejected it. Publish the latest Rules in the Firebase console, then try again.'
          : 'Could not post that one (' + (err.code || 'error') + '). Your text is back in the box.', true);
      });
  });
}