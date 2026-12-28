const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { publicFile, catalogCSV } = require('./fmv-public.cjs')

const committed = path.resolve(__dirname, '../fmv/games')

function fixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fmv-sync-'))
  t.after(() => fs.rmSync(tmp, {recursive: true, force: true}))
  const src = path.join(tmp, 'fmv-games')
  const site = path.join(tmp, 'site')
  const dest = path.join(site, 'fmv/games')
  fs.cpSync(committed, src, {recursive: true})
  fs.cpSync(__dirname, path.join(site, 'scripts'), {recursive: true})
  const run = (...args) => execFileSync(process.execPath, [path.join(site, 'scripts/sync-fmv.cjs'), ...args], {stdio: 'pipe'})
  return {src, dest, run}
}

test('private additions in any source directory never enter the FMV snapshot', t => {
  const {src, dest, run} = fixture(t)
  const extra = ['docs/producer-notes.md', 'data/notes.json', 'data/tracker.local.json', 'js/draft.js',
    'css/preview.css', 'img/art/0000000000000000.jpg', 'tools/capture/kit.json', 'data/FMV_Games_Database.xlsx']
  for (const file of extra) {
    fs.mkdirSync(path.dirname(path.join(src, file)), {recursive: true})
    fs.writeFileSync(path.join(src, file), 'unpublished')
  }
  fs.writeFileSync(path.join(src, 'data/tracker.json'), '{"draft":{"owned":true,"notes":"unpublished"}}')
  run()
  for (const file of extra) assert.equal(fs.existsSync(path.join(dest, file)), false, file)
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dest, 'data/tracker.json'))), {})
  assert.equal(fs.readFileSync(path.join(dest, 'js/app.js'), 'utf8'), fs.readFileSync(path.join(src, 'js/app.js'), 'utf8'))
  run('--check')
  fs.appendFileSync(path.join(dest, 'js/app.js'), '// changed')
  assert.throws(() => run('--check'), /out of date/)
})

test('stale output outside the allowlist blocks both checking and regeneration', t => {
  const {dest, run} = fixture(t)
  run()
  fs.mkdirSync(path.join(dest, 'docs'), {recursive: true})
  fs.writeFileSync(path.join(dest, 'docs/stale.md'), 'draft')
  assert.throws(() => run('--check'), /unapproved/i)
  assert.throws(() => run(), /unapproved/i)
})

test('an approved source path cannot import another file through a symlink', t => {
  const {src, run} = fixture(t)
  fs.unlinkSync(path.join(src, 'index.html'))
  fs.symlinkSync('data/tracker.json', path.join(src, 'index.html'))
  assert.throws(() => run(), /symlink/i)
})

test('an unreviewed mixed catalog change stops before any file is published', t => {
  const {src, dest, run} = fixture(t)
  const file = path.join(src, 'data/games.json')
  const db = JSON.parse(fs.readFileSync(file))
  db.games[0].internalNotes = 'unpublished'
  fs.writeFileSync(file, JSON.stringify(db))
  assert.throws(() => run(), /review/i)
  assert.equal(fs.existsSync(path.join(dest, 'data/games.json')), false)
})

test('the committed public copy can be verified without private repositories', () => {
  execFileSync(process.execPath, [path.join(__dirname, 'sync-fmv.cjs'), '--check-public'], {stdio: 'pipe'})
  const read = file => fs.readFileSync(path.join(committed, file), 'utf8')
  assert.deepEqual(JSON.parse(read('data/tracker.json')), {})
  assert.doesNotMatch(read('rip-fmv.html'), /docs\//)
  assert.doesNotMatch(read('index.html'), /\.xlsx|commit them to the repo/)
  assert.equal(/"owned": true|productionBrief|docs\/episodes\/|Season Zero episode proposal/.test(read('data/games.json')), false)
})

test('public series data retains the question and drops recording and ownership fields', () => {
  const rotation = {plannedEpisode: 3, episodeQuestion: 'Can we win?', productionBrief: 'draft', setup: 'draft'}
  const line = {playGuide: {rotation}, episodePlan: {path: 'draft'}, playToday: {owned: true, route: 'Original hardware'}}
  const input = {lineage: {game: line}, games: [{notes: 'Season Zero episode proposal: draft'}]}
  const db = JSON.parse(publicFile('data/games.json', JSON.stringify(input)))
  assert.deepEqual(db.lineage.game.playGuide.rotation, {plannedEpisode: 3, episodeQuestion: 'Can we win?'})
  assert.equal(db.lineage.game.playToday.route, 'Original hardware')
  assert.doesNotMatch(JSON.stringify(db), /owned|draft/)
})

test('catalog download includes only public columns and quotes spreadsheet cells', () => {
  const csv = catalogCSV([{title: 'Game, "One"', system: '=1+1', notes: 'draft', owned: true}])
  assert.match(csv, /"Game, ""One""","'=1\+1"/)
  assert.doesNotMatch(csv, /draft|owned|true/)
})

test('public play routes do not assume the visitor owns or plans to buy hardware', () => {
  const line = {bestWhy: 'Better video. Use the owned disc for Season Zero.',
    playToday: {on: '3DO (planned buy)', why: 'It plays on hardware you already own.'}}
  const trivia = 'Planned 3DO and Jaguar versions were cancelled.'
  const input = {lineage: {game: line}, games: [{trivia}]}
  const db = JSON.parse(publicFile('data/games.json', JSON.stringify(input)))
  assert.deepEqual(db.lineage.game.playToday, {on: '3DO'})
  assert.equal(db.lineage.game.bestWhy, 'Better video.')
  assert.equal(db.games[0].trivia, trivia)
})
