/* Project viewer: a full-screen cinematic 3D gallery that opens from the book in Selected work.
   Recreated from "Cinematic 3D Scroll Experiences with GSAP" by Joseph Santa Maria (Codrops, MIT,
   https://github.com/JosephASG/codrops-cinematic-scroll-animations), demo 1 (cylinder carousel):
   - same idea: every screenshot is a panel on one big cylinder, a scroll-scrubbed camera flies around, over, inside and out of it
   - same camera keyframes, durations and easing curves, same 4.5 turns of rotation, same speed-line particles that appear while it spins
   - same 4 text moments (fade in / hold / fade out) mapped to scroll, the last one stays
   Differences from the original: written for this site (plain JS, three.js from the importmap, no GSAP / ogl / React),
   native scroll smoothed in code instead of ScrollSmoother, panels use the screenshots' own aspect ratio so nothing is cropped,
   and the inside of the cylinder is un-mirrored so the text in the screenshots reads correctly.
   Opening / closing uses a panel wipe (same family as the page curtain). If WebGL or three.js fails, a simple gallery is shown instead. */

const RM = matchMedia('(prefers-reduced-motion:reduce)').matches
/* n is 1..5 for the projects and 'best' for the best project (folder assets/images/bestproject, files bestproject-1.0.png, bestproject-1.1.png ...) */
const dirOf = (n) => (n === 'best' ? 'bestproject' : 'project' + n)
const pfxOf = (n) => (n === 'best' ? 'bestproject-1' : 'project-' + n)
const shotSrc = (n, k) => `assets/images/${dirOf(n)}/${pfxOf(n)}.${k}.png`

