/* Levy's portfolio build -> ./dist   (your source files are NOT touched)
     npm install      (once)
     npm run build    (every time before you deploy)
   Cloudflare: Build command  npm install && npm run build
               Deploy command npx wrangler deploy --assets=./dist --name portfolio   (use your own worker name)

   What it does, automatically:
     - classic <script src="js/..."> tags in index.html (anime, script, fluid) -> ONE file  assets/m-<hash>.js
         minified + obfuscated + base64-encoded (vendor files are only minified/encoded, never obfuscated)
     - <script type="module" src="js/..."> tags (work-book, play-wall, keyboard3d) -> each bundled with esbuild
         (imports and ./vendor/leafthrough.js are merged in), minified + obfuscated + base64-encoded  assets/e-<hash>.js
         (three.js and the Firebase CDN imports stay external, exactly as in your source)
     - css/*.css linked in index.html -> ONE minified file  assets/s-<hash>.css   (url(...) paths are rebased)
     - index.html -> minified, then base64-encoded inside a tiny shell page (title, icons, theme-color, viewport,
         import map stay readable in the shell so browser tabs, share cards and three.js still work)
     - NO sourcemaps. File names are content hashes, so a changed file gets a new name by itself (cache safe).
   Everything else (images, keyboard model, music, resume, favicon...) is copied as is.
   tools/, README, node_modules, dist, package files are left out. */
import { build, transform } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from 'html-minifier-terser';
import JavaScriptObfuscator from 'javascript-obfuscator';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(ROOT, 'dist');
const SKIP = new Set(['dist', 'node_modules', 'tools', 'build.mjs', 'package.json', 'package-lock.json', 'README.md', 'firestore.rules', 'worker', 'wrangler.jsonc', '.dev.vars', '.git', '.gitignore', '.DS_Store']);
/* NEVER publish secrets or notes. Anything in dist/ is downloadable by anyone. */
const SECRET = (rel) => /(^|\/)(firebase-adminsdk|serviceaccount|service-account)[^/]*\.json$/i.test(rel) || /(^|\/)\.env/i.test(rel) || /(^|\/)README\.(txt|md)$/i.test(rel) || /\.(pem|key)$/i.test(rel);
const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 8);
const read = (r) => readFile(path.join(ROOT, r), 'utf8');
const isVendor = (r) => r.startsWith('js/vendor/') || /\.min\.js$/.test(r);
const stripMap = (s) => s.replace(/\/\/[#@] sourceMappingURL=\S+/g, '');

/* ---------- JS helpers ---------- */
const obfuscate = (code, isModule) =>
  JavaScriptObfuscator.obfuscate(code, {
    compact: true,
    target: 'browser',
    sourceType: isModule ? 'module' : 'script',
    controlFlowFlattening: false,   // keeps the 60-120 fps loops (keycaps, wall, 3D) fast
    deadCodeInjection: false,
    renameGlobals: false,           // the page's inline scripts / HTML still find what they need
    selfDefending: false,
    debugProtection: false,
    stringArray: true,
    stringArrayThreshold: 1,
    stringArrayEncoding: ['base64'],
    stringArrayRotate: true,
    stringArrayShuffle: true
  }).getObfuscatedCode();

/* classic script: base64 -> indirect eval (global scope, like a normal <script>) */
const encodeClassic = (code) => {
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  return `(()=>{const b=atob("${b64}"),u=Uint8Array.from(b,c=>c.charCodeAt(0));(0,eval)(new TextDecoder().decode(u))})();`;
};
/* ES module: eval cannot run import/export, so the decoded code is loaded as a Blob module.
   Bare imports ('three') still go through the page's import map, https imports (Firebase) work as before. */
const encodeModule = (code) => {
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  return `const b=atob("${b64}"),u=Uint8Array.from(b,c=>c.charCodeAt(0)),l=URL.createObjectURL(new Blob([u],{type:"text/javascript"}));import(l).catch(e=>console.error(e)).finally(()=>setTimeout(()=>URL.revokeObjectURL(l),3e4));`;
};

const JS = { loader: 'js', minify: true, target: 'es2020', legalComments: 'none' };

await rm(OUT, { recursive: true, force: true });
await mkdir(path.join(OUT, 'assets'), { recursive: true });
const put = async (prefix, ext, code) => { const name = `assets/${prefix}-${hash(code)}.${ext}`; await writeFile(path.join(OUT, name), code); return name; };

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name), rel = path.relative(ROOT, p).split(path.sep).join('/');
    if (SECRET(rel)) continue;
    e.isDirectory() ? await walk(p, out) : out.push(rel);
  }
  return out;
}

const files = await walk(ROOT);
let html = await read('index.html');

