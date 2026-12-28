// Export only the visitor-facing part of the reviewed FMV catalog. The source
// also contains production briefs, a recording schedule and personal equipment.
function publicCatalog(db) {
  for (const line of Object.values(db.lineage)) {
    delete line.episodePlan
    if (line.bestWhy) {
      line.bestWhy = line.bestWhy.split(/(?<=[.!?])\s+/).filter(sentence => !/Season Zero/i.test(sentence)).join(' ')
    }
    const guide = line.playGuide
    if (guide) {
      delete guide.futureSeries
      if (guide.rotation) {
        const {plannedEpisode, episodeQuestion} = guide.rotation
        guide.rotation = {plannedEpisode, episodeQuestion}
      }
      omitPlanningNotes(guide.findings)
      omitPlanningNotes(guide.abandonware)
    }
    const route = line.playToday
    if (route) {
      if (route.owned) route.buy = 'Disc'
      delete route.owned
      if (route.on) route.on = route.on.replace(/ \((?:owned|planned buy)\)/, '')
      if (/RetroTINK/i.test(route.on)) route.on = 'Sega CD'
      omitPlanningNotes(route)
    }
    omitPlanningNotes(line)
  }
  for (const game of db.games) {
    if (game.classification?.rationale) {
      game.classification.rationale = game.classification.rationale.replace('The manual-backed Season Zero brief describes', 'The gameplay includes')
    }
    omitPlanningNotes(game)
    omitPlanningNotes(game.classification?.evidence?.fields)
  }
  return db
}

// These editorial exclusions cover the existing snapshot. Changes to the
// exported data require a new review before the workflow can upload a patch.
function omitPlanningNotes(record) {
  if (!record) return
  for (const [key, value] of Object.entries(record)) {
    if (typeof value !== 'string') continue
    if (/Season Zero|episode 1 production brief|episode-one challenge|for episode one|docs\/episodes\/|capture checks|test capture|RetroTINK/i.test(value) ||
        /\bowned[ -](?:tower|Sega|Windows|PC|PS5|hardware|console)|the planned (?:3DO|console|hardware|system)|planned 3DO hardware|equipment already owned/i.test(value) ||
        /your (?:owned|tower|console|Sega CD)|you (?:own the disc|already own|already have|plan to buy)|Tom(?:'s call| asked| plays through| may prefer)/i.test(value)) {
      delete record[key]
    }
  }
}

function publicPlatforms(data) {
  for (const [id, system] of Object.entries(data.systems)) {
    if (system.kind === 'owned') delete data.systems[id]
    else if (system.note) system.note = system.note.replace('; Tom has not tested this setup.', '.')
  }
  for (const game of Object.values(data.games)) delete game.comparisonNote
  return data
}

function catalogCSV(games) {
  const fields = ['title', 'system', 'year', 'developer', 'publisher', 'genre', 'fmvType', 'category', 'status']
  function cell(value) {
    let text = String(value ?? '')
    if (/^\s*[=+@-]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return fields.join(',') + '\n' + games.map(game => fields.map(key => cell(game[key])).join(',')).join('\n') + '\n'
}

function publicFile(name, text) {
  switch (name) {
    case 'index.html':
      return text.replace('data/FMV_Games_Database.xlsx', 'data/games.csv')
        .replace('Download the spreadsheet', 'Download the catalog (CSV)')
        .replace(/Download the tracker to back them up or commit .*?device\./, 'Download the tracker to back them up and restore it in another browser.')
    case 'rip-fmv.html':
      return text.replace(/ · <a href="docs\/fmv-play-order.md">[^<]+<\/a>/, '')
        .replace(/<a href="docs\/fmv-play-order.md">[^<]+<\/a> or <a href="data\/rip-fmv-series.json">download/, '<a href="data/rip-fmv-series.json">Download')
    case 'js/rip-fmv.js':
      return text.replace('The complete catalog and written episode plan remain linked below.', 'Use the link above to explore the complete catalog.')
    case 'data/games.json':
    case 'data/console-priority.json': {
      // Preserve decimal precision and formatting of the source export.
      const raw = JSON.parse(text, (key, value, context) => typeof value === 'number' && context.source.includes('.') ? JSON.rawJSON(context.source) : value)
      const data = name === 'data/games.json' ? publicCatalog(raw) : publicPlatforms(raw)
      return JSON.stringify(data, null, 1) + '\n'
    }
    default: return text
  }
}

module.exports = {publicFile, catalogCSV}
