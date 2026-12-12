/* Selected work as a 3D book, using LeafThrough by Dmytro Barylo (MIT, https://github.com/dmtrbrl/leafthrough).
   Pages are drawn on canvases from the project cards in index.html (title, text, icons, screenshot).
   Scroll turns the pages; you can also drag, click the pages, or use the arrow keys when the book is focused. */
import { LeafThrough } from './vendor/leafthrough.js'
import { openProjectViewer, resolveShots } from './project-viewer.js'

const sec = document.querySelector('#work')
const sticky = sec && sec.querySelector('.sticky')
const host = sec && sec.querySelector('.book')
const cap = sec && sec.querySelector('.bookcap')
const best = sec && sec.querySelector('.bestside')
const side = sec && sec.querySelector('.bookside')
const list = sec && sec.querySelector('.works')
if (host && list) start().catch(() => {}) /* on any failure the normal card list stays visible */

async function start() {
  const cards = [...list.querySelectorAll(':scope > .card')]
  const data = cards.map((c) => {
    const best = c.hasAttribute('data-best'), n = best ? 'best' : parseInt(c.querySelector('.no').textContent, 10)
    return {
      n, best,
      title: c.querySelector('h3').textContent.trim(),
      text: c.querySelector('p').textContent.trim(),
      problem: c.dataset.problem || '', role: c.dataset.role || '',
      img: best ? 'assets/images/bestproject/bestproject-1.0.png' : 'assets/images/project' + n + '/project-' + n + '.0.png', /* the other pictures of the project are project-N.1.png, project-N.2.png ... in the same folder (see project-viewer.js) */
      icons: [...c.querySelectorAll('.chips svg')].map((s) => ({ d: s.querySelector('path').getAttribute('d') })),
      links: [...c.querySelectorAll('.links a')].map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim(), ext: a.target === '_blank' })),
    }
  })
  /* the pictures of every project: any file names, found through assets/images/gallery.json (make-gallery.js) or the folder listing; otherwise the numbered names project-N.0.png ... */
  const lists = await Promise.all(data.map((d) => resolveShots(d.n)))
  data.forEach((d, i) => { d.shots = lists[i]; if (lists[i]) d.img = lists[i][0] })
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
  /* the best project is the first page set of the book; if bestproject-1.0.png is missing the old best_project.png is used */
  const [imgs] = await Promise.all([Promise.all(data.map((d) => load(d.img).then((im) => im || (d.best ? load('assets/images/bestproject/best_project.png') : null)))), document.fonts.ready])
  const projTotal = data.filter((d) => !d.best).length, noOf = (d) => (d.best ? 'BEST' : String(d.n).padStart(2, '0'))
  /* logo1.png ... logo5.png: one per project, drawn above the picture. Looked for in assets/, then assets/images/, then the project folder */
  const logos = await Promise.all(data.map(async (d) => { for (const s of d.best ? ['assets/logobest.png', 'assets/images/logobest.png', 'assets/images/bestproject/logo.png'] : ['assets/logo' + d.n + '.png', 'assets/images/logo' + d.n + '.png', 'assets/images/project' + d.n + '/logo' + d.n + '.png', 'assets/images/project' + d.n + '/logo.png']) { const i = await load(s); if (i) return i } return null }))
  data.forEach((d, i) => { d.logo = logos[i] })

  const W = 900, ASPECT = 1.377, H = Math.round(W * ASPECT), MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  /* the pages are always cream paper with ink, so the book floats on the dark stage in both themes; only the accent follows the theme */
  const colors = () => {
    const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue(n).trim(), dark = /^#0/.test(g('--bg'))
    return { bg: '#f7f1e3', fg: '#1d1a16', mut: '#6b6355', rule: '#d0c5ae', card: '#f7f1e3', acc: dark ? '#6f5cff' : g('--acc'), backBg: dark ? '#6f5cff' : '#1d1a16', hot: dark ? '#ffd9a8' : g('--acc') }
  }
  const fam = (el) => { const s = getComputedStyle(el); return { f: s.fontFamily, w: s.fontWeight } }
  const head = fam(cards[0].querySelector('h3')), body = fam(document.body)

  const canvas = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x] }
  const wrap = (x, text, px, py, maxW, lh) => {
    let line = ''
    for (const w of text.split(' ')) {
      const t = line ? line + ' ' + w : w
      if (x.measureText(t).width > maxW && line) { x.fillText(line, px, py); line = w; py += lh } else line = t
    }
    if (line) { x.fillText(line, px, py); py += lh }
    return py
  }
  const lines = (x, text, maxW) => { /* how many lines a text takes */
    let n = 1, line = ''
    for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { n++; line = w } else line = t }
    return n
  }
  const hatch = (x, bx, by, bw, bh, col) => {
    x.save(); x.beginPath(); x.rect(bx, by, bw, bh); x.clip(); x.strokeStyle = col; x.lineWidth = 2
    for (let i = -bh; i < bw; i += 22) { x.beginPath(); x.moveTo(bx + i, by + bh); x.lineTo(bx + i + bh, by); x.stroke() }
    x.restore()
  }

  const cover = (C) => {
    const [c, x] = canvas()
    x.fillStyle = C.acc; x.fillRect(0, 0, W, H)
    x.fillStyle = '#ece4d3'; x.textBaseline = 'alphabetic'
    x.font = `${head.w} 150px ${head.f}`; x.fillText('SELECTED', 70, 360); x.fillText('WORK', 70, 510)
    x.fillRect(70, 560, W - 140, 3)
    x.font = `500 30px ${MONO}`; x.fillText(String(data.length).padStart(2, '0') + ' PROJECTS', 70, 620)
    x.textAlign = 'right'; x.fillText('LEVY WORKS', W - 70, H - 80); x.textAlign = 'left'
    x.font = `400 30px ${body.f}`; x.fillText('Turn the page', 70, H - 80)
    return c
  }
  const pill = (x, px, py, w, h, r) => { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath() }
  const info = (d, C) => {
    const [c, x] = canvas()
    x.fillStyle = C.card; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'
    x.fillStyle = C.mut; x.font = `500 26px ${MONO}`; x.fillText(d.best ? 'BEST PROJECT' : 'PROJECT', 70, 90)
    x.textAlign = 'right'; x.fillText(d.best ? 'FEATURED' : String(d.n).padStart(2, '0') + ' / ' + String(projTotal).padStart(2, '0'), W - 70, 90); x.textAlign = 'left'
    x.fillStyle = C.acc; let big = d.best ? 120 : 150, bigT = d.best ? 'BEST' : String(d.n).padStart(2, '0')
    x.font = `${head.w} ${big}px ${head.f}`; while (x.measureText(bigT).width > W - 120 && big > 80) { big -= 6; x.font = `${head.w} ${big}px ${head.f}` }
    x.fillText(bigT, 60, 220)
    let size = 70; const title = d.title.toUpperCase(), words = title.split(' ')
    const fits = () => { x.font = `${head.w} ${size}px ${head.f}`; return lines(x, title, W - 140) <= 2 && Math.max(...words.map((w) => x.measureText(w).width)) <= W - 140 }
    while (!fits() && size > 44) size -= 4
    x.fillStyle = C.fg; let y = wrap(x, title, 70, 312, W - 140, size * 1.04)
    x.fillStyle = C.rule; x.fillRect(70, y + 4, W - 140, 2)
    /* description, the problem it solves and my role: shrink the type until all of it fits above the buttons */
    const blocks = [{ k: '', t: d.text }, { k: 'PROBLEM SOLVED', t: d.problem }, { k: 'MY ROLE', t: d.role }].filter((b) => b.t)
    const top = y + 62, room = H - 300 - top
    const need = (fs) => { x.font = `400 ${fs}px ${body.f}`; return blocks.reduce((a, b) => a + lines(x, b.t, W - 140) * fs * 1.38 + (b.k ? fs * 1.0 : 0) + fs * 0.45, 0) }
    let fs = 38; while (need(fs) > room && fs > 24) fs -= 1
    let ty = top
    blocks.forEach((b) => {
      if (b.k) { x.fillStyle = C.acc; x.font = `600 ${Math.round(fs * 0.8)}px ${MONO}`; x.fillText(b.k, 70, ty); ty += fs * 1.0 }
      x.fillStyle = C.mut; x.font = `400 ${fs}px ${body.f}`; ty = wrap(x, b.t, 70, ty, W - 140, fs * 1.38) + fs * 0.45
    })
    /* the buttons are drawn here, and work like links (see zoneAt below) */
    d.zones = []; const by = H - 270, bh = 76; let bx = 70
    if (d.links.length) {
      d.links.forEach((l, i) => {
        const off = !l.href || l.href === '#'
        x.font = `600 30px ${body.f}`
        const w = Math.round(x.measureText(l.text).width + 72)
        pill(x, bx, by, w, bh, bh / 2)
        if (i === 0 && !off) { x.fillStyle = C.acc; x.fill() } else { x.strokeStyle = off ? C.rule : C.fg; x.lineWidth = 2; x.stroke() }
        x.fillStyle = i === 0 && !off ? C.bg : off ? C.mut : C.fg; x.textAlign = 'center'; x.fillText(l.text, bx + w / 2, by + bh / 2 + 10); x.textAlign = 'left'
        if (!off) d.zones.push({ x: bx, y: by, w, h: bh, href: l.href, ext: l.ext })
        bx += w + 20
      })
    } else { x.fillStyle = C.mut; x.font = `400 30px ${body.f}`; x.fillText('Not public yet', 70, by + 50) }
    d.icons.forEach((ic, i) => { x.save(); x.translate(70 + i * 86, H - 170); x.scale(54 / 24, 54 / 24); x.fillStyle = C.fg; x.fill(new Path2D(ic.d)); x.restore() })
    x.fillStyle = C.mut; x.font = `500 24px ${MONO}`; x.fillText('LEVY WORKS', 70, H - 60)
    return c
  }
  /* every project gets the SAME picture box (same size, cover-fit crop from the top), so a tall screenshot (like project 2) no longer makes its page bigger.
     The picture is blurred with a "CLICK TO VIEW" badge; the project's logo sits above it. */
  const BOX = { x: 80, w: W - 160, y: 330, h: 640 }
  const blurCrop = (img, sx, sy, sw, sh) => { /* tiny copy scaled back up = a blur that works in every browser (ctx.filter is missing in Safari) */
    const k = 14, c = document.createElement('canvas'); c.width = Math.ceil(BOX.w / k); c.height = Math.ceil(BOX.h / k)
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height); return c
  }
  const shot = (d, img, C) => {
    const [c, x] = canvas()
    x.fillStyle = C.card; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'
    const { x: bx, w: bw, y: by, h: bh } = BOX
    /* logo of the project, centred above the picture */
    if (d.logo) {
      const mw = 480, mh = 160, s = Math.min(mw / d.logo.naturalWidth, mh / d.logo.naturalHeight, 2), lw = d.logo.naturalWidth * s, lh = d.logo.naturalHeight * s
      x.imageSmoothingEnabled = true; x.drawImage(d.logo, (W - lw) / 2, by / 2 - lh / 2 + 10, lw, lh)
    }
    if (img) {
      const crop = d.n === 1 ? 0.82 : 1 /* the Barra's screenshot fades to white at the bottom */
      const sh = img.naturalHeight * crop
      /* cover-fit into the box (top aligned for tall screenshots) */
      const s = Math.max(bw / img.naturalWidth, bh / sh), sw = bw / s, sH = bh / s
      const sx = (img.naturalWidth - sw) / 2, sy = 0, sHh = Math.min(sH, sh)
      x.save(); x.beginPath(); x.rect(bx, by, bw, bh); x.clip()
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'
      x.drawImage(blurCrop(img, sx, sy, sw, sHh), bx, by, bw, bh)
      x.fillStyle = 'rgba(20,16,12,.34)'; x.fillRect(bx, by, bw, bh)
      x.restore()
      x.strokeStyle = C.rule; x.lineWidth = 2; x.strokeRect(bx, by, bw, bh)
      x.fillStyle = C.mut; x.font = `500 24px ${MONO}`; x.fillText(noOf(d) + '  ' + d.title.toUpperCase(), bx, by + bh + 56)
      /* "click to view" badge in the middle: the picture opens the 3D gallery (see shotAt below) */
      d.shotBox = { x: bx, y: by, w: bw, h: bh }
      x.font = `600 30px ${MONO}`; const tw = Math.round(x.measureText('CLICK TO VIEW').width), ph = 84, pw = tw + 128, px = bx + (bw - pw) / 2, py = by + (bh - ph) / 2
      x.fillStyle = '#f7f1e3'; pill(x, px, py, pw, ph, ph / 2); x.fill()
      x.fillStyle = '#1d1a16'; x.fillText('CLICK TO VIEW', px + 92, py + ph / 2 + 10)
      x.save(); x.translate(px + 11, py + 14); x.strokeStyle = '#1d1a16'; x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round'
      x.beginPath(); x.moveTo(20, 25); x.lineTo(20, 17); x.lineTo(28, 17); x.moveTo(20, 17); x.lineTo(28, 25)
      x.moveTo(46, 31); x.lineTo(46, 39); x.lineTo(38, 39); x.moveTo(46, 39); x.lineTo(38, 31); x.stroke(); x.restore()
    } else {
      hatch(x, bx, by, bw, bh, C.rule); x.strokeStyle = C.rule; x.lineWidth = 2; x.strokeRect(bx, by, bw, bh)
      x.fillStyle = C.mut; x.font = `400 30px ${body.f}`; x.textAlign = 'center'; x.fillText('Add ' + (d.best ? 'bestproject-1' : 'project-' + d.n) + '.0.png', W / 2, by + bh / 2); x.textAlign = 'left'
    }
    return c
  }
  const back = (C) => {
    const [c, x] = canvas()
    x.fillStyle = C.backBg; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'
    x.fillStyle = C.bg; x.font = `500 26px ${MONO}`; x.fillText('THE END', 70, 100)
    x.font = `${head.w} 150px ${head.f}`; x.fillText('LEVY', 70, 420); x.fillStyle = C.hot; x.fillText('WORKS', 70, 570)
    x.fillStyle = C.bg; x.font = `500 40px ${body.f}`; x.fillText('Keep scrolling: Play', 70, H - 90)
    return c
  }
  const makePages = () => {
    const C = colors(), pages = [{ src: cover(C), alt: 'Cover: Selected work' }]
    data.forEach((d, i) => {
      pages.push({ src: info(d, C), alt: d.title, text: d.title + '. ' + d.text })
      pages.push({ src: shot(d, imgs[i], C), alt: 'Screenshot of ' + d.title })
    })
    pages.push({ src: back(C), alt: 'Back cover: next, the best project' })
    return pages
  }

  const options = { pages: makePages(), pageAspect: ASPECT, loop: false, label: 'Selected work', lighting: { shadows: true } }
  const book = new LeafThrough(host, options)
  sec.classList.add('has-book')

  /* position <-> project helpers */
  const spread = () => book.layout === 'spread'
  const maxPos = () => (spread() ? Math.ceil((options.pages.length - 1) / 2) : options.pages.length - 1)
  const posNow = () => (spread() ? Math.ceil(book.page / 2) : book.page)
  const projectNow = () => { const p = book.page; return p < 1 ? 0 : p >= options.pages.length - 1 ? data.length + 1 : Math.floor((p - 1) / 2) + 1 }
  const count = sec.querySelector('.wcount')
  let shown = -1
  const show = (idx) => {
    if (idx === shown) return; shown = idx
    const d = data[idx - 1]
    cap.innerHTML = d
      ? `<span class="n">${noOf(d)}</span><b>${d.title}</b>` + (imgs[idx - 1] ? '<button class="enl" type="button" aria-label="Enlarge ' + d.title + ': open the 3D gallery">Enlarge<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/></svg></button>' : '')
      : `<span class="n">—</span><b>${idx === 0 ? 'Selected work' : 'Keep scrolling'}</b>`
    if (side) {
      /* real buttons next to the book (the pages themselves can't hold links) */
      side.innerHTML = d
        ? (d.links.length
            ? d.links.map((l, i) => {
                const off = !l.href || l.href === '#'
                return `<a class="btn${i === 0 ? ' pri' : ''}"${off ? ' aria-disabled="true" title="Coming soon"' : ` href="${l.href}"${l.ext ? ' target="_blank" rel="noopener"' : ''}`}>${l.text}</a>`
              }).join('')
            : '<span class="soon">Not public yet</span>')
        : ''
      updateSide()
    }
    if (count) count.textContent = String(Math.min(Math.max(idx, 1), data.length)).padStart(2, '0') + ' / ' + String(data.length).padStart(2, '0')
  }
  /* the project buttons (Live site / Source code) and the "Best project" panel must never be on screen together */
  const updateSide = () => {
    if (!side) return
    const d = data[projectNow() - 1], atEnd = !!(best && best.classList.contains('on'))
    side.classList.toggle('on', !!d && !spread() && !atEnd)
  }
  show(0)

  /* scroll -> page (only when the section is pinned) */
  /* every screen (phone, tablet, laptop, PC): the book is NOT pinned. "Open projects" opens it, "Close projects" closes it.
     (the name "mobile" is kept from the old code: it now means "open / close mode", which is always on)
     While the book is open the page can NOT scroll: the wheel / swipe turns the pages. Only "Close projects" lets the page scroll again. */
  const mq = matchMedia('(max-width:899px)'), mobile = () => true, lockable = () => true /* the page is frozen while the book is open, on every screen */
  let mopen = false, mbusy = false, mlock = false /* book opened / an open-close animation is running / page scroll frozen */
  const pinned = () => !mobile() && getComputedStyle(sticky).position === 'sticky'
  const hh = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hh')) || 56
  const span = () => sec.getBoundingClientRect().height - sticky.offsetHeight
  const progress = () => { const r = sec.getBoundingClientRect(), s = span(); return s > 0 ? Math.min(1, Math.max(0, (hh() - r.top) / s)) : 0 }
  const BOOK_SHARE = 1 /* the whole scroll of the section turns the book; right after it comes the Play section */
  const desiredPos = () => Math.min(maxPos(), Math.floor(Math.min(1, progress() / BOOK_SHARE) * (maxPos() + 1)))
  let stepping = false, lockUntil = 0, raf = 0
  let dclosing = false /* desktop: the "Close book" animation is running */
  let off = false, offMode = 'x', idleT = 0 /* off = scrolling no longer drives the book: 'x' = the reader pressed X, 'nav' = they used a menu link to jump elsewhere */
  let quiet = 0, jumpTo = -1
  const pageOf = (pos) => (spread() ? (pos === 0 ? 0 : 2 * pos - 1) : pos)
  /* quick flight to a far page: the leaves riffle at high speed (or just appear when the book is off screen) */
  const fastGo = (page, speed = 6) => {
    const r = sec.getBoundingClientRect(), visible = r.bottom > 0 && r.top < innerHeight
    quiet = performance.now() + 1500
    const m = book.view && book.view.settings && book.view.settings.motion
    if (visible && m) { const sp = m.speed; m.speed = speed; try { book.goTo(page, { animate: true }) } finally { m.speed = sp } }
    else book.goTo(page)
  }
  const sync = () => {
    raf = 0
    if (pinned() && !off && performance.now() > lockUntil) {
      const want = desiredPos(), now = posNow()
      if (!book.turning && want !== now) {
        if (Math.abs(want - now) > 1) { if (jumpTo !== want || performance.now() > quiet) { jumpTo = want; fastGo(pageOf(want)) } }   /* far away: fast, not page by page */
        else { stepping = true; want > now ? book.next() : book.prev() }
      }
      if (want !== now || book.turning) raf = requestAnimationFrame(sync)
      best && best.classList.toggle('on', progress() > 0.9 && now === maxPos())
      updateSide()
      if (typeof updateNext === 'function') updateNext()
    }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(sync) }
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick)

  book.addEventListener('pagechange', () => {
    show(projectNow())
    if (dclosing) return                                                            /* the book is closing: the scroll must not follow it */
    if (stepping) { stepping = false; kick(); return }
    if (performance.now() < quiet) { kick(); return }                               /* a fast flight is under way: the scroll stays where the reader is */
    /* the reader turned the page (drag, click, keys): move the scroll to match */
    if (pinned() && !off) {
      const r = sec.getBoundingClientRect(), top = scrollY + r.top - hh() + ((posNow() + 0.5) / (maxPos() + 1)) * BOOK_SHARE * span()
      lockUntil = performance.now() + 1500
      scrollTo({ top, behavior: 'smooth' })
    }
  })
  /* phone / single layout: one scroll gesture (swipe or wheel) turns exactly one page, so none are skipped.
     At the first page going up and at the last going down, scrolling carries on normally. */
  let acc = 0, gestureLock = 0
  const target = (pos) => scrollY + sec.getBoundingClientRect().top - hh() + ((pos + 0.5) / (maxPos() + 1)) * BOOK_SHARE * span()
  const inside = () => !off && !spread() && pinned() && progress() > 0 && progress() < 1
  const turn = (dir) => {
    const now = posNow(), t = now + dir
    if (t < 0 || t > maxPos()) return false /* let the page scroll */
    if (performance.now() < gestureLock || book.turning) return true /* swallow it, a turn is under way */
    gestureLock = lockUntil = performance.now() + 900
    scrollTo({ top: target(t), behavior: 'smooth' })
    dir > 0 ? book.next() : book.prev()
    return true
  }
  sec.addEventListener('wheel', (e) => {
    if (!inside() || !e.deltaY) return
    acc += e.deltaY; clearTimeout(turn.t); turn.t = setTimeout(() => (acc = 0), 180)
    if (Math.abs(acc) < 30) { if (!(posNow() === 0 && e.deltaY < 0) && !(posNow() === maxPos() && e.deltaY > 0)) e.preventDefault(); return }
    const dir = acc > 0 ? 1 : -1; acc = 0
    if (turn(dir)) e.preventDefault()
  }, { passive: false })
  /* phone / single layout: while the book is locked the page can NOT be scrolled by touch.
     Use the left / right swipe, the number buttons, the arrows, or the "Close book" button at the bottom. */
  /* on the LAST page (back cover) the page may scroll down, so the reader can carry on to Play; scrolling back up there is pushed back */
  const atLast = () => !off && !spread() && pinned() && progress() < 1 && posNow() === maxPos()
  sec.addEventListener('touchmove', (e) => { if (inside() && !atLast()) e.preventDefault() }, { passive: false })
  addEventListener('scroll', () => {
    if (!atLast() || performance.now() < lockUntil + 300) return
    const keep = target(maxPos())
    if (scrollY < keep - 3) scrollTo({ top: keep, behavior: 'instant' })
  }, { passive: true })
  const closeBook = sec.querySelector('.bookclose'), hint = sec.querySelector('.bookscroll')
  const updateLock = () => {
    if (mobile()) { sec.classList.remove('mlock'); hint && hint.classList.remove('on'); closeBook && closeBook.classList.add('on'); return }   /* phones: see mui() below */
    const last = atLast()
    sec.classList.toggle('mlock', inside() && !last)               /* CSS: touch-action:none while locked (not on the last page) */
    if (closeBook) closeBook.classList.toggle('on', !off && !spread() && pinned() && progress() < 1 && !last)   /* the last page needs no Close book: the mouse takes its place */
    { const b = host.getBoundingClientRect(), s = sticky.getBoundingClientRect(), base = b.bottom - s.top - 6    /* both the Close book button and the bouncing mouse sit right under the book, clear of the project buttons */
      if (closeBook) closeBook.style.setProperty('--cb', Math.round(base - closeBook.offsetHeight) + 'px')
      if (hint) hint.style.setProperty('--cb', Math.round(base - hint.offsetHeight) + 'px') }   /* sits right under the book, not at the bottom of the section */
    /* bouncing mouse: shown after "Close book" (the page is free to scroll again) on phones */
    if (hint && !spread()) hint.classList.toggle('on', (off && offMode === 'x' && sec.getBoundingClientRect().top <= hh() + 2 && sec.getBoundingClientRect().bottom > innerHeight * 0.6) || (last && !(best && best.classList.contains('on'))))
  }

  /* swipe left / right anywhere on the section = next / previous page (phones and tablets); fires as soon as the finger has moved far enough */
  let sx = 0, sy = 0, sdone = true
  sec.addEventListener('touchstart', (e) => {
    sdone = !!e.target.closest('button, a, input') || book.turning
    sx = e.touches[0].clientX; sy = e.touches[0].clientY
  }, { passive: true })
  sec.addEventListener('touchmove', (e) => {
    if (sdone || off || !(pinned() || (mobile() && mopen && !mbusy))) return
    const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.1) { sdone = true; if (mobile()) { const t = posNow() + (dx < 0 ? 1 : -1); if (t >= 0 && t <= maxPos() && !book.turning) (dx < 0 ? book.next() : book.prev()) } else turn(dx < 0 ? 1 : -1) }
  }, { passive: true })

  /* next button: click = next page (on the last page: reveal "Best project"); the ring fills with scroll progress */
  const nextBtn = sec.querySelector('.booknext')
  const nextTxt = nextBtn && nextBtn.querySelector('.bn-t')
  const REVEAL_AT = 0.9
  const updateNext = () => {
    if (!nextBtn) return
    const p = progress(), revealed = !!(best && best.classList.contains('on')) || (p > REVEAL_AT && posNow() === maxPos())
    nextBtn.classList.toggle('on', mobile() ? mopen && !mbusy && posNow() < maxPos() : pinned() && p < 1 && !revealed)
    const last = !mobile() && posNow() === maxPos()
    const hint = sec.querySelector('.bookscroll')                           /* bouncing mouse: the book is finished, keep scrolling (two-page layout only; phones use Close book) */
    if (hint && spread()) hint.classList.toggle('on', pinned() && p < 1 && last && !(best && best.classList.contains('on')))
    nextBtn.classList.toggle('last', last)
    const label = last ? 'Play' : 'Next'
    if (nextTxt && nextTxt.textContent !== label) { nextTxt.textContent = label; nextBtn.setAttribute('aria-label', last ? 'Go to Play' : 'Next page') }
    nextBtn.style.setProperty('--p', (mobile() ? Math.min(1, posNow() / Math.max(1, maxPos())) : Math.min(1, p / REVEAL_AT)).toFixed(3))
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (book.turning || mbusy) return
      arm()
      if (posNow() < maxPos()) { book.next(); return } /* pagechange moves the scroll to match */
      const pl = document.querySelector('#play'); lockUntil = 0
      if (pl) scrollTo({ top: scrollY + pl.getBoundingClientRect().top - hh(), behavior: 'smooth' })
    })
    addEventListener('scroll', updateNext, { passive: true }); addEventListener('resize', updateNext)
    book.addEventListener('pagechange', () => requestAnimationFrame(updateNext))
    updateNext()
  }

  /* ---- previous button, project shortcuts (1-5) and X ---- */
  const prevBtn = sec.querySelector('.bookprev'), tabs = [...sec.querySelectorAll('.wtab')], closeX = sec.querySelector('.wclose')
  let arm = () => {}                                                             /* scrolling drives the book again (set below) */
  const updatePrev = () => {
    if (!prevBtn) return
    const atEnd = !!(best && best.classList.contains('on'))
    prevBtn.classList.toggle('on', mobile() ? mopen && !mbusy && posNow() > 0 : pinned() && progress() < 1 && posNow() > 0 && !atEnd)
    prevBtn.style.setProperty('--p', Math.min(1, Math.max(0, 1 - (Math.max(1, projectNow()) - 1) / data.length)).toFixed(3))      /* Prev is the mirror of Next: FULL at the first project, empties toward the end */
  }
  const updateTabs = () => { const p = projectNow(); tabs.forEach((t) => t.classList.toggle('on', +t.dataset.go + 1 === p)) }
  if (prevBtn) {
    prevBtn.addEventListener('click', () => { if (book.turning || mbusy) return; arm(); if (posNow() > 0) book.prev() })
    addEventListener('scroll', updatePrev, { passive: true }); addEventListener('resize', updatePrev)
    book.addEventListener('pagechange', () => requestAnimationFrame(updatePrev)); updatePrev()
  }
  /* a number jumps straight to that project: the book riffles there and the scroll follows */
  tabs.forEach((t) => t.addEventListener('click', () => {
    const n = +t.dataset.go + 1, d = data[n - 1]; if (!d) return
    arm(); best && best.classList.remove('on'); host.classList.remove('aside')
    const page = 2 * n - 1, pos = spread() ? n : page
    if (mobile()) { if (!mopen || mbusy) return }                                  /* phones: the page never scrolls, only the book turns */
    else if (pinned()) { lockUntil = performance.now() + 1500; scrollTo({ top: target(pos), behavior: 'smooth' }) }
    else { const r = sec.getBoundingClientRect(); scrollTo({ top: scrollY + r.top - hh() + ((pos + 0.5) / (maxPos() + 1)) * BOOK_SHARE * span(), behavior: 'smooth' }) }
    if (book.page !== page) fastGo(page, 3)
  }))
  book.addEventListener('pagechange', updateTabs); updateTabs()
  /* X: release the book. The section stops being pinned and shrinks to one screen, so the page scrolls normally right away.
     It is pinned again (and X is needed again) when the reader skips past the section, up or down, and comes back, or presses Prev / Next / a number. */
  const doc = document.documentElement
  const relayout = () => dispatchEvent(new Event('portfolio:relayout'))      /* tell the floating keycaps the layout just moved */
  const release = () => {
    if (off && offMode === 'x') return
    clearTimeout(idleT); offMode = 'x'
    const top = scrollY + sec.getBoundingClientRect().top - hh()
    off = true; sec.classList.add('released'); best && best.classList.remove('on'); host.classList.remove('aside')
    doc.style.overflowAnchor = 'none'; void sec.offsetHeight
    scrollTo({ top, behavior: 'instant' })                                   /* the book stays exactly where it is on screen */
    nextBtn && nextBtn.classList.remove('on'); prevBtn && prevBtn.classList.remove('on')
    updateLock(); relayout()
  }
  const rearm = (keepPlace) => {
    if (!off) return
    const before = sec.offsetHeight, above = sec.getBoundingClientRect().bottom <= 0
    off = false; sec.classList.remove('released'); void sec.offsetHeight
    if (above) scrollTo({ top: scrollY + sec.offsetHeight - before, behavior: 'instant' })   /* section grew above the screen: keep the view still */
    else if (keepPlace) scrollTo({ top: target(posNow()), behavior: 'instant' })             /* still on screen: scroll position matches the open page */
    doc.style.overflowAnchor = ''; lockUntil = 0; relayout(); kick(); updateNext && updateNext(); updatePrev(); updateLock()
  }
  arm = () => rearm(true)
  if (closeX) closeX.addEventListener('click', () => (mopen ? mcloseBook() : release()))
  /* ---- phones: Open projects / Close projects ---- */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const mui = () => {
    sec.classList.toggle('mopen', mopen)
    doc.classList.toggle('work-locked', mlock)                                /* CSS: page scroll frozen while the book is open */
    if (closeBook) {
      const shut = !(mopen || mlock)                                          /* still says "Close projects" until the closing animation is done */
      closeBook.textContent = shut ? 'Open projects' : 'Close projects'
      closeBook.disabled = mbusy
      closeBook.setAttribute('aria-expanded', String(!shut))
      closeBook.setAttribute('aria-label', shut ? 'Open the projects book' : 'Close the projects book and scroll the page again')
    }
    updateNext(); updatePrev(); updateLock(); relayout()
  }
  const scrollSettled = () => new Promise((ok) => {                           /* resolves when the smooth scroll has stopped */
    let last = scrollY, still = 0; const t0 = performance.now()
    const tick = () => {
      if (Math.abs(scrollY - last) < 1) still++; else { still = 0; last = scrollY }
      if (still >= 6 || performance.now() - t0 > 1200) ok(); else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const mopenBook = async () => {
    if (mopen || mbusy) return
    mbusy = true; mui()
    const top = scrollY + sec.getBoundingClientRect().top - hh()              /* bring the section under the header first */
    if (Math.abs(top - scrollY) > 4) { scrollTo({ top, behavior: 'smooth' }); await scrollSettled() }
    mopen = true; mlock = lockable(); mbusy = false; mui()                    /* controls appear; page scroll is frozen on phones / tablets only */
    if (book.page !== 0) book.goTo(0)
    book.next()                                                               /* the cover opens */
  }
  const mcloseBook = async () => {
    if (!mopen || mbusy) return
    mbusy = true; mopen = false; mui()                                        /* controls fade out */
    fastGo(0, 5)                                                              /* the book really closes: its leaves turn back to the cover */
    const t0 = performance.now()
    while (performance.now() - t0 < 3500) { await sleep(90); if (book.page === 0 && !book.turning && performance.now() - t0 > 300) break }
    await sleep(150)
    mlock = false; mbusy = false; mui()                                       /* page scrolls again */
  }
  /* desktop "Close book": the leaves turn back to the cover (like on phones), THEN the page is released and scrolls normally */
  const deskClose = async () => {
    if (mobile() || dclosing || off) return
    dclosing = true
    const labels = [closeX, closeBook].filter(Boolean).map((b) => [b, b.textContent])
    labels.forEach(([b]) => { b.disabled = true }); if (closeX) closeX.textContent = 'Closing…'
    lockUntil = performance.now() + 6000                                          /* scroll must not drive the book while it closes */
    best && best.classList.remove('on'); host.classList.remove('aside')
    nextBtn && nextBtn.classList.remove('on'); prevBtn && prevBtn.classList.remove('on')
    if (book.page !== 0) {
      fastGo(0, 5)
      const t0 = performance.now()
      while (performance.now() - t0 < 3500) { await sleep(60); if (book.page === 0 && !book.turning && performance.now() - t0 > 250) break }
      await sleep(180)
    }
    lockUntil = 0; dclosing = false
    release()
    labels.forEach(([b, t]) => { b.disabled = false; b.textContent = t })
  }
  const mreset = () => {                                                      /* no animation: menu link, or the window changed size */
    if (!mopen && !mlock && !mbusy) return
    mopen = false; mlock = false; mbusy = false
    if (book.page !== 0) book.goTo(0)
    mui()
  }
  /* iOS ignores overflow:hidden, so touches that would scroll the page are stopped while the book is open (the Enlarge viewer keeps its own scrolling) */
  document.addEventListener('touchmove', (e) => { if (mlock && !(e.target.closest && e.target.closest('.pv'))) e.preventDefault() }, { passive: false })
  /* wheel (mouse / trackpad) while the book is open: one scroll gesture = one page, the page itself never moves */
  let wacc = 0, wt = 0
  document.addEventListener('wheel', (e) => {
    if (!mlock || !e.deltaY || (e.target.closest && e.target.closest('.pv'))) return
    e.preventDefault()
    if (mbusy || book.turning || performance.now() < gestureLock) return
    wacc += e.deltaY; clearTimeout(wt); wt = setTimeout(() => (wacc = 0), 180)
    if (Math.abs(wacc) < 30) return
    const dir = wacc > 0 ? 1 : -1; wacc = 0
    const t = posNow() + dir; if (t < 0 || t > maxPos()) return
    gestureLock = performance.now() + 700
    dir > 0 ? book.next() : book.prev()
  }, { passive: false })
  mq.addEventListener('change', () => { kick() })
  if (closeBook) closeBook.addEventListener('click', () => (mopen ? mcloseBook() : mopenBook()))
  mui()
  addEventListener('scroll', updateLock, { passive: true }); addEventListener('resize', updateLock)
  book.addEventListener('pagechange', () => requestAnimationFrame(updateLock)); updateLock()
  /* a menu link (About, Skills, Contact ...) takes the reader somewhere else: the book sleeps while the page travels, and wakes up when the scroll has stopped */
  const wakeAfter = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (off && offMode === 'nav') rearm(false) }, 250) }
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]'), id = a && a.getAttribute('href')
    if (!a || !id || id.length < 2 || id === '#work' || a.closest('#work')) return
    if (mobile()) { mreset(); return }                                     /* phones: a menu link frees the page at once */
    if (!off) { off = true; offMode = 'nav'; best && best.classList.remove('on') }
    if (offMode === 'nav') wakeAfter()
  }, true)
  let skipT = 0
  addEventListener('scroll', () => {
    if (!off) return
    if (offMode === 'nav') { wakeAfter(); return }
    /* wait until the scroll has really stopped: growing the section (and correcting the scroll) in the middle of a fast flick / momentum scroll threw the page back up */
    clearTimeout(skipT)
    skipT = setTimeout(() => {
      if (!off || offMode !== 'x') return
      const r = sec.getBoundingClientRect()
      if (r.bottom < -innerHeight * 0.2 || r.top > innerHeight * 1.2) rearm(false)     /* a real skip (20% beyond the screen edge) */
    }, 220)
  }, { passive: true })

  /* the drawn buttons: find which one is under the pointer (spread layout, resting left page) */
  const hit = host.querySelector('[data-leafthrough-hit-area]'); let cursor0 = null
  const zoneAt = (cx, cy) => {
    if (!hit || !spread() || book.turning) return null
    const pg = book.visiblePages; if (pg.length < 2 || pg[0] % 2 !== 1) return null
    const d = data[Math.floor((pg[0] - 1) / 2)], r = hit.getBoundingClientRect()
    if (!d || !d.zones || Math.abs(r.width / r.height - 2 / ASPECT) > 0.08) return null
    const u = (cx - r.left) / (r.width / 2), v = (cy - r.top) / r.height
    if (u < 0 || u > 1 || v < 0 || v > 1) return null
    return d.zones.find((z) => u * W >= z.x && u * W <= z.x + z.w && v * H >= z.y && v * H <= z.y + z.h) || null
  }
  /* the screenshot page: where is the pointer on it? (works in the two-page spread and in the single-page layout) */
  const shotAt = (cx, cy) => {
    if (!hit || book.turning) return null
    const pg = book.visiblePages, r = hit.getBoundingClientRect(); if (!pg.length || !r.width || !r.height) return null
    let d, u
    if (spread()) {
      if (pg.length < 2 || pg[0] % 2 !== 1 || Math.abs(r.width / r.height - 2 / ASPECT) > 0.08) return null
      d = data[(pg[0] - 1) / 2]; u = (cx - r.left) / (r.width / 2) - 1                         // right-hand page
    } else {
      if (pg.length !== 1 || pg[0] < 1 || pg[0] % 2 !== 0 || pg[0] >= options.pages.length - 1 || Math.abs(r.width / r.height - 1 / ASPECT) > 0.08) return null
      d = data[pg[0] / 2 - 1]; u = (cx - r.left) / r.width
    }
    const v = (cy - r.top) / r.height, b = d && d.shotBox
    if (!b || !imgs[data.indexOf(d)] || u < 0 || u > 1 || v < 0 || v > 1) return null
    return u * W >= b.x && u * W <= b.x + b.w && v * H >= b.y && v * H <= b.y + b.h ? d : null
  }
  const enlarge = (d, trigger) => {
    const i = data.indexOf(d); if (i < 0 || !imgs[i]) return
    openProjectViewer({ n: d.n, total: projTotal, tag: d.best ? 'Best project' : null, title: d.title, text: d.text, problem: d.problem, role: d.role, icons: d.icons, links: d.links, first: imgs[i], shots: d.shots, trigger })
  }
  cap.addEventListener('click', (e) => { if (e.target.closest('.enl')) enlarge(data[shown - 1], e.target.closest('.enl')) })
  host.addEventListener('pointerdown', (e) => { if (zoneAt(e.clientX, e.clientY) || shotAt(e.clientX, e.clientY)) { e.stopPropagation(); e.preventDefault() } }, true)
  host.addEventListener('click', (e) => {
    const z = zoneAt(e.clientX, e.clientY)
    if (z) { e.stopPropagation(); e.preventDefault(); z.ext ? window.open(z.href, '_blank', 'noopener') : (location.href = z.href); return }
    const s = shotAt(e.clientX, e.clientY)
    if (s) { e.stopPropagation(); e.preventDefault(); enlarge(s, cap.querySelector('.enl') || host) }
  }, true)
  host.addEventListener('pointermove', (e) => {
    if (!hit) return
    const c = zoneAt(e.clientX, e.clientY) ? 'pointer' : shotAt(e.clientX, e.clientY) ? 'zoom-in' : null
    if (c && cursor0 === null) cursor0 = hit.style.cursor
    if (c) hit.style.cursor = c
    else if (cursor0 !== null) { hit.style.cursor = cursor0; cursor0 = null }
  }, true)
  addEventListener('resize', () => { const i = shown; shown = -1; show(i) })
  kick()

  /* theme switch: redraw the pages in the new colours */
  new MutationObserver(() => requestAnimationFrame(() => book.update({ pages: (options.pages = makePages()) })))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
}