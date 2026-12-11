# Levy Manzano | Personal IT Portfolio

Portfolio of **Levy Manzano**, a third-year BS Information Technology student (Cavite State University, Bacoor) looking for a web developer internship.

**Live site:** https://portfolio.levyproject.workers.dev/
**Source code:** https://github.com/lev-ackerman-com/portfolio
**Resume:** [PDF](assets/resume/Levy-Manzano-Resume.pdf) · [DOCX](assets/resume/Levy-Manzano-Resume.docx)

## Sections

| Section | What it has |
|---|---|
| Hero | Name, target role, short bio, resume (view / download), GitHub and LinkedIn links |
| About | Who I am and what I build |
| Skills | Logo grid plus skills grouped into Languages, Front-end, Back-end and databases, Cloud / DevOps and tools |
| Experience | Education, project experience and what I am looking for |
| Work | Six projects shown as a 3D book. Each has a description, tech stack and live / source links, and opens a 3D screenshot gallery |
| Play | Interactive 3D keyboard, draggable logo keycaps and a live "wall" of visitor notes |
| Contact | Email, social links and a validated contact form |

## Projects

Levy Streaming (best project) · Omen (Android app) · Barra's Transportation · Noirwear Inventory · Levywear · Noirwear Store

## Tech stack

HTML, CSS, vanilla JavaScript (ES modules), Three.js, anime.js, WebGL2, Firebase Firestore (visitor wall), Cloudflare (hosting).

## Run it locally

No build step. Open the folder in VS Code and start the **Live Server** extension on `index.html`
(or run `npx serve .`). Opening the file directly can block the ES modules and the 3D keyboard model.

## Project structure

```
index.html            content (search <!-- EDIT --> for the parts to change)
LICENSE               source-available license (all rights reserved)
README.md
build.mjs             npm run build -> dist/ (minify, obfuscate, encode, hash)
package.json
css/
  style.css           theme variables at the top (:root), then all sections
js/
  script.js           theme toggle, name, starfield, logo, keyboard, motion, contact form, LINKS (GitHub / LinkedIn)
  work-book.js        the 3D book for Selected work (phones: Open / Close projects)
  project-viewer.js   full-screen 3D gallery that opens from the book
  keyboard3d.js       three.js keyboard in Play
  play-wall.js        Firestore "wall" of notes
  fluid.js            water ripple background (light theme)
  vendor/
    anime.min.js      anime.js (animations)
    leafthrough.js    LeafThrough page-turn library (MIT)
tools/
  make-gallery.js     node tools/make-gallery.js  ->  writes assets/images/gallery.json
legal/
  NOTICE.txt          short copyright notice
  THIRD-PARTY-NOTICES.txt   credits and licenses of the libraries used
assets/
  icons/              favicon.svg / .ico, PNG icons, apple-touch-icon, site.webmanifest
  images/             project screenshots (projectN/), gallery.json
  keyboard/           3D keycap model
  musics/             background music
  resume/             PDF and DOCX
```

## Build for deploy

```
npm install       # once
npm run build     # writes ./dist (your source files are not touched)
```

`build.mjs` bundles, minifies, obfuscates and base64-encodes the JS, minifies the CSS and HTML, and names the files by content hash (no sourcemaps).
Cloudflare: build command `npm install && npm run build`, deploy command `npx wrangler deploy` (`wrangler.jsonc` points to `./dist`).
Add `node_modules` and `dist` to `.gitignore`. If you add a `_headers` file with a Content-Security-Policy, `script-src` must allow `blob:` (the encoded modules load through a Blob URL).

## Editing

* **GitHub / LinkedIn links:** change `LINKS` at the top of `script.js`. The hero and Contact section both read from it.
* **Certifications, hackathons, coursework:** copy the commented `<li class="tl-i">` template at the bottom of the Experience section in `index.html`.
* **Problem solved / my role per project:** the `data-problem` and `data-role` attributes on each project `<li class="card">` in `index.html`.
* **Project pictures:** put screenshots in `assets/images/projectN/` and run `node tools/make-gallery.js`.

## Accessibility and responsiveness

Semantic landmarks, a sticky nav with a mobile menu, visible focus styles, ARIA labels on icon buttons, `prefers-reduced-motion` support, light theme by default (dark is a toggle the visitor chooses), and a responsive layout from phones to wide desktops. Heavy effects (water background, scroll motion) switch off on phones.

## Security note

There are no `.env` files and no secrets in this repository. `play-wall.js` contains a Firebase **web** config. Unlike a server secret, this key is meant to be public (every visitor's browser needs it), so it cannot be hidden in an environment variable on a static site. Access is controlled by the Firestore security rules in the Firebase console (create-only for the `wall` collection), and the key is restricted to this site's domain in Google Cloud. Do not put any server keys in this repo.

## Credits

* 3D book: [LeafThrough](https://github.com/dmtrbrl/leafthrough) by Dmytro Barylo (MIT)
* Project viewer: based on Codrops "Cinematic 3D Scroll Experiences with GSAP" by Joseph Santa Maria (MIT)
* Water ripples: idea from tahabakri/webgl-fluid-lab (MIT)
* Name wordmark: "Creative Agency Website Template" by 8B (MIT)
* Motion kit: SERRAFORM template, [anime.js](https://animejs.com) 4.5 (MIT)
* Logos: [Simple Icons](https://simpleicons.org)

© Levy Manzano