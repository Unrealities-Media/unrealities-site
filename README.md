# unrealities.media

Static site for Unrealities LLC, served by GitHub Pages from the `main` branch root. Talkie Trivia, DeckLogic, RIP FMV and Time Travel Movies share equal homepage and navigation prominence.

The home and FMV landing pages are generated from templates and source-owned public summaries. The FMV catalog at `/fmv/games/` uses approved public files from the sibling `fmv-games` repository. The time-travel guide at `/time-travel/` is generated from the sibling `movie-archivist` repository's checksummed catalog recovery snapshot through its strict public-field export. Generated pages and assets are committed so GitHub Pages needs no build step.

After updating a source, run:

```sh
node scripts/update-site.cjs
node scripts/update-site.cjs --check --upstream
node --test scripts/*.test.cjs
```

The source repositories own their data and product UIs. Do not edit `/fmv/games/` or `/time-travel/index.html` directly. Run `node scripts/sync-fmv.cjs --check-public` to verify the FMV snapshot without private repositories. See the [FMV review procedure](docs/public-showcase-plan.md#fmv-public-files) before adding files or approving a changed catalog.

Movie Archivist owns the time-travel catalog and summary. Its `public-catalog.cjs` exports only explicitly allowed film metadata and research. Personal history, ratings, notes, saved views and production plans are never copied. Research may contain spoilers and is collapsed by default. The Talkie web game is currently linked as a public beta. See [the cross-repository plan](docs/public-showcase-plan.md) for update and release order.

`CNAME` pins the custom domain. DNS at the registrar:

| Type  | Host | Value |
|-------|------|-------|
| A     | @    | 185.199.108.153 |
| A     | @    | 185.199.109.153 |
| A     | @    | 185.199.110.153 |
| A     | @    | 185.199.111.153 |
| CNAME | www  | `unrealities-media.github.io` |

The site uses text social cards until a brand image has been created.

Time Travel Movies includes a paginated, URL-addressable catalog and generated guides at `/time-travel/films/<id>.html`. The guides work without JavaScript; interactive catalog and release-format filters progressively enhance them. Edit `scripts/movie-pages.cjs`, the shared template and `time-travel/archive.css`, not generated film pages. The build removes obsolete generated film IDs and includes current guides in the sitemap.

Titan comes from Movie Archivist's computed scores (with the archive values as fallback); partial inputs and provisional time-travel weighting are labeled. It is an index, not a percentage or the FMV scoring model. Release exports use a nested field allowlist and URL matching, omit saved prices and collection state, and preserve unknown specifications rather than inventing them. Run `node --test public-catalog.test.cjs` in Movie Archivist after changing that contract.

The [visitor-value criteria](docs/visitor-value.md) define the purpose of both archives and the editorial checks for future updates: a useful starting point, an explained interpretation, and an actionable next step. Functional checks do not substitute for observing real visitors complete those tasks.
