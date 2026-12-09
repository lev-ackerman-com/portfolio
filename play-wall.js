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
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wrapTo = (d, len) => (((d + len / 2) % len) + len) % len - len / 2;      // shortest signed distance on a loop

  /* =====================  ticket wall  =====================
     Two lanes of tickets drifting in opposite directions. Swipe / drag to move both (with inertia),
     hover slows the drift. Each lane is one flex track that loops by repeating its tickets. */
  const MAX = 24;
  const lanes = [0, 1].map(i => {
    const lane = mk('div', 'wl-lane'), track = mk('div', 'wl-track');
    lane.append(track); orbit.append(lane);
    return { track, x: 0, seq: 0, dir: i ? -1 : 1, speed: RM ? 0 : (i ? 16 : 24), par: i ? .85 : 1, ids: [] };
  });

  const notes = new Map();       // id -> { id, name, text, ms, pending, fresh, els[] }
  let order = [];                // ids, newest first
  let lastW = 0, snapUntil = 0, snapWant = 0;
  let total = 0, ownUntil = 0, cT = 0, docsData = [];     // total = how many notes exist, so the newest is #total and the first ever is #1
  const numOf = id => { const i = order.indexOf(id); return total > 0 && i >= 0 ? total - i : 0; };
  const label = id => { const k = numOf(id); return k ? '#' + k : '#…'; };
  let slow = 1, vel = 0, dragging = false, hov = false, running = false, onScreen = false, last = 0;

  const stamp = n => (n.pending ? 'sending…' : ago(n.ms));
  const refresh = n => n.els.forEach(el => {
    el.classList.toggle('pending', !!n.pending);
    el.querySelector('.wl-when').textContent = stamp(n);
  });

  const ticket = (n, clone) => {
    const el = mk('article', 'wl-tk');
    el.style.setProperty('--h', hash(n.name) % 360);
    el.style.setProperty('--bc', (2 + hash(n.id) % 3) + 'px');
    el.style.setProperty('--tilt', ((hash(n.id) % 7) - 3) * .45 + 'deg');
    const stub = mk('div', 'wl-stub'); stub.append(mk('span', 'wl-no', label(n.id)));
    const body = mk('div', 'wl-body'), top = mk('div', 'wl-top');
    top.append(mk('span', 'wl-tag', n.name), mk('span', 'wl-when', stamp(n)));
    body.append(top, mk('p', 'wl-text', n.text), mk('div', 'wl-bc'));   // textContent only: safe from XSS
    el.append(stub, body);
    if (n.pending) el.classList.add('pending');
    if (n.fresh) el.classList.add('fresh');
    if (n.fresh && performance.now() < n.enterUntil) { el.classList.add('enter'); el.style.setProperty('--ed', n.delay + 'ms'); }   // flies in (after the page has scrolled to the wall for your own note)
    if (clone) el.setAttribute('aria-hidden', 'true');
    return el;
  };

  const rebuild = () => {
    const w = stage.clientWidth || 1000; lastW = w;
    notes.forEach(n => { n.els = []; });
    lanes.forEach((l, li) => {
      l.track.replaceChildren();
      l.ids = order.filter((_, i) => i % 2 === li);          // newest goes to lane 1, then they alternate
      if (!l.ids.length) { l.seq = 0; return; }
      const add = clone => l.ids.forEach(id => { const n = notes.get(id), el = ticket(n, clone); n.els.push(el); l.track.append(el); });
      add(false);
      const lastEl = l.track.lastElementChild, gap = parseFloat(getComputedStyle(l.track).columnGap) || 16;
      l.seq = lastEl.offsetLeft + lastEl.offsetWidth + gap;   // one full loop, including the gap after the last ticket
      for (let c = Math.ceil(w / l.seq) + 1; c > 0; c--) add(true);
    });
    const first = lanes[0].track.firstElementChild;
    if (first) snapWant = first.offsetLeft + first.offsetWidth / 2 - w / 2;
  };

  const renderSr = () => srList.replaceChildren(...docsData.map(d => mk('li', null, label(d.id) + ' ' + d.name + ': ' + d.text)));
  const refreshNums = () => {
    notes.forEach(n => n.els.forEach(el => { const s = el.querySelector('.wl-no'); if (s) s.textContent = label(n.id); }));
    renderSr();
  };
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

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    slow += ((dragging ? 0 : hov ? .15 : 1) - slow) * Math.min(1, dt * 5);
    vel *= Math.exp(-dt * 2.6); if (Math.abs(vel) < 1) vel = 0;
    lanes.forEach((l, i) => {
      if (!l.seq) return;
      l.x += l.dir * l.speed * slow * dt - (dragging ? 0 : vel * l.par * dt);
      if (i === 0 && snapUntil > now) l.x += wrapTo(snapWant - l.x, l.seq) * Math.min(1, dt * 3);   // bring the newest ticket to the middle
      const off = ((l.x % l.seq) + l.seq) % l.seq;
      l.track.style.transform = `translate3d(${(-off).toFixed(1)}px,0,0)`;
    });
    if (onScreen && !document.hidden) requestAnimationFrame(frame); else running = false;
  }
  const wake = () => { if (!running && onScreen) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; wake(); }, { rootMargin: '150px' }).observe(stage);
  document.addEventListener('visibilitychange', wake);

  let rz;
  new ResizeObserver(() => {
    clearTimeout(rz);
    rz = setTimeout(() => { if (Math.abs(stage.clientWidth - lastW) > 1 && notes.size) rebuild(); }, 140);   // width only: phone URL bars change the height while scrolling
  }).observe(stage);

  /* swipe / drag with inertia */
  let px = 0, moved = false, lt = 0;
  const hideHint = () => hintEl.classList.add('off');
  setTimeout(hideHint, 12000);
  stage.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    dragging = true; moved = false; px = e.clientX; lt = performance.now(); stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - px;
    if (!moved && Math.abs(dx) < 4) return;
    moved = true; hideHint();
    const now = performance.now(), dts = Math.max(.008, (now - lt) / 1000);
    px = e.clientX; lt = now;
    lanes.forEach(l => { l.x -= dx * l.par; });
    vel = clamp(vel * .5 + (dx / dts) * .5, -2600, 2600);
  });
  const up = () => { dragging = false; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') hov = !!e.target.closest('.wl-tk'); });
  stage.addEventListener('pointerleave', () => { hov = false; });

  /* =====================  live read  ===================== */
  let seeded = false;
  onSnapshot(query(col, orderBy('t', 'desc'), limit(MAX)), { includeMetadataChanges: true }, snap => {
    const fromServer = !snap.metadata.fromCache;
    if (fromServer) { live.textContent = 'Live'; live.classList.add('on'); }
    let changed = false, added = false;
    const ids = new Set(snap.docs.map(d => d.id));
    [...notes.keys()].forEach(id => { if (!ids.has(id)) { notes.delete(id); changed = true; } });
    snap.docs.forEach(doc => {
      const d = doc.data({ serverTimestamps: 'estimate' }), pending = doc.metadata.hasPendingWrites;
      const ms = d.t && d.t.toMillis ? d.t.toMillis() : Date.now();
      let n = notes.get(doc.id);
      if (!n) {
        const mine = seeded && pending && Date.now() < ownUntil;
        n = { id: doc.id, name: String(d.name || 'anon'), text: String(d.text || ''), ms, pending, fresh: seeded, els: [],
              delay: mine ? 700 : 0, enterUntil: performance.now() + (mine ? 700 : 0) + 1300 };
        notes.set(doc.id, n); changed = true;
        if (seeded) { added = true; if (total > 0) total += 1; if (mine) snapUntil = performance.now() + 700 + 1800; setTimeout(() => { n.fresh = false; n.els.forEach(e => e.classList.remove('fresh')); }, 5000 + n.delay); }
      } else { n.pending = pending; n.ms = ms; refresh(n); }
    });
    const next = snap.docs.map(d => d.id);
    if (changed || next.join() !== order.join()) { order = next; rebuild(); }
    if (added && snapUntil < performance.now() + 1800) snapUntil = performance.now() + 1800;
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
  setInterval(() => notes.forEach(n => { if (!n.pending) refresh(n); }), 30000);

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