const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { card, indexPage } = require('./movie-pages.cjs');

function film(title, fields = {}) {
  return {title, search: title.toLowerCase(), status: 'included', mechanism: 'Causal Loop',
    formats: 'Blu-ray|Digital', year: '2025', kind: 'feature', votes: '', ...fields};
}

test('the catalog initially shows eligible films in title order and can show all records', async () => {
  const { selectFilms } = await import('../time-travel/filters.js');
  const rows = [film('Zulu'), film('Atlas'), film('Contested', {status: 'questionable'}), film('Adjacent', {status: 'excluded'})];
  assert.deepEqual(selectFilms(rows).map(row => row.title), ['Atlas', 'Zulu']);
  assert.deepEqual(selectFilms(rows, {status: 'all'}).map(row => row.title), ['Adjacent', 'Atlas', 'Contested', 'Zulu']);
});

test('popularity is numeric IMDb votes, combines with filters, and keeps missing values last', async () => {
  const { selectFilms } = await import('../time-travel/filters.js');
  const rows = [film('Atlas'), film('Later', {votes: '900'}), film('Birch', {votes: '15000'}),
    film('Zebra', {votes: '15000'}), film('Wrong type', {votes: '90000', mechanism: 'Mechanical'}),
    film('Wrong release', {votes: '90000', formats: 'DVD'}), film('Wrong decade', {votes: '90000', year: '2010'}),
    film('Wrong format', {votes: '90000', kind: 'short'})];
  const filters = {sort: 'votes', mechanism: 'Causal Loop', format: 'Blu-ray', decade: '2020', kind: 'feature'};
  assert.deepEqual(selectFilms(rows, filters).map(row => row.title), ['Birch', 'Zebra', 'Later', 'Atlas']);
});

test('generated index leads with the catalog, A–Z, and visible type and popularity controls', () => {
  const template = fs.readFileSync(require.resolve('./time-travel-template.html'), 'utf8');
  const rows = [{id: 'one', Title: 'First', Year: '2025', Catalog_Status: 'included', Mechanism: 'Causal Loop',
    Film_Format: 'feature', IMDB_RC: 125000, TT_Score: 9, releases: [{format: 'Blu-ray'}]}];
  const html = indexPage(template, rows);
  assert.match(html, /<main id="main"[^>]*>[\s\S]*?<h1[^>]*>Time-travel movies<\/h1>/i);
  assert.match(html, /<select id="film-sort">\s*<option value="title">Title A–Z<\/option>\s*<option value="votes">Most popular \(IMDb votes\)<\/option>/);
  assert.match(html, /<select id="film-mechanism">[\s\S]*?Time loops \(1\)/);
  assert.match(card(rows[0]), /data-votes="125000"/);
  assert.match(card({...rows[0], IMDB_RC: ''}), /data-votes=""/);
});
