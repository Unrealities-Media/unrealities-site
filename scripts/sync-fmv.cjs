const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { publicFile, catalogCSV } = require('./fmv-public.cjs')

const root = path.resolve(__dirname, '..')
const target = path.join(root, 'fmv/games')
const standalone = process.argv.includes('--check-public')
const check = standalone || process.argv.includes('--check')
const source = standalone ? target : path.resolve(root, '../fmv-games')

// Only these paths may be read from the private repository. The three exports
// mix catalog and editorial data, so approve the public result before upload.
const reviewed = {
  'data/games.json': '0131d3b441d3be80e6b8c13a276a522b55cd95f97c937d38db553d8042c4bd19',
  'data/console-priority.json': '558ccfbc62c142ad35017944834c79814104467c72c48d13cf9d2c59d27df078',
  'data/rip-fmv-series.json': '0de362a501a2501d0266937bd7b498718b91b1268a45080a08ec13b5bad9f6f6'
}
const files = [
  ...Object.keys(reviewed),
  'index.html', 'game.html', 'timeline.html', 'titans.html', 'collect.html', 'channel.html', 'rip-fmv.html',
  'css/channel.css', 'css/game.css', 'css/platforms.css', 'css/rip-badge.css',
  'css/rip-fmv.css', 'css/style.css', 'css/unrealities.css',
  'js/app.js', 'js/art.js', 'js/channel.js', 'js/classification.js', 'js/game-data.js', 'js/game.js',
  'js/platform-data.js', 'js/platforms.js', 'js/priority-data.js', 'js/rip-fmv.js',
  'js/series-data.js', 'js/systems.js', 'js/timeline.js', 'js/titans.js',
  'data/hardware-prices.json', 'tools/capture/store_prices.json'
]

function readSource(name) {
  const file = path.join(source, name)
  if (fs.realpathSync(file) !== file || !fs.lstatSync(file).isFile()) {
    throw Error('FMV input must be a regular file without symlinks: ' + name)
  }
  return fs.readFileSync(file)
}

const snapshot = new Map()
for (const name of files) {
  const text = readSource(name).toString('utf8').replaceAll('\r\n', '\n')
  let output
  try {
    output = publicFile(name, text)
  } catch {
    throw Error('Cannot generate public FMV file: ' + name)
  }
  if (reviewed[name] && createHash('sha256').update(output).digest('hex') !== reviewed[name]) {
    throw Error('Review the changed FMV export locally before updating its approved digest: ' + name)
  }
  snapshot.set(name, Buffer.from(output))
}

// Do not enumerate upstream image folders, local overlays or collection files.
const {games} = JSON.parse(snapshot.get('data/games.json'))
for (const game of games) {
  for (const art of [game.art?.cover, ...(game.art?.shots || [])]) {
    if (!art) continue
    if (art.localOnly || !/^art\/[a-f0-9]{16}\.jpg$/.test(art.file)) throw Error('Unapproved FMV artwork')
    const name = 'img/' + art.file
    if (!snapshot.has(name)) snapshot.set(name, readSource(name))
  }
}
snapshot.set('data/tracker.json', Buffer.from('{}\n'))
snapshot.set('data/game-media.json', Buffer.from('{}\n'))
snapshot.set('img/index.json', Buffer.from('[]\n'))
snapshot.set('data/games.csv', Buffer.from(catalogCSV(games)))

// Reject obsolete or untracked files before writing. Never delete local work.
function checkTree(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const file = path.join(dir, entry.name)
    const name = path.relative(target, file).split(path.sep).join('/')
    if (entry.isDirectory()) checkTree(file)
    else if (!entry.isFile() || !snapshot.has(name)) throw Error('Unapproved FMV output: ' + name)
  }
}
for (const dir of [path.join(root, 'fmv'), target]) {
  if (fs.lstatSync(dir, {throwIfNoEntry: false})?.isSymbolicLink()) throw Error('FMV output cannot be a symlink')
}
if (fs.existsSync(target)) checkTree(target)
for (const [name, data] of snapshot) {
  const file = path.join(target, name)
  if (check) {
    if (!fs.existsSync(file)) throw Error('FMV copy is missing: ' + name)
    const actual = fs.readFileSync(file)
    if (!actual.equals(data) && (name.endsWith('.jpg') || actual.toString('utf8').replaceAll('\r\n', '\n') !== data.toString('utf8'))) {
      throw Error('FMV copy is out of date: ' + name)
    }
  } else {
    fs.mkdirSync(path.dirname(file), {recursive: true})
    fs.writeFileSync(file, data)
  }
}
console.log(`${check ? 'Checked' : 'Synced'} ${snapshot.size} public FMV files.`)
