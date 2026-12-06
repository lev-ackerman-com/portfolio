import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, collection, addDoc, query, orderBy, limit, onSnapshot, serverTimestamp }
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
const stage = $('wlstage'), orbit = $('wlorbit'), emptyEl = $('wlempty'), hintEl = $('wlhint');
const srList = $('wall'), live = $('walllive');
const nameEl = $('kbname'), who = $('kbwho'), msg = $('kbmsg'), wrap = $('kbwrap');
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;

if (stage && orbit && nameEl) {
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
  const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const ago = ms => {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const wrapDeg = d => ((d + 540) % 360) - 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* =====================  3D orbit  ===================== */
  const ROWS = 3, PER = 8;
  const ROW_Y = [0, -1, 1];                 // middle ring holds the newest notes
  const ROW_SPEED = RM ? [0, 0, 0] : [15, -10, 7];   // deg/s, rings counter-rotate
  const ROW_OP = [1, .78, .78];
  const ringRot = [0, 110, 230];
  const guides = [0, 1, 2].map(() => { const g = mk('div', 'wl-guide'); orbit.append(g); return g; });

  const items = [];              // everything on screen (including ones flying away)
  const byId = new Map();
  let pw = 270, R = 380, rowGap = 165;
  let slow = 1, boost = 0, snapUntil = 0;
  let dragging = false, tiltX = 0, tiltY = 0, tX = 0, tY = 0, running = false, onScreen = false, last = 0;

  const measure = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    pw = clamp(w * .25, 180, 280);
    R = pw * 1.18;
    rowGap = Math.min(pw * .62, (h - 190) / 2);
    stage.style.setProperty('--pw', pw + 'px');
    guides.forEach(g => { g.style.width = g.style.height = (R * 2) + 'px'; });
  };
  new ResizeObserver(measure).observe(stage); measure();

  const relayout = order => {
    for (let r = 0; r < ROWS; r++) {
      const ids = order.slice(r * PER, (r + 1) * PER), step = 360 / Math.max(ids.length, 6);
      ids.forEach((id, j) => {
        const it = byId.get(id); if (!it) return;
        if (it.row !== r) {                  // changing rings: keep the absolute angle so it glides, no jump
          if (it.row != null) it.a += ringRot[it.row] - ringRot[r];
          it.row = r;
        }
        it.ta = j * step;
      });
    }
  };

  const addItem = (doc, idx, fresh, now) => {
    const d = doc.data({ serverTimestamps: 'estimate' });
    const name = String(d.name || 'anon'), text = String(d.text || '');
    const ms = d.t && d.t.toMillis ? d.t.toMillis() : Date.now();
    const plate = mk('div', 'wl-plate'), card = mk('div', 'wl-card');
    plate.style.setProperty('--h', hash(name) % 360);
    const head = mk('div', 'wl-head'), when = mk('span', 'wl-when');
    head.append(mk('span', 'wl-tag', name), when);
    card.append(head, mk('p', 'wl-text', text));    // textContent only: safe from XSS
    plate.append(card); orbit.append(plate);
    const it = {
      id: doc.id, el: plate, when, ms, row: null, a: 0, ta: 0, ry: 0, h: 0, hover: false,
      enter: RM ? 0 : 1, t0: now + (fresh ? 0 : 250 + idx * 90), leave: -1,
      ph: Math.random() * 6.28, tilt: (hash(doc.id) % 9 - 4) * .8, flip: Math.random() < .5 ? -1 : 1
    };
    plate.addEventListener('pointerenter', () => { it.hover = true; plate.classList.add('hov'); });
    plate.addEventListener('pointerleave', () => { it.hover = false; plate.classList.remove('hov'); });
    if (fresh) { plate.classList.add('fresh'); setTimeout(() => plate.classList.remove('fresh'), 5000); }
    setPending(it, doc.metadata.hasPendingWrites);
    items.push(it); byId.set(doc.id, it);
    return it;
  };
  const setPending = (it, pending, ms) => {
    it.el.classList.toggle('pending', pending);
    if (ms) it.ms = ms;
    it.when.textContent = pending ? 'sending…' : ago(it.ms);
  };

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const hovering = items.some(i => i.hover);
    slow += ((dragging ? 0 : hovering ? .12 : 1) - slow) * Math.min(1, dt * 4);
    boost *= Math.exp(-dt * 1.8);
    for (let r = 0; r < ROWS; r++) ringRot[r] += (ROW_SPEED[r] * slow + boost) * dt;
    if (snapUntil > now) ringRot[0] += wrapDeg(0 - ringRot[0]) * Math.min(1, dt * 3);   // bring the newest note to the front
    tiltX += (tX - tiltX) * Math.min(1, dt * 4); tiltY += (tY - tiltY) * Math.min(1, dt * 4);
    orbit.style.transform = `rotateX(${(-9 + tiltX).toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;

    guides.forEach((g, r) => {
      g.style.transform = `translate3d(0,${(ROW_Y[r] * rowGap).toFixed(1)}px,0) rotateX(90deg) rotate(${ringRot[r].toFixed(2)}deg) translate(-50%,-50%)`;
    });

    const t = now / 1000;
    for (let k = items.length - 1; k >= 0; k--) {
      const it = items[k];
      if (it.row == null) continue;
      if (it.leave >= 0) it.leave += dt;
      if (it.leave > 1) { it.el.remove(); items.splice(k, 1); continue; }
      it.a += wrapDeg(it.ta - it.a) * Math.min(1, dt * 3.2);
      it.ry += (ROW_Y[it.row] - it.ry) * Math.min(1, dt * 3);
      if (now >= it.t0) it.enter += (0 - it.enter) * Math.min(1, dt * 2.8);
      it.h += ((it.hover ? 1 : 0) - it.h) * Math.min(1, dt * 10);

      const deg = ringRot[it.row] + it.a, c = Math.cos(deg * Math.PI / 180);
      const e = it.enter, e2 = e * e;
      const bob = RM ? 0 : Math.sin(t * .9 + it.ph) * 7;
      let y = it.ry * rowGap + bob - 520 * e2;
      let rr = R * (1 + .65 * e) + it.h * 70;
      let rz = it.tilt + (RM ? 0 : Math.sin(t * .6 + it.ph * 2) * 1.6);
      let sc = (1 + .06 * it.h) * (1 - .25 * e);
      let op = clamp((c + .3) / .9, 0, 1) * ROW_OP[it.row] * (1 - clamp(e * 1.4, 0, 1));
      if (it.leave >= 0) { y += it.leave * it.leave * 900; rz += it.leave * 160 * it.flip; op *= 1 - it.leave; }
      const s = it.el.style;
      s.transform = `translate3d(0,${y.toFixed(1)}px,0) rotateY(${deg.toFixed(2)}deg) translateZ(${rr.toFixed(1)}px) rotateX(${(e * 220 * it.flip).toFixed(1)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${sc.toFixed(3)}) translate(-50%,-50%)`;
      s.opacity = op.toFixed(3);
      s.visibility = op < .02 ? 'hidden' : 'visible';
      s.pointerEvents = c > .35 && it.leave < 0 ? 'auto' : 'none';
    }
    if (onScreen && !document.hidden) requestAnimationFrame(frame); else running = false;
  }
  const wake = () => { if (!running && onScreen) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; wake(); }, { rootMargin: '150px' }).observe(stage);
  document.addEventListener('visibilitychange', wake);

  /* drag to spin (with inertia) + the whole orbit leans toward the cursor */
  let px = 0, moved = false, lt = 0;
  const hideHint = () => hintEl.classList.add('off');
  setTimeout(hideHint, 12000);
  stage.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    dragging = true; moved = false; px = e.clientX; lt = performance.now(); stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'touch') {
      const r = stage.getBoundingClientRect();
      tY = ((e.clientX - r.left) / r.width - .5) * 10; tX = ((e.clientY - r.top) / r.height - .5) * -6;
    }
    if (!dragging) return;
    const dx = e.clientX - px;
    if (!moved && Math.abs(dx) < 4) return;
    moved = true; hideHint();
    const now = performance.now(), d = dx * .3, dts = Math.max(.008, (now - lt) / 1000);
    px = e.clientX; lt = now;
    for (let r = 0; r < ROWS; r++) ringRot[r] += d;
    boost = clamp(boost * .5 + (d / dts) * .5, -420, 420);
  });
  const up = () => { dragging = false; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', () => { tX = tY = 0; });

  /* =====================  live read  ===================== */
  let seeded = false;
  onSnapshot(query(col, orderBy('t', 'desc'), limit(ROWS * PER)), { includeMetadataChanges: true }, snap => {
    const fromServer = !snap.metadata.fromCache, now = performance.now();
    if (fromServer) { live.textContent = 'Live'; live.classList.add('on'); }
    snap.docChanges().forEach(ch => {
      const id = ch.doc.id, pending = ch.doc.metadata.hasPendingWrites;
      if (ch.type === 'removed') {
        const it = byId.get(id); byId.delete(id);
        if (it) { if (pending && !RM) { it.leave = 0; it.el.classList.remove('hov'); it.hover = false; } else { it.el.remove(); items.splice(items.indexOf(it), 1); } }
        return;
      }
      if (ch.type === 'modified') {
        const it = byId.get(id);
        if (it) setPending(it, pending, ch.doc.data().t?.toMillis?.());
        return;
      }
      if (byId.has(id)) return;
      const fresh = seeded;
      addItem(ch.doc, ch.newIndex, fresh, now);
      if (fresh) snapUntil = now + 1800;
    });
    const order = snap.docs.map(d => d.id).filter(id => byId.has(id));
    relayout(order);
    emptyEl.hidden = !(fromServer && order.length === 0);
    srList.replaceChildren(...snap.docs.map(d => { const x = d.data(); return mk('li', null, (x.name || 'anon') + ': ' + (x.text || '')); }));
    if (fromServer) seeded = true;
    wake();
  }, err => {
    console.error('wall read failed', err);
    live.textContent = 'Offline'; live.classList.remove('on');
  });
  setInterval(() => items.forEach(it => { if (!it.el.classList.contains('pending')) it.when.textContent = ago(it.ms); }), 30000);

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
    lastSend = Date.now();
    const text = String(e.detail).slice(0, 80);
    addDoc(col, { name: name.slice(0, 20), text, t: serverTimestamp() })
      .then(() => say('Posted. It is in orbit for everyone.'))
      .catch(err => {
        console.error('wall write failed', err);
        dispatchEvent(new CustomEvent('kbrestore', { detail: text }));   // give the text back
        lastSend = 0;
        say(err.code === 'permission-denied'
          ? 'Firestore rejected it. Publish the latest Rules in the Firebase console, then try again.'
          : 'Could not post that one (' + (err.code || 'error') + '). Your text is back in the box.', true);
      });
  });
}