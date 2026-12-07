/* Selected work as a 3D book, using LeafThrough by Dmytro Barylo (MIT, https://github.com/dmtrbrl/leafthrough).
   Pages are drawn on canvases from the project cards in index.html (title, text, icons, screenshot).
   Scroll turns the pages; you can also drag, click the pages, or use the arrow keys when the book is focused. */
import { LeafThrough } from './leafthrough.js'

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
    const n = parseInt(c.querySelector('.no').textContent, 10)
    return {
      n,
      title: c.querySelector('h3').textContent.trim(),
      text: c.querySelector('p').textContent.trim(),
      img: 'assets/images/project-' + n + '.png',
      icons: [...c.querySelectorAll('.chips svg')].map((s) => ({ d: s.querySelector('path').getAttribute('d') })),
      links: [...c.querySelectorAll('.links a')].map((a) => ({ href: a.getAttribute('href'), text: a.textContent.trim(), ext: a.target === '_blank' })),
    }
  })
  const BEST_IMG = 'assets/images/best_project.png'
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
  const [imgs, bestImg] = await Promise.all([Promise.all(data.map((d) => load(d.img))), load(BEST_IMG), document.fonts.ready])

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
    x.fillStyle = C.mut; x.font = `500 26px ${MONO}`; x.fillText('PROJECT', 70, 90)
    x.textAlign = 'right'; x.fillText(String(d.n).padStart(2, '0') + ' / ' + String(data.length).padStart(2, '0'), W - 70, 90); x.textAlign = 'left'
    x.fillStyle = C.acc; x.font = `${head.w} 260px ${head.f}`; x.fillText(String(d.n).padStart(2, '0'), 56, 345)
    let size = 92; const title = d.title.toUpperCase(), words = title.split(' ')
    const fits = () => { x.font = `${head.w} ${size}px ${head.f}`; return lines(x, title, W - 140) <= 2 && Math.max(...words.map((w) => x.measureText(w).width)) <= W - 140 }
    while (!fits() && size > 44) size -= 4
    x.fillStyle = C.fg; let y = wrap(x, title, 70, 450, W - 140, size * 1.04)
    x.fillStyle = C.rule; x.fillRect(70, y + 4, W - 140, 2)
    x.fillStyle = C.mut; x.font = `400 32px ${body.f}`; wrap(x, d.text, 70, y + 62, W - 140, 46)
    /* the buttons are drawn here, and work like links (see zoneAt below) */
    d.zones = []; const by = H - 300, bh = 76; let bx = 70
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
    d.icons.forEach((ic, i) => { x.save(); x.translate(70 + i * 86, H - 190); x.scale(54 / 24, 54 / 24); x.fillStyle = C.fg; x.fill(new Path2D(ic.d)); x.restore() })
    x.fillStyle = C.mut; x.font = `500 24px ${MONO}`; x.fillText('LEVY WORKS', 70, H - 60)
    return c
  }
  const shot = (d, img, C) => {
    const [c, x] = canvas()
    x.fillStyle = C.card; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'
    const bw = W - 120, bx = 60
    if (img) {
      const crop = d.n === 1 ? 0.82 : 1 /* the Barra's screenshot fades to white at the bottom */
      const sh = img.naturalHeight * crop, bh = Math.min(bw / (img.naturalWidth / sh), H - 380), by = (H - bh) / 2 - 20
      /* cover-fit into the box */
      const s = Math.max(bw / img.naturalWidth, bh / sh), sw = bw / s, sH = bh / s
      x.drawImage(img, (img.naturalWidth - sw) / 2, 0, sw, Math.min(sH, sh), bx, by, bw, bh)
      x.strokeStyle = C.rule; x.lineWidth = 2; x.strokeRect(bx, by, bw, bh)
      x.fillStyle = C.mut; x.font = `500 24px ${MONO}`; x.fillText(String(d.n).padStart(2, '0') + '  ' + d.title.toUpperCase(), bx, by + bh + 56)
    } else {
      const bh = 640, by = (H - bh) / 2 - 20
      hatch(x, bx, by, bw, bh, C.rule); x.strokeStyle = C.rule; x.lineWidth = 2; x.strokeRect(bx, by, bw, bh)
      x.fillStyle = C.mut; x.font = `400 30px ${body.f}`; x.textAlign = 'center'; x.fillText('Add project-' + d.n + '.png', W / 2, by + bh / 2); x.textAlign = 'left'
    }
    return c
  }
  const back = (C) => {
    const [c, x] = canvas()
    x.fillStyle = C.backBg; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'
    x.fillStyle = C.bg; x.font = `500 26px ${MONO}`; x.fillText('UP NEXT', 70, 100)
    x.font = `${head.w} 150px ${head.f}`; x.fillText('BEST', 70, 420); x.fillStyle = C.hot; x.fillText('PROJECT', 70, 570)
    x.fillStyle = C.bg; x.font = `500 40px ${body.f}`; x.fillText('Levy Streaming', 70, H - 90)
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
      ? `<span class="n">${String(d.n).padStart(2, '0')}</span><b>${d.title}</b>`
      : `<span class="n">—</span><b>${idx === 0 ? 'Selected work' : 'Best project next'}</b>`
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
  const pinned = () => getComputedStyle(sticky).position === 'sticky'
  const hh = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hh')) || 56
  const span = () => sec.getBoundingClientRect().height - sticky.offsetHeight
  const progress = () => { const r = sec.getBoundingClientRect(), s = span(); return s > 0 ? Math.min(1, Math.max(0, (hh() - r.top) / s)) : 0 }
  const BOOK_SHARE = 0.88 /* the rest of the scroll shows "Best project" */
  const desiredPos = () => Math.min(maxPos(), Math.floor(Math.min(1, progress() / BOOK_SHARE) * (maxPos() + 1)))
  let stepping = false, lockUntil = 0, raf = 0
  const sync = () => {
    raf = 0
    if (pinned() && performance.now() > lockUntil) {
      const want = desiredPos(), now = posNow()
      if (!book.turning && want !== now) { stepping = true; want > now ? book.next() : book.prev() }
      if (want !== now || book.turning) raf = requestAnimationFrame(sync)
      best && best.classList.toggle('on', progress() > 0.9 && now === maxPos())
      updateSide()
      if (typeof updateNext === 'function') updateNext()
      host.classList.toggle('aside', progress() > 0.9 && now === maxPos())
    }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(sync) }
  addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick)

  book.addEventListener('pagechange', () => {
    show(projectNow())
    if (stepping) { stepping = false; kick(); return }
    /* the reader turned the page (drag, click, keys): move the scroll to match */
    if (pinned()) {
      const r = sec.getBoundingClientRect(), top = scrollY + r.top - hh() + ((posNow() + 0.5) / (maxPos() + 1)) * BOOK_SHARE * span()
      lockUntil = performance.now() + 1500
      scrollTo({ top, behavior: 'smooth' })
    }
  })
  /* phone / single layout: one scroll gesture (swipe or wheel) turns exactly one page, so none are skipped.
     At the first page going up and at the last going down, scrolling carries on normally. */
  let acc = 0, gestureLock = 0, touchY = 0, touchDone = false
  const target = (pos) => scrollY + sec.getBoundingClientRect().top - hh() + ((pos + 0.5) / (maxPos() + 1)) * BOOK_SHARE * span()
  const inside = () => !spread() && pinned() && progress() > 0 && progress() < 1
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
  sec.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; touchDone = false }, { passive: true })
  sec.addEventListener('touchmove', (e) => {
    if (!inside()) return
    const dy = touchY - e.touches[0].clientY
    if (touchDone) { e.preventDefault(); return }
    if (Math.abs(dy) < 18) return
    touchDone = true
    const dir = dy > 0 ? 1 : -1
    if (turn(dir)) e.preventDefault(); else touchDone = false
  }, { passive: false })

  /* next button: click = next page (on the last page: reveal "Best project"); the ring fills with scroll progress */
  const nextBtn = sec.querySelector('.booknext')
  const nextTxt = nextBtn && nextBtn.querySelector('.bn-t')
  const REVEAL_AT = 0.9
  const updateNext = () => {
    if (!nextBtn) return
    const p = progress(), revealed = !!(best && best.classList.contains('on')) || (p > REVEAL_AT && posNow() === maxPos())
    nextBtn.classList.toggle('on', pinned() && p < 1 && !revealed)
    const last = posNow() === maxPos()
    nextBtn.classList.toggle('last', last)
    const label = last ? 'Best project' : 'Next'
    if (nextTxt && nextTxt.textContent !== label) { nextTxt.textContent = label; nextBtn.setAttribute('aria-label', last ? 'Show the best project' : 'Next page') }
    nextBtn.style.setProperty('--p', Math.min(1, p / REVEAL_AT).toFixed(3))
  }
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (book.turning) return
      if (posNow() < maxPos()) { book.next(); return } /* pagechange moves the scroll to match */
      const r = sec.getBoundingClientRect()
      lockUntil = 0
      scrollTo({ top: scrollY + r.top - hh() + 0.96 * span(), behavior: 'smooth' })
    })
    addEventListener('scroll', updateNext, { passive: true }); addEventListener('resize', updateNext)
    book.addEventListener('pagechange', () => requestAnimationFrame(updateNext))
    updateNext()
  }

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
  host.addEventListener('pointerdown', (e) => { if (zoneAt(e.clientX, e.clientY)) { e.stopPropagation(); e.preventDefault() } }, true)
  host.addEventListener('click', (e) => {
    const z = zoneAt(e.clientX, e.clientY); if (!z) return
    e.stopPropagation(); e.preventDefault()
    z.ext ? window.open(z.href, '_blank', 'noopener') : (location.href = z.href)
  }, true)
  host.addEventListener('pointermove', (e) => {
    if (!hit) return
    const on = !!zoneAt(e.clientX, e.clientY)
    if (on && cursor0 === null) { cursor0 = hit.style.cursor; hit.style.cursor = 'pointer' }
    else if (!on && cursor0 !== null) { hit.style.cursor = cursor0; cursor0 = null }
  }, true)
  addEventListener('resize', () => { const i = shown; shown = -1; show(i) })
  kick()

  /* theme switch: redraw the pages in the new colours */
  new MutationObserver(() => requestAnimationFrame(() => book.update({ pages: (options.pages = makePages()) })))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
}