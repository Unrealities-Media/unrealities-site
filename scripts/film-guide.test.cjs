const assert = require('node:assert/strict');
const { test } = require('node:test');
const { detail } = require('./movie-pages.cjs');

const movie = {
  id: 'film',
  Title: 'Example Film',
  Year: '2020',
  Director: 'Example Director',
  Overview: 'A traveler revisits the same day.',
  Catalog_Status: 'included',
  Mechanism: 'Causal Loop',
  TT_Score: 9,
  TT_Confidence: 'high',
  TT_Reason: 'Plot resolution with spoilers.',
  Catalog_Rationale: 'Review evidence with spoilers.',
  Catalog_Sources: ['https://example.org/research'],
  IMDB_RC: 123456,
  _Titan: 53.89,
  Titan_Data_Status: 'partial',
  releases: [{
    title: 'Example Film: Collector’s Edition',
    format: '4K UHD',
    region: 'Region free',
    date: '2026-10-30',
    studio: 'Example Studio',
    url: 'https://example.org/disc',
    audio: 'English',
  }, {
    title: 'Example Film Blu-ray',
    format: 'Blu-ray',
    url: 'javascript:alert(1)',
  }],
};

test('film guide opens with the verdict and scores before story notes', () => {
  const html = detail(movie);
  const intro = html.slice(0, html.indexOf('id="releases"'));
  assert.match(intro, /id="understand"/);
  assert.match(intro, /id="scores"/);
  assert.match(intro, /Time-travel significance[\s\S]*9\/10/);
  assert.match(intro, /IMDb votes[\s\S]*123,456/);
  assert.match(intro, /Temporal events and their consequences run throughout the story/);
  assert.ok(intro.indexOf('id="scores"') < intro.indexOf(movie.Overview));
  assert.match(intro, /<details[^>]*>[\s\S]*?<summary>[^<]*spoilers[^<]*<\/summary>[\s\S]*?Plot resolution with spoilers\.[\s\S]*?<\/details>/i);
});

test('editions are a comparison table with independent source and format fields', () => {
  const html = detail(movie);
  assert.match(html, /<table[\s\S]*?<thead[^>]*>[\s\S]*?Edition[\s\S]*?Format[\s\S]*?Region[\s\S]*?Release date[\s\S]*?Source[\s\S]*?<\/thead>/);
  assert.match(html, /<tr[^>]*data-format="4K UHD"[\s\S]*?Collector’s Edition[\s\S]*?Region free[\s\S]*?2026-10-30[\s\S]*?https:\/\/example.org\/disc/);
  assert.match(html, /<details[^>]*>[\s\S]*?English[\s\S]*?<\/details>/);
  assert.doesNotMatch(html, /href="javascript:/);
  assert.match(html, /id="release-format"/);
  assert.match(html, /id="release-count" role="status"/);
});

test('zero recorded IMDb votes remain a number in the film guide', () => {
  assert.match(detail({...movie, IMDB_RC: 0}), /IMDb votes<\/dt><dd>0<\/dd>/);
});

test('unknown vote counts and missing edition data remain explicit', () => {
  const html = detail({ ...movie, IMDB_RC: '', TT_Score: '', releases: [] });
  assert.match(html, /IMDb votes[\s\S]*?Unavailable/);
  assert.match(html, /Time-travel significance[\s\S]*?Unscored/);
  assert.match(html, /No release editions are cataloged/);
});