/* ---------- what index.html uses, in order ---------- */
const scriptTags = [...html.matchAll(/<script\b[^>]*?\bsrc="(js\/[^"?]+)"[^>]*>\s*<\/script>/g)].map((m) => ({ src: m[1], module: /type="module"/.test(m[0]) }));
const classic = scriptTags.filter((s) => !s.module).map((s) => s.src);
const modules = scriptTags.filter((s) => s.module).map((s) => s.src);
const mainCss = [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]).filter((t) => /rel="stylesheet"/.test(t)).map((t) => (t.match(/href="(css\/[^"?]+)"/) || [])[1]).filter(Boolean);
if (!scriptTags.length) throw new Error('No <script src="js/..."> found in index.html.');

/* ---------- 1) classic bundle: vendor (raw) + our code (minified + obfuscated), in index.html order ---------- */
const parts = [];
for (const r of classic) {
  const src = await read(r);
  parts.push(isVendor(r) ? stripMap(src) : obfuscate((await transform(src, JS)).code, false));
}
/* LeafThrough is an ES module imported by work-book.js. The 600 KB library is NOT obfuscated: it is built once
   as a global (window.__LT) here, and work-book.js reads it from there (see the plugin below). */
const LT = 'js/vendor/leafthrough.js';
if (files.includes(LT)) {
  const r = await build({ entryPoints: [path.join(ROOT, LT)], bundle: true, write: false, format: 'iife', globalName: '__LT', minify: true, target: 'es2020', legalComments: 'none' });
  parts.push(`${stripMap(r.outputFiles[0].text)};window.__LT=__LT;`);
}
const mName = await put('m', 'js', encodeClassic(parts.join('\n;\n')));

/* ---------- 2) module bundles ---------- */
const ltPlugin = {
  name: 'leafthrough-global',
  setup(b) {
    b.onResolve({ filter: /(^|\/)leafthrough\.js$/ }, (a) => ({ path: a.path, namespace: 'lt-global' }));
    b.onLoad({ filter: /.*/, namespace: 'lt-global' }, () => ({ contents: 'const L = window.__LT; export const LeafThrough = L.LeafThrough; export const LeafThroughObject = L.LeafThroughObject; export const DEFAULT_PAGE_ASPECT = L.DEFAULT_PAGE_ASPECT; export const DEFAULT_SPREAD_QUERY = L.DEFAULT_SPREAD_QUERY; export const defaultPageLabel = L.defaultPageLabel; export const withSoftBasicShadows = L.withSoftBasicShadows;', loader: 'js' }));
  }
};
const modNames = [];
for (const r of modules) {
  const res = await build({
    entryPoints: [path.join(ROOT, r)], bundle: true, write: false, format: 'esm', minify: true, target: 'es2022', legalComments: 'none',
    external: ['three', 'three/*', 'https://*', 'http://*'], plugins: [ltPlugin]
  });
  modNames.push(await put('e', 'js', encodeModule(obfuscate(res.outputFiles[0].text, true))));
}

/* ---------- 3) css (moved from css/ to assets/, so relative url(...) must be rebased) ---------- */
const rebaseCss = (src, fromRel, toDir = 'assets') =>
  src.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, target) => {
    if (/^(data:|https?:\/\/|\/\/|#|%23|\/)/.test(target)) return m;
    const fromRoot = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), target));
    return `url(${q}${path.posix.relative(toDir, fromRoot)}${q})`;
  });
const cssMin = async (src) => (await transform(src, { loader: 'css', minify: true, legalComments: 'none' })).code;
const sName = mainCss.length ? await put('s', 'css', await cssMin((await Promise.all(mainCss.map(async (r) => rebaseCss(await read(r), r)))).join('\n'))) : null;

/* ---------- 4) index.html ---------- */
html = html.replace(/[ \t]*<script\b[^>]*?\bsrc="js\/[^"]+"[^>]*>\s*<\/script>[ \t]*\n?/g, '');
html = html.replace('</body>', `<script src="${mName}"></script>\n${modNames.map((n) => `<script type="module" src="${n}"></script>`).join('\n')}\n</body>`);
if (sName) {
  html = html.replace(/[ \t]*<link\b(?=[^>]*rel="stylesheet")(?=[^>]*href="css\/)[^>]*>[ \t]*\n?/g, '');
  html = html.replace('</head>', `<link rel="stylesheet" href="${sName}">\n</head>`);
}
if (/(?:src|href)="(?:js|css)\//.test(html)) throw new Error('index.html still points to js/ or css/ files. A tag was not recognised.');

/* head bits kept readable in the shell page: tab title, icons, manifest, theme colours, viewport, import map */
const pickAll = (re) => [...html.matchAll(re)].map((m) => m[0]);
const shellHead = [
  ...pickAll(/<title>[\s\S]*?<\/title>/g),
  ...pickAll(/<meta\s+name="viewport"[^>]*>/g),
  ...pickAll(/<meta\s+name="description"[^>]*>/g),
  ...pickAll(/<meta\s+name="theme-color"[^>]*>/g),
  ...pickAll(/<link\b[^>]*rel="(?:icon|shortcut icon|apple-touch-icon|manifest)"[^>]*>/g),
  ...pickAll(/<script\s+type="importmap">[\s\S]*?<\/script>/g)
].join('\n');

html = await minify(html, {
  collapseWhitespace: true,
  conservativeCollapse: true,      // keeps one space between inline items, so nothing sticks together
  removeComments: true,            // the <!-- EDIT --> notes never reach the public file
  removeRedundantAttributes: true,
  removeEmptyAttributes: true,
  minifyCSS: true,
  minifyJS: false
});

const encoded = Buffer.from(html, 'utf8').toString('base64');
const packedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
${shellHead}
</head>
<body>
<script>
const binary = atob("${encoded}");
const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
document.open();
document.write(new TextDecoder().decode(bytes));
document.close();
</script>
</body>
</html>`;
await writeFile(path.join(OUT, 'index.html'), packedHtml);

/* ---------- 5) everything else as is ---------- */
for (const r of files) {
  if (r === 'index.html' || /^(js|css)\/.+\.(js|css)$/.test(r)) continue;
  await mkdir(path.dirname(path.join(OUT, r)), { recursive: true });
  await cp(path.join(ROOT, r), path.join(OUT, r));
}

console.log(`dist ready: ${mName}, ${modNames.join(', ')}${sName ? ', ' + sName : ''}. ${modules.length} module(s) bundled, no sourcemaps.`);