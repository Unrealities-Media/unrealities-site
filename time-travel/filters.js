const defaults = {
  search: '', mechanism: '', sort: 'title', status: 'included',
  format: '', focus: '', kind: '', decade: '',
};
const keys = {
  search: 'q', mechanism: 'mechanism', sort: 'sort', status: 'status',
  format: 'format', focus: 'focus', kind: 'kind', decade: 'decade',
};
const physicalFormats = ['4K UHD', 'Blu-ray', 'DVD'];
const titleOrder = new Intl.Collator('en');
const quantity = new Intl.NumberFormat('en-US');
const numeric = value => value != null && String(value).trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null;

function matches(film, filters, query) {
  const formats = film.formats.split('|');
  const decade = /^\d{4}$/.test(film.year) ? String(Math.floor(Number(film.year) / 10) * 10) : '';
  return film.search.includes(query)
    && (!filters.mechanism || film.mechanism === filters.mechanism)
    && (filters.status === 'all' || film.status === filters.status)
    && (!filters.focus || (numeric(film.score) >= 7 && film.confidence === 'high'))
    && (!filters.kind || film.kind === filters.kind)
    && (!filters.decade || decade === filters.decade)
    && (!filters.format || (filters.format === 'physical' ? formats.some(f => physicalFormats.includes(f)) : formats.includes(filters.format)));
}

export function selectFilms(films, options = {}) {
  const filters = {...defaults, ...options};
  const query = filters.search.trim().toLowerCase();
  return films.filter(film => matches(film, filters, query)).sort((a, b) => {
    if (filters.sort !== 'title') {
      const left = numeric(a[filters.sort]);
      const right = numeric(b[filters.sort]);
      if (left === null && right !== null) return 1;
      if (right === null && left !== null) return -1;
      if (left !== right) return right - left;
    }
    return titleOrder.compare(a.title, b.title) || (numeric(a.year) ?? 0) - (numeric(b.year) ?? 0);
  });
}

function startCatalog(doc) {
  const grid = doc.querySelector('#film-grid');
  const films = new Map([...grid.children].map(row => [row.dataset, row]));
  const controls = Object.fromEntries(Object.keys(keys).map(key => [key, doc.querySelector('#film-' + key)]));
  const mechanismOptions = [...controls.mechanism.options].filter(option => option.value);
  const resultCount = doc.querySelector('#film-count');
  const metricHeading = doc.querySelector('#catalog-metric-heading');
  const sortNote = doc.querySelector('#sort-note');
  const empty = doc.querySelector('#empty-state');
  const pager = doc.querySelector('.archive-pagination');
  const previous = doc.querySelector('#film-prev');
  const next = doc.querySelector('#film-next');
  const pageLabel = doc.querySelector('#film-page');
  const clear = doc.querySelector('#film-reset');
  const pageSize = 24;
  let visible = [...films.values()].filter(row => !row.hidden);
  let page = 1;

  function restoreURL() {
    const params = new URLSearchParams(location.search);
    for (const [key, input] of Object.entries(controls)) {
      const value = params.get(keys[key]);
      input.value = value !== null && (input.tagName !== 'SELECT' || [...input.options].some(o => o.value === value))
        ? value : defaults[key];
    }
    page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  }

  function update(moveFocus = false) {
    const filters = Object.fromEntries(Object.entries(controls).map(([key, input]) => [key, input.value]));
    const matched = selectFilms([...films.keys()], filters);
    grid.dataset.metric = filters.sort === 'titan' ? 'titan' : 'votes';
    metricHeading.textContent = filters.sort === 'titan' ? 'Titan' : 'IMDb votes';
    const totalPages = Math.max(1, Math.ceil(matched.length / pageSize));
    page = Math.min(page, totalPages);
    const offset = (page - 1) * pageSize;
    const shown = matched.slice(offset, offset + pageSize);

    for (const row of visible) row.hidden = true;
    visible = shown.map(film => films.get(film));
    for (const row of visible) row.hidden = false;
    grid.append(...visible);
    resultCount.textContent = matched.length
      ? `${quantity.format(offset + 1)}–${quantity.format(offset + shown.length)} of ${quantity.format(matched.length)} ${filters.status === 'all' ? 'records' : 'films'}`
      : '0 matching films';
    empty.hidden = !!matched.length;
    pageLabel.textContent = `Page ${page} of ${totalPages}`;
    previous.disabled = page === 1;
    next.disabled = page === totalPages;
    pager.hidden = totalPages === 1;
    sortNote.hidden = !['votes', 'titan'].includes(filters.sort);
    sortNote.textContent = filters.sort === 'votes'
      ? 'Popularity uses the IMDb vote counts recorded in the archive.'
      : 'Titan combines reception, audience, legacy, and time-travel significance.';

    const counts = new Map();
    const context = {...filters, mechanism: ''};
    const query = filters.search.trim().toLowerCase();
    for (const film of films.keys()) {
      if (matches(film, context, query)) counts.set(film.mechanism, (counts.get(film.mechanism) || 0) + 1);
    }
    for (const option of mechanismOptions) {
      option.textContent = `${option.dataset.label} (${quantity.format(counts.get(option.value) || 0)})`;
    }

    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== defaults[key]) params.set(keys[key], value);
    }
    if (page > 1) params.set('page', page);
    const browse = params.toString();
    for (const row of visible) {
      const link = row.querySelector('a');
      const url = new URL(link.href);
      if (browse) url.searchParams.set('browse', browse);
      else url.searchParams.delete('browse');
      link.href = url.pathname + url.search;
    }
    history.replaceState(null, '', location.pathname + (browse ? '?' + browse : '') + location.hash);
    clear.disabled = !browse;
    if (moveFocus) doc.querySelector('#guide-title').focus();
  }

  function reset() {
    for (const [key, input] of Object.entries(controls)) input.value = defaults[key];
    page = 1;
  }

  function revealLinkedFilm() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const row = doc.getElementById(id);
    if (!row?.classList.contains('film-card')) return;
    reset();
    controls.status.value = 'all';
    controls.search.value = row.dataset.title;
    update();
    row.scrollIntoView();
  }

  restoreURL();
  if (controls.format.value || controls.focus.value || controls.kind.value || controls.decade.value) {
    doc.querySelector('.advanced-filters').open = true;
  }
  for (const input of Object.values(controls)) input.addEventListener('input', () => { page = 1; update(); });
  clear.addEventListener('click', () => { reset(); update(); controls.search.focus(); });
  previous.addEventListener('click', () => { page--; update(true); });
  next.addEventListener('click', () => { page++; update(true); });
  doc.querySelector('.archive-tools').hidden = false;
  update();
  revealLinkedFilm();
  window.addEventListener('hashchange', revealLinkedFilm);
}

if (typeof document !== 'undefined') startCatalog(document);
