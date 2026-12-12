/* Opening screen. Markup is at the top of <body> in index.html. No WebGL: HTML + CSS animation only (see css/intro.css).
   Grid, glows, rings and the strip are added here. The name is split into letters so each one can rise in. "Open Portfolio" is the click browsers need before allowing sound,
   so the music starts there. The text lifts away, the screen slides up like a curtain and the page is revealed.
   script.js waits for 'portfolio:open' to play the name animation. */
(() => {
  const root = document.documentElement, el = document.getElementById('intro')
  if (!el || !root.hasAttribute('data-intro')) return
  const btn = el.querySelector('#intro-open'), title = el.querySelector('h2')
  const rm = matchMedia('(prefers-reduced-motion:reduce)').matches
  const behind = [...document.querySelectorAll('body > header, body > main, body > footer')]
  const lock = (on) => behind.forEach((n) => { n.inert = on })
  lock(true)
  try { scrollTo(0, 0) } catch (e) {}

  /* decoration (added here so index.html stays small): grid, glows, turning rings, scrolling strip */
  const add = (cls, html, before) => { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); if (html) d.innerHTML = html; el.insertBefore(d, before || el.firstChild); return d }
  const ui = el.querySelector('.bk-ui')
  const things = 'Web developer · Front-end · Back-end · Cloudflare Workers · Firebase · Kotlin · Three.js · '
  add('bk-marquee', '<div class="bk-track"><span>' + things + things + '</span><span>' + things + things + '</span></div>', ui)
  add('bk-rings', '<i class="bk-ring r3"></i><i class="bk-ring r2"></i><i class="bk-ring r1"></i>', el.firstChild)
  add('bk-glow b', '', el.firstChild); add('bk-glow a', '', el.firstChild); add('bk-grid', '', el.firstChild)

  /* letters: <span class="bk-w"><span class="bk-ch" style="--i:n">L</span>...</span> per word (words never break in the middle) */
  if (title && !rm) {
    const text = title.textContent.trim(); let i = 0
    title.setAttribute('aria-label', text); title.textContent = ''
    text.split(/\s+/).forEach((word, wi) => {
      if (wi) title.append(' ')
      const w = document.createElement('span'); w.className = 'bk-w'; w.setAttribute('aria-hidden', 'true')
      for (const c of word) { const s = document.createElement('span'); s.className = 'bk-ch'; s.style.setProperty('--i', i++); s.textContent = c; w.append(s) }
      title.append(w)
    })
    const line = document.createElement('div'); line.className = 'bk-line'; line.setAttribute('aria-hidden', 'true'); title.after(line)
  } else if (title) {
    const line = document.createElement('div'); line.className = 'bk-line'; line.setAttribute('aria-hidden', 'true'); title.after(line)
  }

  let opened = false
  btn.addEventListener('click', () => {
    if (opened) return; opened = true
    btn.disabled = true
    try { window.__music && window.__music.start() } catch (e) {}
    el.classList.add('bk-go')                                   /* text lifts away */
    setTimeout(() => {
      lock(false); try { scrollTo(0, 0) } catch (e) {}
      el.classList.add('bk-out'); root.setAttribute('data-opened', ''); dispatchEvent(new Event('portfolio:open'))   /* curtain slides up */
    }, rm ? 0 : 500)
    setTimeout(() => { root.removeAttribute('data-intro'); el.remove() }, rm ? 350 : 1600)
  })
  try { btn.focus({ preventScroll: true }) } catch (e) {}
})()