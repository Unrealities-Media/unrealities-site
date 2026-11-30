const fs = require('node:fs');
const path = require('node:path');
const { render } = require('./projects.cjs');
const { temporalRole, catalogMeaning } = require('./film-insight.cjs');
const root = path.resolve(__dirname, '..');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const number = value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
const fixed = (value, digits = 1) => number(value) === null ? 'Unscored' : number(value).toFixed(digits);
const safeURL = value => { try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
const list = value => { try { const parsed = Array.isArray(value) ? value : JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; } };
const filmPath = m => '/time-travel/films/' + m.id + '.html';
const mechanismNames = {
  Ancestral: 'Consciousness transfer', 'Causal Loop': 'Time loops',
  Communication: 'Communication across time', Unstuck: 'Nonlinear temporal perception',
  Unknown: 'Unverified mechanism',
};
const mechanism = value => mechanismNames[value] || value || 'Unclassified';
const filmKinds = {
  feature: 'Feature films', short: 'Short films', tv_movie: 'TV movies',
  tv_series_movie: 'TV series films', miniseries: 'Miniseries', tv_episode: 'TV episodes',
};
const titleOrder = new Intl.Collator('en');
const quantity = new Intl.NumberFormat('en-US');
const discFormats = ['4K UHD', 'Blu-ray', 'DVD'];
const titanNote = m => [m.Titan_Data_Status === 'partial' ? 'Partial inputs' : '', m.TT_Confidence !== 'high' && number(m.TT_Score) !== null ? 'Provisional weighting' : ''].filter(Boolean).join(' · ');
function card(m) {
  const formats = [...new Set(m.releases.map(release => release.format))];
  const discs = discFormats.filter(format => formats.includes(format));
  const votes = number(m.IMDB_RC);
  const score = number(m.TT_Score);
  const status = m.Catalog_Status || 'unreviewed';
  const confidence = score !== null && m.TT_Confidence !== 'high' ? 'Provisional' : '';
  const search = [m.Title, m.Director, m['Top Cast'], m.Overview].join(' ').toLowerCase();
  const data = {search, title: m.Title, year: m.Year, status, mechanism: m.Mechanism, score: m.TT_Score,
    confidence: m.TT_Confidence, titan: m._Titan, votes: m.IMDB_RC, formats: formats.join('|'), kind: m.Film_Format};
  const attrs = Object.entries(data).map(([key, value]) => `data-${key}="${escape(value)}"`).join(' ');
  return `<article class="film-card catalog-row" role="listitem" id="film-${escape(m.id)}" ${attrs}${status !== 'included' ? ' hidden' : ''}>
    <div class="catalog-title"><h2><a href="${filmPath(m)}">${escape(m.Title)}</a></h2>
      <p class="catalog-credit">${escape([m.Year, m.Director].filter(Boolean).join(' · '))}${status !== 'included' ? ` <span class="catalog-status">${escape(status)}</span>` : ''}</p>
    </div>
    <p class="catalog-mechanism"><span class="catalog-row-label">Type</span>${escape(mechanism(m.Mechanism))}</p>
    <p class="catalog-score"><span class="catalog-row-label">Significance</span><strong>${score === null ? 'Unscored' : escape(score) + '/10'}</strong>${confidence ? `<small>${confidence}</small>` : ''}</p>
    <div class="catalog-metric">
      <p class="catalog-votes"><span class="catalog-row-label">IMDb votes</span>${votes === null ? '—' : quantity.format(votes)}</p>
      <p class="catalog-titan"><span class="catalog-row-label">Titan</span>${fixed(m._Titan)}${titanNote(m) ? `<small>${titanNote(m)}</small>` : ''}</p>
    </div>
    <p class="catalog-discs"><span class="catalog-row-label">Disc formats</span>${discs.length ? discs.join(' · ') : '—'}</p>
  </article>`;
}
function indexPage(template, movies) {
  const counts = new Map();
  const included = movies.filter(movie => movie.Catalog_Status === 'included');
  for (const m of included) counts.set(m.Mechanism, (counts.get(m.Mechanism) || 0) + 1);
  const mechanisms = [...new Set(movies.map(m => m.Mechanism).filter(Boolean))]
    .sort((a, b) => titleOrder.compare(mechanism(a), mechanism(b)));
  const mechanismOptions = mechanisms.map(value => {
    const label = mechanism(value);
    return `<option value="${escape(value)}" data-label="${escape(label)}">${escape(label)} (${quantity.format(counts.get(value) || 0)})</option>`;
  }).join('');
  const kinds = new Set(movies.map(m => m.Film_Format));
  const kindOptions = Object.entries(filmKinds).filter(([kind]) => kinds.has(kind))
    .map(([kind, label]) => `<option value="${kind}">${label}</option>`).join('');
  const decades = [...new Set(movies.filter(m => /^\d{4}$/.test(m.Year)).map(m => Math.floor(Number(m.Year) / 10) * 10))]
    .sort((a, b) => b - a);
  const decadeOptions = decades.map(decade => `<option value="${decade}">${decade}s</option>`).join('');
  const ordered = [...movies].sort((a, b) => titleOrder.compare(a.Title, b.Title) || (number(a.Year) ?? 0) - (number(b.Year) ?? 0));
  return template.replace('<!-- FILM_CARDS -->', () => ordered.map(card).join('\n'))
    .replaceAll('<!-- FILM_COUNT -->', quantity.format(movies.length))
    .replaceAll('<!-- INCLUDED_COUNT -->', quantity.format(included.length))
    .replace('<!-- MECHANISMS -->', () => mechanismOptions)
    .replace('<!-- FILM_FORMATS -->', kindOptions)
    .replace('<!-- DECADES -->', decadeOptions);
}
function editionName(release, filmTitle) {
  const title = release.title || '';
  const repeatedTitle = title.toLowerCase().startsWith(filmTitle.toLowerCase());
  const remainder = repeatedTitle ? title.slice(filmTitle.length).replace(/^\s*[-–—:]?\s*/, '') : title;
  return release.edition || (remainder !== release.format && remainder) || release.studio || 'Edition';
}

function releaseRow(release, filmTitle) {
  const name = editionName(release, filmTitle);
  const source = safeURL(release.url);
  const host = source && new URL(source).hostname.replace(/^www\./, '');
  const specs = [
    ['Studio', release.studio],
    ['Resolution', release.resolution],
    ['Discs', release.discs],
    ['Audio', release.audio],
    ['Subtitles', release.subtitles],
  ].filter(([, value]) => value);
  return `<tr class="release-row" data-format="${escape(release.format)}" role="row">
    <th scope="row" role="rowheader">${escape(name)}${specs.length ? `<details class="edition-specs"><summary>Specifications</summary><dl>${specs.map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl></details>` : ''}</th>
    <td role="cell"><span class="edition-label" aria-hidden="true">Format</span>${escape(release.format || 'Unknown')}</td>
    <td role="cell"><span class="edition-label" aria-hidden="true">Region</span>${escape(release.region || 'Unknown')}</td>
    <td role="cell"><span class="edition-label" aria-hidden="true">Release date</span>${escape(release.date || 'Unknown')}</td>
    <td role="cell"><span class="edition-label" aria-hidden="true">Source</span>${source ? `<a href="${escape(source)}" rel="noopener noreferrer" aria-label="${escape(`Source for ${name} on ${host}`)}">${escape(host)}</a>` : 'Unavailable'}</td>
  </tr>`;
}

function detail(m) {
  const sources = [...new Set([...list(m.Catalog_Sources), ...list(m.TT_Sources), m['Letterboxd URL'], m['IMDb Link']].map(safeURL).filter(Boolean))];
  const formats = [...new Set(m.releases.map(release => release.format).filter(Boolean))].sort();
  const score = number(m.TT_Score);
  const votes = number(m.IMDB_RC);
  const metrics = [
    ['Time-travel significance', score === null ? 'Unscored' : `${score}/10`, score === null ? '' : m.TT_Confidence === 'high' ? 'High confidence' : 'Provisional'],
    ['IMDb votes', votes === null ? 'Unavailable' : quantity.format(votes), ''],
    ['Titan', fixed(m._Titan, 2), titanNote(m)],
  ];
  const rationale = [...new Set([m.TT_Reason, m.Catalog_Rationale].filter(Boolean))];
  const metadata = [m.Year, m.Director, m['Runtime (Mins)'] && `${m['Runtime (Mins)']} minutes`].filter(Boolean);
  const related = m.Mechanism && m.Mechanism !== 'Not applicable'
    ? `<a class="related-path" href="/time-travel/?mechanism=${encodeURIComponent(m.Mechanism)}&amp;status=included#catalog">Browse films by this type</a>` : '';
  return `<main id="main" class="film-page film-guide">
    <div class="archive-breadcrumb"><a href="/time-travel/">Back to the catalog</a></div>
    <header class="guide-mast">
      <h1>${escape(m.Title)}</h1>
      <p class="film-byline">${metadata.map(escape).join(' · ')}</p>
      <div id="understand" class="guide-verdict">
        <p class="guide-classification"><strong>${escape(mechanism(m.Mechanism))}</strong><span>${escape(catalogMeaning(m))}</span></p>
        <p>${escape(temporalRole(m))}</p>
      </div>
      <dl id="scores" class="guide-metrics" aria-label="Film metrics">${metrics.map(([label, value, note]) => `<div><dt>${label}</dt><dd>${escape(value)}${note ? `<small>${escape(note)}</small>` : ''}</dd></div>`).join('')}</dl>
      <nav class="guide-jumps" aria-label="Film sections">
        <a href="#releases">Releases${formats.length ? ` <small>${formats.map(escape).join(' · ')}</small>` : ''}</a>
        <a href="#research">Research &amp; sources</a>
      </nav>
      ${m.Overview ? `<p class="guide-synopsis">${escape(m.Overview)}</p>` : ''}
      ${rationale.length ? `<details class="guide-disclosure"><summary>Read the assessment (spoilers)</summary>${rationale.map(value => `<p>${escape(value)}</p>`).join('')}</details>` : ''}
      ${related}
    </header>
    <section id="releases" class="guide-section" aria-labelledby="edition-heading">
      <h2 id="edition-heading">Releases &amp; formats</h2>
      ${m.releases.length ? `<p class="archive-note">Check each source for availability and any specifications still listed as unknown.</p>
      <div class="release-controls" hidden><label for="release-format">Format</label><select id="release-format"><option value="">All formats</option>${formats.map(format => `<option>${escape(format)}</option>`).join('')}</select><p id="release-count" role="status"></p></div>
      <table class="edition-table" role="table" aria-labelledby="edition-heading">
        <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Edition</th><th scope="col" role="columnheader">Format</th><th scope="col" role="columnheader">Region</th><th scope="col" role="columnheader">Release date</th><th scope="col" role="columnheader">Source</th></tr></thead>
        <tbody role="rowgroup">${m.releases.map(release => releaseRow(release, m.Title)).join('')}</tbody>
      </table>` : '<p class="empty-state">No release editions are cataloged for this film yet.</p>'}
    </section>
    <section id="research" class="guide-section" aria-labelledby="research-heading">
      <h2 id="research-heading">Research &amp; sources</h2>
      ${m['Top Cast'] ? `<p class="film-credit">Cast: ${escape(m['Top Cast'])}</p>` : ''}
      ${m.Genres ? `<p class="film-credit">Genres: ${escape(m.Genres)}</p>` : ''}
      ${sources.length ? `<ul class="archive-sources">${sources.map((link, index) => `<li><a href="${escape(link)}" rel="noopener noreferrer">${escape(new URL(link).hostname.replace(/^www\./, ''))} <span class="source-number">${index + 1}</span></a></li>`).join('')}</ul>` : '<p class="archive-note">Sources are pending.</p>'}
      <details class="guide-disclosure"><summary>How Titan works</summary><p>Titan combines the archive’s quality, audience and legacy base with the significance of time travel. It is an index, not a score out of 100, and is distinct from the FMV archive’s scoring model.</p><p class="score-formula">Titan = base × [0.20 + 0.80 × (time-travel score ÷ 10)²]</p><p>${number(m._Titan_Base) !== null && number(m._Titan_TT_Multiplier) !== null ? `This film: ${fixed(m._Titan_Base, 2)} base × ${(number(m._Titan_TT_Multiplier) * 100).toFixed(1)}% weighting.` : 'Titan requires a base score and time-travel assessment.'} ${escape(m.Titan_Data_Note)}</p>${number(m._Quality) !== null ? `<p>Quality consensus: ${fixed(m._Quality)}/10 from aggregate source ratings.</p>` : ''}</details>
    </section>
    <a class="back-to-archive" href="/time-travel/">Back to the catalog</a>
  </main>`;
}
function build() {
  const { movies } = require('../../movie-archivist/public-catalog.cjs').load();
  if (movies.some(m=> !/^[a-z0-9-]+$/.test(m.id))) throw Error('Unsafe film identity');
  const check = process.argv.includes('--check');
  const template = render(fs.readFileSync(path.join(__dirname,'time-travel-template.html'),'utf8'),undefined,'time-travel');
  function save(relative, content) {
    const file = path.join(root,relative);
    content = content.replaceAll('\r\n','\n').replace(/^[ \t]+$/gm, '');
    if(check) { if(!fs.existsSync(file)||fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')!==content) throw Error(`${relative} needs regeneration`); }
    else { fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content); }
  }
  save('time-travel/index.html', indexPage(template, movies));
  for(const movie of movies) {
    const title=escape(`${movie.Title} (${movie.Year}) — Time Travel Movies`);
    const page=template.replace(/<main id="main">[\s\S]*?<\/main>/,()=>detail(movie)).replace(/<title>.*?<\/title>/,()=>`<title>${title}</title>`).replace(/(<meta property="og:title" content=")[^"]*/,()=>`<meta property="og:title" content="${title}`).replaceAll('https://unrealities.media/time-travel/','https://unrealities.media'+filmPath(movie)).replace('<body class="archive-index">','<body>').replace('/time-travel/catalog.css','/time-travel/film-guide.css').replace('/time-travel/filters.js','/time-travel/film.js').replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g,(_,prefix)=>prefix+escape(`Titan scoring, releases and time-travel research for ${movie.Title} (${movie.Year}).`));
    save('time-travel/films/'+movie.id+'.html',page);
  }
  const expected=new Set(movies.map(m=>m.id+'.html'));
  for(const file of fs.readdirSync(path.join(root,'time-travel/films'))) {
    if(/^[a-z0-9-]+\.html$/.test(file) && !expected.has(file)) {
      if(check) throw Error('Stale generated film page: '+file);
      fs.unlinkSync(path.join(root,'time-travel/films',file));
    }
  }
  console.log(`${check?'Checked':'Built'} ${movies.length} public film guides with Titan scores and releases.`);
}
module.exports={build,card,detail,indexPage,number};
