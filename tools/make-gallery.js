/* Writes assets/images/gallery.json: the list of pictures of every project, so the 3D gallery can show ALL the files in a project folder
   (any file names, any amount). Run it once, and again whenever you add, remove or rename pictures:

       node tools/make-gallery.js

   Run it from the project folder (the one with index.html). Folders are assets/images/project1, project2, project3 ... and assets/images/bestproject (bestproject-1.0.png, bestproject-1.1.png ...)
   Order: natural order of the file names (2 before 10). The first picture is the one on the book page.
   - a file called cover.png (or .jpg ...) always goes first
   - if a folder has files named project-N.0.png, project-N.1.png ..., only those are used (like project1, 3 and 4 now)
   - files starting with "logo" or "_" are skipped */
const fs = require('fs'), path = require('path')
const root = path.join(__dirname, '..', 'assets', 'images'), IMG = /\.(png|jpe?g|webp|avif|gif)$/i, out = {}
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
for (const d of fs.readdirSync(root, { withFileTypes: true })) {
  const m = /^project(\d+)$/i.exec(d.name) || (/^bestproject$/i.test(d.name) ? [0, 'best'] : null)
  if (!d.isDirectory() || !m) continue
  const n = m[1], pfx = n === 'best' ? 'bestproject-1' : 'project-' + n
  let files = fs.readdirSync(path.join(root, d.name)).filter((f) => IMG.test(f) && !/^(logo|_)/i.test(f))
  const num = files.filter((f) => new RegExp('^' + pfx + '\\.\\d+\\.', 'i').test(f))
  if (num.length) files = num.sort(natural)
  else { const cov = files.filter((f) => /^cover\./i.test(f)); files = [...cov, ...files.filter((f) => !/^cover\./i.test(f)).sort(natural)] }
  if (files.length) out[n] = files.map((f) => 'assets/images/' + d.name + '/' + encodeURIComponent(f))
  console.log(d.name + ': ' + files.length + ' pictures')
}
fs.writeFileSync(path.join(root, 'gallery.json'), JSON.stringify(out, null, 1))
console.log('written assets/images/gallery.json')