/* ---------------------------------------------------------------- css */
const CSS = `
.bookcap .enl{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:.5rem;padding:.3rem .85rem;border-radius:999px;border:1px solid var(--rule);background:transparent;color:var(--fg);font:600 .8rem/1.2 "Instrument Sans",system-ui,sans-serif;cursor:pointer;transition:background .2s,border-color .2s,color .2s,transform .2s}
.bookcap .enl svg{width:.95em;height:.95em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.bookcap .enl:hover{background:var(--acc);border-color:var(--acc);color:var(--bg);transform:translateY(-1px)}
.bookcap .enl:focus-visible{outline:2px solid var(--acc);outline-offset:3px}
.pv{--pv-fg:#f3ede0;--pv-ink:#000;--pv-mut:rgba(243,237,224,.6);--pv-glass:rgba(0,0,0,.35);--pv-vig:rgba(0,0,0,.6);--pv-scrim:rgba(0,0,0,.5);position:fixed;inset:0;z-index:100;color:var(--pv-fg);font-family:"Instrument Sans",system-ui,sans-serif;overflow:hidden}
.pv-stage{position:absolute;inset:0;background:#000;visibility:hidden}
.pv-stage.on{visibility:visible}
.pv-c{position:absolute;inset:0;width:100%;height:100%;display:block}
.pv-vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,transparent 45%,var(--pv-vig) 100%)}
.pv-scroll{position:absolute;inset:0;z-index:1;overflow-y:scroll;overscroll-behavior:contain;scrollbar-width:none;outline:none}
.pv-scroll::-webkit-scrollbar{display:none}
.pv-space{height:500vh;height:500svh}
.pv-top{position:absolute;z-index:3;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:calc(env(safe-area-inset-top,0px) + 1.1rem) var(--pad,1.5rem) 0;pointer-events:none}
.pv-id{display:flex;align-items:baseline;gap:.9rem;min-width:0;opacity:0;translate:0 -10px;transition:opacity .8s .5s,translate .9s .5s cubic-bezier(.2,.75,.15,1)}
.pv-id .n{font:500 .8rem ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--pv-mut)}
.pv-id b{font:700 clamp(.9rem,1.5vw,1.15rem) "Mozilla Headline","Instrument Sans",sans-serif;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pv-x{pointer-events:auto;display:inline-flex;align-items:center;gap:.6rem;flex:none;padding:.55rem 1rem .55rem 1.1rem;border-radius:999px;border:1px solid color-mix(in srgb,var(--pv-fg) 28%,transparent);background:var(--pv-glass);backdrop-filter:blur(8px);color:inherit;font:600 .9rem/1 "Instrument Sans",system-ui,sans-serif;cursor:pointer;opacity:0;translate:0 -10px;transition:opacity .8s .6s,translate .9s .6s cubic-bezier(.2,.75,.15,1),background .2s,color .2s,border-color .2s}
.pv-x svg{width:1em;height:1em;stroke:currentColor;stroke-width:2;stroke-linecap:round;fill:none}
.pv-x:hover{background:var(--pv-fg);color:var(--pv-ink);border-color:var(--pv-fg)}
.pv-x:focus-visible,.pv-btn:focus-visible{outline:2px solid var(--pv-fg);outline-offset:3px}
.pv-txt{position:absolute;inset:0;z-index:2;pointer-events:none}
.pv-p{position:absolute;left:50%;width:max-content;max-width:min(92vw,1000px);padding:clamp(1rem,2.2vw,1.7rem) clamp(1.4rem,3vw,2.8rem);border-radius:1.6rem;text-align:center;background:var(--pv-scrim);-webkit-backdrop-filter:blur(18px) saturate(1.2);backdrop-filter:blur(18px) saturate(1.2);opacity:0;will-change:opacity,transform}
.pv-p.top{top:clamp(4.5rem,13svh,8rem)}
.pv-p.mid{top:50%;margin-top:-4rem}
.pv-p.bot{bottom:clamp(5.5rem,13svh,8rem)}
.pv-p h2{margin:0;font:300 clamp(2.2rem,6.6vw,6.2rem)/.86 "Mozilla Headline","Instrument Sans",sans-serif;letter-spacing:-.02em;text-transform:uppercase;width:auto;color:var(--pv-fg)}
.pv-p p{margin:.9rem auto 0;max-width:46ch;font:300 clamp(1rem,1.7vw,1.5rem)/1.35 "Instrument Sans",system-ui,sans-serif;color:var(--pv-mut)}
.pv-p p.more{margin-top:.6rem;font-size:clamp(.9rem,1.25vw,1.1rem)}.pv-p p.more b{display:block;font:500 .72rem ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--pv-fg);opacity:.8}
.pv-p .ic{display:flex;justify-content:center;gap:clamp(1rem,2.4vw,2rem);margin-top:1.4rem}
.pv-p .ic svg{width:clamp(2rem,3.6vw,3rem);height:clamp(2rem,3.6vw,3rem);fill:var(--pv-fg);opacity:.85}
.pv-dock{position:absolute;z-index:4;left:var(--pad,1.5rem);bottom:calc(env(safe-area-inset-bottom,0px) + 1.4rem);display:flex;flex-wrap:wrap;gap:.7rem;opacity:0;translate:0 14px;transition:opacity .8s .8s,translate .9s .8s cubic-bezier(.2,.75,.15,1)}
.pv-btn{display:inline-flex;align-items:center;gap:.55rem;padding:.8rem 1.4rem;border-radius:999px;border:1px solid color-mix(in srgb,var(--pv-fg) 32%,transparent);background:var(--pv-glass);backdrop-filter:blur(8px);color:var(--pv-fg);font:600 1rem/1 "Instrument Sans",system-ui,sans-serif;text-decoration:none;white-space:nowrap;transition:transform .2s,background .2s,color .2s,border-color .2s}
.pv-btn svg{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.pv-btn:hover{transform:translateY(-2px);background:var(--pv-fg);color:var(--pv-ink);border-color:var(--pv-fg)}
.pv-btn.pri{background:var(--acc);border-color:var(--acc);color:var(--bg)}
.pv-btn.pri:hover{background:var(--pv-fg);border-color:var(--pv-fg);color:var(--pv-ink)}
.pv-btn[aria-disabled]{opacity:.4;pointer-events:none}
.pv-hint{position:absolute;z-index:3;right:var(--pad,1.5rem);bottom:calc(env(safe-area-inset-bottom,0px) + 1.4rem);display:flex;flex-direction:column;align-items:center;gap:.4rem;color:var(--pv-mut);font-size:.9rem;pointer-events:none;opacity:0;transition:opacity .6s}
.pv-hint.on{opacity:1}
.pv-hint svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.2;animation:pvb 1.4s ease-in-out infinite}
@keyframes pvb{50%{translate:0 6px}}
.pv-bar{position:absolute;z-index:3;right:calc(var(--pad,1.5rem) * .45);top:50%;translate:0 -50%;height:min(40svh,320px);width:2px;background:color-mix(in srgb,var(--pv-fg) 18%,transparent);pointer-events:none;opacity:0;transition:opacity .8s 1s}
.pv-bar i{position:absolute;inset:0;background:var(--pv-fg);transform:scaleY(0);transform-origin:50% 0}
.pv.go .pv-id,.pv.go .pv-x,.pv.go .pv-dock{opacity:1;translate:0 0}
.pv.go .pv-bar{opacity:1}
.pv-wipe{position:absolute;inset:0;z-index:6;pointer-events:none;display:flex}
.pv-wipe i{flex:1 1 0;margin-inline:-.5px;background:var(--acc);transform:scaleY(0);transform-origin:50% 100%;will-change:transform}
.pv-wl{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.9rem;color:var(--bg);opacity:0;text-align:center;padding:0 1rem}
.pv-wl .n{font:500 .85rem ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em}
.pv-wl b{font:300 clamp(2rem,6vw,5rem)/.9 "Mozilla Headline","Instrument Sans",sans-serif;text-transform:uppercase}
.pv-wl small{font:500 .8rem ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
.pv-fb{display:grid;gap:1.2rem;padding:calc(env(safe-area-inset-top,0px) + 5rem) var(--pad,1.5rem) 7rem;max-width:1200px;margin:0 auto}
.pv-fb img{display:block;width:100%;height:auto;border:1px solid color-mix(in srgb,var(--pv-fg) 20%,transparent)}
@media(max-width:700px){.pv-x span{display:none}.pv-x{padding:.7rem}.pv-btn{padding:.7rem 1.1rem;font-size:.95rem}.pv-hint span{display:none}}
@media(prefers-reduced-motion:reduce){.pv-hint svg{animation:none}}
.pv-stage{contain:layout paint}
.pv-scroll{touch-action:pan-y;-webkit-overflow-scrolling:touch}
.pv-c{transform:translateZ(0)}
/* phones / tablets: no backdrop blur over a WebGL canvas (the costliest thing to redraw every frame): flat colour instead */
@media(pointer:coarse),(max-width:899px){.pv-p,.pv-x,.pv-btn{-webkit-backdrop-filter:none;backdrop-filter:none}.pv-p{will-change:opacity,transform}.pv-btn,.pv-x{transition:background .2s,color .2s,border-color .2s}}
`
let styled = false
const addCss = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s) }
addCss()

/* ---------------------------------------------------------------- helpers */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/* CSS cubic-bezier as an easing function (this is what GSAP's CustomEase.create('x','a,b,c,d') is) */
const bez = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t
  return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; X(t) < x ? (lo = t) : (hi = t) } return Y(t) }
}
const E = { silk: bez(0.45, 0.05, 0.55, 0.95), smooth: bez(0.25, 0.1, 0.25, 1), flow: bez(0.33, 0, 0.2, 1), lin: bez(0.4, 0, 0.6, 1), quad: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)) }
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })

/* ---- which pictures does a project have? ----
   1) assets/images/gallery.json, written by make-gallery.js (any file names, any amount; this is the reliable way, and what a real host needs)
   2) the folder listing of the dev server (Live Server shows one), so dropping files in the folder can work without running anything
   3) the numbered names project-N.0.png, project-N.1.png ... until the first one is missing */
const IMG = /\.(png|jpe?g|webp|avif|gif)$/i
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
function order(files, n) {
  files = files.filter((f) => IMG.test(f) && !/^(logo|_)/i.test(f))
  const num = files.filter((f) => new RegExp('^' + pfxOf(n) + '\\.\\d+\\.', 'i').test(f))
  if (num.length) return num.sort(natural)                                   // the numbered set wins when it exists
  const cov = files.filter((f) => /^cover\./i.test(f)), rest = files.filter((f) => !/^cover\./i.test(f)).sort(natural)
  return [...cov, ...rest]
}
let manifest
const getManifest = () => manifest || (manifest = fetch('assets/images/gallery.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})))
export async function resolveShots(n) {
  const m = await getManifest(), l = m[n] || m[dirOf(n)]
  if (Array.isArray(l) && l.length) return l
  try {
    const base = `assets/images/${dirOf(n)}/`, r = await fetch(base, { cache: 'no-cache' })
    if (r.ok && /text\/html/.test(r.headers.get('content-type') || '')) {
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html')
      const names = [...doc.querySelectorAll('a[href]')].map((a) => decodeURIComponent(a.getAttribute('href').split(/[?#]/)[0]).split('/').pop())
      const files = order(names, n)
      if (files.length) return files.map((f) => base + encodeURIComponent(f))
    }
  } catch (e) {}
  return null
}

async function loadShots(n, first, urls, onFound) {
  if (urls && urls.length) {                                                  // known list: load them all, a few at a time, keep the order
    const out = new Array(urls.length); let next = 0, done = 0
    if (first) { out[0] = first; done = 1; next = 1 }
    onFound && onFound(done)
    const worker = async () => { while (next < urls.length) { const i = next++; out[i] = await loadImg(urls[i]); done++; onFound && onFound(done) } }
    await Promise.all(Array.from({ length: 6 }, worker))
    return out.filter(Boolean)
  }
  const imgs = first ? [first] : []
  let k = imgs.length; onFound && onFound(imgs.length)
  while (k < 24) {
    const batch = await Promise.all(Array.from({ length: 6 }, (_, j) => loadImg(shotSrc(n, k + j))))
    let stop = false
    for (const im of batch) { if (!stop && im) imgs.push(im); else stop = true }
    onFound && onFound(imgs.length)
    if (stop) break
    k += 6
  }
  return imgs
}

/* background that always contrasts with the pictures: measure how light the screenshots are (and especially their top and bottom edges, which
   are what touches the background), then pick a light or a dark gradient tinted with their average colour, and switch the interface colours to match */
function themeFor(imgs) {
  const w = 64, h = 36, c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })
  let r = 0, g = 0, b = 0, n = 0, dk = 0, lt = 0
  for (const im of imgs) {
    x.clearRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h)
    const d = x.getImageData(0, 0, w, h).data
    for (let i = 0; i < w * h; i++) {
      const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], L = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255
      r += R; g += G; b += B; n++
      if (L < 0.25) dk++; else if (L > 0.75) lt++
    }
  }
  r /= n; g /= n; b /= n; dk /= n; lt /= n
  /* average colour -> hue / saturation, used to tint the background so it belongs to the pictures */
  const R = r / 255, G = g / 255, B = b / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn
  let hue = 0
  if (d > 0.001) { hue = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; hue = Math.round((hue * 60 + 360) % 360) }
  let sat0 = d / (1 - Math.abs(mx + mn - 1) + 1e-6)
  if (sat0 < 0.12) { hue = 28; sat0 = 0.1 }                          // pictures are basically grey: a neutral warm tone instead of a random tint
  const light = { fg: '#16120d', ink: '#f7f1e3', mut: 'rgba(22,18,13,.74)', scrim: 'rgba(255,255,255,.72)', glass: 'rgba(255,255,255,.5)', vig: 'rgba(40,28,10,.2)', dark: 0.05, line: 0x2a2118 }
  const dark = { fg: '#f3ede0', ink: '#000', mut: 'rgba(243,237,224,.72)', scrim: 'rgba(0,0,0,.5)', glass: 'rgba(0,0,0,.35)', vig: 'rgba(0,0,0,.6)', dark: 0.3, line: 0xffffff }
  const mid = { fg: '#fbf7ee', ink: '#14100c', mut: 'rgba(251,247,238,.8)', scrim: 'rgba(8,6,4,.5)', glass: 'rgba(0,0,0,.32)', vig: 'rgba(0,0,0,.28)', dark: 0.1, line: 0xffffff }
  const hsl = (s, l) => `hsl(${hue} ${Math.round(s * 100)}% ${l}%)`
  if (dk > 0.55 && lt < 0.06) {                                       // mostly dark pictures: light background
    const s = clamp(sat0, 0.1, 0.4)
    return { ...light, bg: `radial-gradient(ellipse at 50% 38%, ${hsl(s, 97)} 0%, ${hsl(s, 86)} 55%, ${hsl(s, 72)} 100%)` }
  }
  if (lt > 0.55 && dk < 0.06) {                                       // mostly light pictures: dark background
    const s = clamp(sat0, 0.1, 0.4)
    return { ...dark, bg: `radial-gradient(ellipse at 50% 38%, ${hsl(s, 14)} 0%, ${hsl(s, 7)} 60%, #000 100%)` }
  }
  const s = clamp(sat0 * 1.4, 0.22, 0.5)                             // a mix of black and white panels: a mid-tone, so both stay visible
  return { ...mid, bg: `radial-gradient(ellipse at 50% 38%, ${hsl(s, 54)} 0%, ${hsl(s, 42)} 55%, ${hsl(s, 30)} 100%)` }
}

/* ---------------------------------------------------------------- public */
let active = false
export function openProjectViewer(p) {
  if (active) return
  active = true
  addCss()
  const pad2 = (n) => String(n).padStart(2, '0')
  const root = el('div', 'pv'), stage = el('div', 'pv-stage')
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', p.title + ' gallery')
  const tagOrNo = p.tag ? p.tag : pad2(p.n) + ' / ' + pad2(p.total)
  const canvas = el('canvas', 'pv-c'); canvas.setAttribute('aria-hidden', 'true')
  const scroller = el('div', 'pv-scroll'); scroller.tabIndex = 0; scroller.setAttribute('aria-label', 'Scroll to explore ' + p.title)
  const space = el('div', 'pv-space'); scroller.append(space)

  const off = (l) => !l.href || l.href === '#'
  const arrowUp = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg>'
  const dock = el('div', 'pv-dock', p.links.length
    ? p.links.map((l, i) => `<a class="pv-btn${i === 0 && !off(l) ? ' pri' : ''}"${off(l) ? ' aria-disabled="true" title="Coming soon"' : ` href="${esc(l.href)}"${l.ext ? ' target="_blank" rel="noopener"' : ''}`}>${esc(l.text)}${off(l) ? '' : arrowUp}</a>`).join('')
    : '<span class="pv-btn" aria-disabled="true">Not public yet</span>')
  const top = el('div', 'pv-top', `<div class="pv-id"><span class="n">${esc(tagOrNo)}</span><b>${esc(p.title)}</b></div><button class="pv-x" type="button" aria-label="Close gallery"><span>Back to the book</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`)
  const closeBtn = top.querySelector('.pv-x')

  /* the 4 text moments (same as the original: top, centre, centre, bottom) */
  const moments = [
    { pos: 'top', h: p.title, t: (p.tag || 'Project ' + pad2(p.n)) + '. Scroll to explore.' },
    { pos: 'mid', h: 'What it is', t: p.text, more: [['Problem solved', p.problem], ['My role', p.role]] },
    { pos: 'mid', h: 'Built with', icons: p.icons },
    { pos: 'bot', h: 'See it live', t: 'Open the site, or read the code.' },
  ]
  const txt = el('div', 'pv-txt')
  const blocks = moments.map((m) => {
    const b = el('div', 'pv-p ' + m.pos)
    b.append(el('h2', null, esc(m.h)))
    if (m.t) b.append(el('p', null, esc(m.t)))
    ;(m.more || []).filter((r) => r[1]).forEach((r) => b.append(el('p', 'more', '<b>' + esc(r[0]) + '</b> ' + esc(r[1]))))
    if (m.icons && m.icons.length) b.append(el('div', 'ic', m.icons.map((i) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i.d}"/></svg>`).join('')))
    txt.append(b); return b
  })
  const hint = el('div', 'pv-hint', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M19 12l-7 7-7-7"/></svg><span>Scroll</span>')
  const bar = el('div', 'pv-bar'); bar.append(el('i')); const barFill = bar.firstChild

  stage.append(canvas, el('div', 'pv-vig'), txt, scroller, top, dock, hint, bar)
  const wipe = el('div', 'pv-wipe'), panels = Array.from({ length: 7 }, () => el('i'))
  wipe.append(...panels)
  const wl = el('div', 'pv-wl', `<span class="n">${esc(p.tag ? p.tag.toUpperCase() : 'PROJECT ' + pad2(p.n) + ' / ' + pad2(p.total))}</span><b>${esc(p.title)}</b><small>Loading</small>`); wipe.append(wl)
  const wlSmall = wl.querySelector('small'), wlB = wl.querySelector('b')
  root.append(stage, wipe); document.body.append(root)

  /* the page behind is not reachable while the viewer is open */
  const inerted = [...document.body.children].filter((c) => c !== root).map((c) => [c, c.inert]); inerted.forEach(([c]) => { c.inert = true })

  /* ---- wipe transition (Web Animations): panels rise from the bottom to cover, then continue up to reveal ---- */
  const run = (node, from, to, o) => {
    if (RM) { node.style.transform = to; return Promise.resolve() }
    node.style.transform = from
    const a = node.animate([{ transform: from }, { transform: to }], { duration: o.d, delay: o.delay || 0, easing: o.e || 'cubic-bezier(.76,0,.24,1)', fill: 'both' })
    return a.finished.then(() => { node.style.transform = to; a.cancel() }, () => {})
  }
  const cover = () => { panels.forEach((n) => { n.style.transformOrigin = '50% 100%' }); return Promise.all(panels.map((n, i) => run(n, 'scaleY(0)', 'scaleY(1)', { d: 640, delay: i * 55 }))) }
  const reveal = () => { panels.forEach((n) => { n.style.transformOrigin = '50% 0%' }); return Promise.all(panels.map((n, i) => run(n, 'scaleY(1)', 'scaleY(0)', { d: 780, delay: i * 55 }))) }
  const label = (on) => { wl.style.transition = RM ? 'none' : 'opacity .35s'; wl.style.opacity = on ? '1' : '0' }

  /* ---- state shared with the render loop ---- */
  let gfx = null, raf = 0, ro = null, closing = false, introStart = -1
  let sp = 0, ready = false

  let smax = 0                                                                // scroll length, measured on resize (reading scrollHeight every frame forces a layout)
  const measure = () => { smax = scroller.scrollHeight - scroller.clientHeight }
  const finishFrameIO = () => (smax > 0 ? clamp(scroller.scrollTop / smax) : 0)

  /* ---- build the 3D scene once the pictures are here ---- */
  async function build(imgs, theme) {
    const THREE = await import('three')
    const coarse = matchMedia('(pointer:coarse)').matches, lite = coarse || innerWidth < 900
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, alpha: true, depth: true, stencil: false, powerPreference: 'high-performance' })
    let pr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2)                 // resolution is lowered on the fly if the device cannot keep up (see the frame loop)
    renderer.setPixelRatio(pr); renderer.setClearColor(0x000000, 0)

    /* layout: panels as wide as the screenshots' aspect (median), in 1 to 4 rows, so 30 pictures make a wall instead of a thin ring */
    const asp = imgs.map((i) => i.naturalWidth / i.naturalHeight).sort((x, y) => x - y)
    const A = clamp(asp[Math.floor(asp.length / 2)], 0.35, 2.8), R = 2.5, circ = 2 * Math.PI * R
    let list = imgs.slice(); while (list.length < 4) list = list.concat(imgs)
    const N = list.length
    let best = null
    for (let r = 1; r <= 4; r++) {
      const per = Math.max(4, Math.ceil(N / r)), pw = circ / per, hh = (r * pw) / A, cost = Math.abs(hh - 1.9) + (per > 18 ? 0.4 : 0)
      if (!best || cost < best.cost) best = { rows: r, per, pw, rowH: pw / A, cost }
    }
    const { rows, per: PER_ROW, pw: panelW, rowH } = best, H = rows * rowH
    const mobile = innerWidth < 768
    const cw = Math.round((N <= 8 ? 1280 : N <= 16 ? 1024 : 768) * (lite ? 0.75 : 1)), ch = Math.round(cw / A), gap = Math.max(2, Math.round(cw * 0.006))
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    const texOf = new Map()                                                    // one texture per picture, reused if a cell repeats it
    const texFor = (im) => {
      if (texOf.has(im)) return texOf.get(im)
      const c = document.createElement('canvas'); c.width = cw; c.height = ch
      const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, cw, ch); x.imageSmoothingQuality = 'high'
      const w = cw - gap * 2, h = ch - gap * 2, s = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / s, sh = h / s     // cover-fit
      x.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, gap, gap, w, h)
      const t = new THREE.CanvasTexture(c)
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter
      t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true
      texOf.set(im, t); return t
    }
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(mobile ? 50 : 45, 1, 0.1, 100)
    const U = { uDark: { value: theme.dark }, uFade: { value: 0 } }
    const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
    const frag = 'uniform sampler2D tMap; uniform float uDark; uniform float uFade; varying vec2 vUv; void main(){ vec2 uv = vUv; if(!gl_FrontFacing) uv.x = 1.0 - uv.x; vec3 c = texture2D(tMap, uv).rgb * (1.0 - uDark); gl_FragColor = vec4(c, uFade); }'
    const mats = new Map(), geos = []
    const cyl = new THREE.Group(); cyl.rotation.y = 0.5; scene.add(cyl)
    for (let i = 0; i < rows * PER_ROW; i++) {
      const im = list[i % N], row = Math.floor(i / PER_ROW), col = i % PER_ROW
      if (!mats.has(im)) mats.set(im, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { tMap: { value: texFor(im) }, uDark: U.uDark, uFade: U.uFade }, vertexShader: vert, fragmentShader: frag }))
      const g = new THREE.CylinderGeometry(R, R, rowH, lite ? 8 : 14, 1, true, col * ((Math.PI * 2) / PER_ROW), (Math.PI * 2) / PER_ROW)
      const m = new THREE.Mesh(g, mats.get(im)); m.position.y = H / 2 - rowH / 2 - row * rowH
      geos.push(g); cyl.add(m)
    }

    try { texOf.forEach((t) => renderer.initTexture(t)) } catch (e) {}          // upload to the GPU now, behind the cover, so the first frames do not hitch

    /* speed lines: 12 curved strokes around the cylinder, visible only while it spins */
    const PN = 12, SEG = 20, PR = R + 0.8, SPAN = 0.3, parts = []
    for (let i = 0; i < PN; i++) {
      const top = i < PN / 2, y = top ? H * 0.7 + Math.random() * H * 0.3 : -H + Math.random() * H * 0.3
      const g = new THREE.BufferGeometry(), pos = new Float32Array((SEG + 1) * 3)
      const attr = new THREE.BufferAttribute(pos, 3); attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', attr)
      const m = new THREE.LineBasicMaterial({ color: theme.line, transparent: true, opacity: 0 })
      const line = new THREE.Line(g, m); line.frustumCulled = false
      const u = { base: (i / PN) * Math.PI * 2, y, speed: 0.5 + Math.random(), attr, m }
      for (let j = 0; j <= SEG; j++) { const a = u.base + SPAN * (j / SEG); pos[j * 3] = Math.cos(a) * PR; pos[j * 3 + 1] = y; pos[j * 3 + 2] = Math.sin(a) * PR }
      scene.add(line); parts.push(u)
    }

    /* camera path (exactly the original keyframes): from, then each segment's target, duration and easing */
    const Z = innerWidth < 768 ? 6 : innerWidth < 1024 ? 7 : 8
    const keys = [
      { to: [0, 0, Z], d: 1, e: E.silk }, { to: [0, 5, 5], d: 1, e: E.flow }, { to: [1.5, 2, 2], d: 2, e: E.lin },
      { to: [0.5, 0, 0.8], d: 3.5, e: E.quad }, { to: [-6, -1, Z], d: 1, e: E.smooth },
    ]
    const TOTAL = keys.reduce((s, k) => s + k.d, 0)
    const camAt = (pr, out) => {
      let t = clamp(pr) * TOTAL, from = [0, 0, 8]
      for (const k of keys) {
        if (t <= k.d) { const e = k.e(t / k.d); out[0] = from[0] + (k.to[0] - from[0]) * e; out[1] = from[1] + (k.to[1] - from[1]) * e; out[2] = from[2] + (k.to[2] - from[2]) * e; return out }
        t -= k.d; from = k.to
      }
      out[0] = from[0]; out[1] = from[1]; out[2] = from[2]; return out
    }

    let W = 0, Hh = 0, mult = 1, force = true, solid = false
    const resize = () => {
      W = root.clientWidth; Hh = root.clientHeight; if (!W || !Hh) return
      renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.updateProjectionMatrix()
      /* portrait screens: pull the camera back so a whole panel still fits in the width */
      const need = (panelW * 1.15) / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) + R
      mult = clamp(need / Z, 1, 2); measure(); force = true
    }
    ro = new ResizeObserver(resize); ro.observe(root); resize()

    const ROT = 28.27, cp = [0, 0, 8]
    let last = performance.now(), lastRot = cyl.rotation.y, lastSp = -1, lastF = -1, ema = 16.7, coolUntil = 0
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const raw = now - last, dt = Math.min(0.05, raw / 1000); last = now
      const target = finishFrameIO()
      sp += (target - sp) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(target - sp) < 1e-4) sp = target

      /* cinematic intro: starts when the wipe starts to open */
      let f = 0
      if (introStart >= 0 && !RM) { const t = clamp((now - introStart) / 2400); f = Math.pow(1 - t, 3) }
      else if (introStart < 0 && !RM) f = 1
      U.uFade.value = RM ? 1 : clamp(1 - f * 1.15)
      /* once the picture is fully faded in nothing is see-through any more: drop alpha blending and sorting for every panel */
      if (!solid && U.uFade.value >= 1) { solid = true; mats.forEach((m) => { m.transparent = false; m.depthWrite = true }) }

      camAt(sp, cp)
      camera.position.set(cp[0] * mult, cp[1] * mult + 1.6 * f, cp[2] * mult + 6 * f); camera.lookAt(0, 0, 0)
      cyl.rotation.y = 0.5 + ROT * sp + 2.4 * f

      /* speed lines follow how fast the cylinder turns (per 60 Hz frame, like the original) */
      const vel = (cyl.rotation.y - lastRot) / Math.max(dt * 60, 0.001); lastRot = cyl.rotation.y
      const spinning = Math.abs(vel) > 0.0001, sp100 = Math.abs(vel) * 100
      let lines = 0
      for (const u of parts) {
        const goal = spinning && !RM ? Math.min(sp100 * 3, 0.95) : 0
        u.m.opacity += (goal - u.m.opacity) * 0.15; if (u.m.opacity < 0.003 && goal === 0) u.m.opacity = 0
        if (u.m.opacity > lines) lines = u.m.opacity
        if (spinning) {
          u.base += vel * u.speed * 1.5
          const a = u.attr.array
          for (let j = 0; j <= SEG; j++) { const ang = u.base + SPAN * (j / SEG); a[j * 3] = Math.cos(ang) * PR; a[j * 3 + 1] = u.y; a[j * 3 + 2] = Math.sin(ang) * PR }
          u.attr.needsUpdate = true
        }
      }
      /* nothing moved (no scroll, intro over, lines gone): do not redraw, so the phone stays cool and the next scroll starts at full speed */
      if (!(force || sp !== lastSp || f !== lastF || spinning || lines > 0)) return
      force = false; lastSp = sp; lastF = f
      renderer.render(scene, camera)

      /* adaptive resolution: if frames take longer than ~24 ms, lower the pixel ratio a little (never below 0.8) until it is smooth again */
      if (raw < 100) ema += (raw - ema) * 0.1
      if (ema > 24 && pr > 0.8 && now > coolUntil) { pr = Math.max(0.8, pr - 0.2); renderer.setPixelRatio(pr); renderer.setSize(W, Hh, false); coolUntil = now + 900; ema = 16.7; force = true }

      /* text moments: each owns a quarter of the scroll window of a 5-screen page (the original's maths), fade in 20% / hold 60% / fade out 20%; the last one stays */
      const raw4 = sp * 4 / 1.25
      blocks.forEach((b, i) => {
        const l = clamp(raw4 - i), o = l < 0.2 ? E.smooth(l / 0.2) : l < 0.8 ? 1 : E.smooth((1 - l) / 0.2)
        const os = o.toFixed(3); if (b._o === os) return; b._o = os
        const y = (1 - o) * 16 * (l < 0.5 ? 1 : -1)
        b.style.opacity = os; b.style.transform = `translate3d(-50%,${y.toFixed(1)}px,0)`; b.style.visibility = o < 0.004 ? 'hidden' : 'visible'
      })
      barFill.style.transform = `scaleY(${sp.toFixed(4)})`
      hint.classList.toggle('on', ready && introStart >= 0 && sp < 0.03)
    }
    gfx = {
      start() { last = performance.now(); raf = requestAnimationFrame(frame) },
      dispose() {
        cancelAnimationFrame(raf); ro && ro.disconnect()
        geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); texOf.forEach((t) => t.dispose()); parts.forEach((u) => u.m.dispose())
        scene.traverse((o) => { if (o.isLine) o.geometry.dispose() })
        renderer.dispose(); renderer.forceContextLoss()
      },
    }
    gfx.start()
  }

  /* simple gallery when WebGL / three.js is not available */
  function fallback(imgs) {
    scroller.replaceChildren(); const fb = el('div', 'pv-fb')
    imgs.forEach((im, i) => { const g = new Image(); g.src = im.src; g.alt = p.title + ' screenshot ' + (i + 1); fb.append(g) }); scroller.append(fb)
    blocks.forEach((b) => b.remove()); hint.remove(); bar.remove()
  }

  /* ---- close ---- */
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (e.key !== 'Tab') return
    const f = [...root.querySelectorAll('a[href],button,[tabindex="0"]')].filter((n) => !n.hasAttribute('aria-disabled') && n.offsetParent !== null)
    if (!f.length) return
    const i = f.indexOf(document.activeElement)
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus() }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus() }
  }
  async function close() {
    if (closing) return; closing = true
    root.classList.remove('go'); wlB.textContent = 'Back to the book'; wlSmall.textContent = 'Closing'
    /* always finish: whatever fails in the middle, the viewer is removed and the page is given back */
    try {
      await cover(); label(true)
      txt.style.display = 'none'; hint.style.display = 'none'; bar.style.display = 'none'      /* the text panels force visibility:visible, so they must be hidden explicitly */
      try { gfx && gfx.dispose() } catch (e) {}
      gfx = null
      stage.classList.remove('on'); removeEventListener('keydown', onKey, true)
      inerted.forEach(([c, v]) => { c.inert = v; c.style.visibility = c._pvVis || '' })
      try { (p.trigger && p.trigger.isConnected ? p.trigger : document.body).focus({ preventScroll: true }) } catch (e) {}
      await new Promise((r) => setTimeout(r, RM ? 0 : 260)); label(false)
      await reveal()
    } catch (e) { console.warn('project viewer: close', e) }
    finally {
      removeEventListener('keydown', onKey, true)
      inerted.forEach(([c, v]) => { c.inert = v; c.style.visibility = c._pvVis || '' })
      root.remove(); active = false
    }
  }
  closeBtn.addEventListener('click', close)
  addEventListener('keydown', onKey, true)

  /* ---- open: cover the screen, load, then reveal with the intro ---- */
  ;(async () => {
    const covered = cover().then(() => { stage.classList.add('on'); label(true); inerted.forEach(([c]) => { c._pvVis = c.style.visibility; c.style.visibility = 'hidden' }) })
    const imgsP = loadShots(p.n, p.first, p.shots, (n) => { wlSmall.textContent = 'Loading · ' + n + (n === 1 ? ' picture' : ' pictures') })
    const [imgs] = await Promise.all([imgsP, covered])
    if (!imgs.length) { close(); return }
    const theme = themeFor(imgs)
    root.style.setProperty('--pv-fg', theme.fg); root.style.setProperty('--pv-ink', theme.ink); root.style.setProperty('--pv-mut', theme.mut); root.style.setProperty('--pv-glass', theme.glass); root.style.setProperty('--pv-scrim', theme.scrim); root.style.setProperty('--pv-vig', theme.vig)
    stage.style.background = theme.bg
    try { await build(imgs, theme) } catch (err) { console.warn('project viewer: 3D unavailable, showing the plain gallery', err); fallback(imgs); gfx = null }
    ready = true
    await new Promise((r) => setTimeout(r, RM ? 0 : 250))
    label(false); introStart = performance.now(); root.classList.add('go')
    scroller.focus({ preventScroll: true })
    await reveal()
  })()
}