# Search Console Pipeline

Export Google Search Console and Bing Webmaster Tools data for any number of projects into CSV datasets, Markdown reports, and AI-ready content-idea files. Each project writes into its own folder or Obsidian vault. The engines are stored separately under `SEO/GSC/` and `SEO/Bing/`, and every CSV includes an `engine` column.

![Search Console pipeline](docs/assets/search-console-pipeline.png)

## Overview

This CLI turns Search Console exports into a repeatable SEO research workflow:

- Pulls daily, range, and yearly Search Console datasets.
- Splits branded and non-branded query performance.
- Writes CSVs and Markdown reports directly into an Obsidian vault.
- Builds quick-win, low-CTR, ranking, migration, cannibalization, and internal-link idea files.

## Prerequisites

- Node.js 20 or newer
- pnpm
- A Google Cloud service account with read access to your Search Console properties
- Optional: a Bing Webmaster Tools API key with access to verified sites
- A folder per project (for example an Obsidian vault) for generated reports and datasets

## Setup

```bash
pnpm install
cp .env.example .env
cp projects/example.json projects/my-project.json
```

`.env` and every file in `projects/` except `example.json` are local-only and
ignored by Git. Never put real API keys, credential paths, or property details
into the committed example files.

## Projects

One install serves any number of projects. Each project is one file,
`projects/<id>.json`, holding its sites and where its output goes:

```json
{
  "label": "My Project",
  "outputPath": "/absolute/path/to/the/project/folder",
  "googleCredentials": "/absolute/path/to/google-service-account.json",
  "bingApiKeyEnv": "BING_WEBMASTER_API_KEY",
  "google": [],
  "bing": []
}
```

- `outputPath` is the folder that receives `SEO/GSC/` and `SEO/Bing/`. Point it at the project's own folder or Obsidian vault, so each project keeps its own data. It must already exist.
- `googleCredentials` is optional and falls back to `GOOGLE_APPLICATION_CREDENTIALS` in `.env`.
- `bingApiKeyEnv` is optional and names the `.env` variable holding this project's Bing key. Give two projects different names when they use different Bing accounts.
- `google` and `bing` are the source lists described below.

To add a project, add a file. Then pick it on any command:

```bash
pnpm run gsc:verify -- --project my-project
pnpm run bing:pull -- --project my-project --all --last-days 30
```

`--project` also accepts a path to a JSON file kept somewhere else. With exactly
one project file, `--project` can be left out. `SEARCH_CONSOLE_PROJECT` in
`.env` sets a default when there are several.

## Bing Webmaster Tools

In Bing Webmaster Tools, add and verify each site, then generate an API key from
**Settings → API Access**. Add it to `.env` without committing the file:

```bash
BING_WEBMASTER_API_KEY=your-api-key
```

The real API key belongs only in your ignored `.env` file. Configure verified
site URLs in the `bing` list of the project file.

Use the exact HTTP(S) site URL registered with Bing (Bing does not use Google's
`sc-domain:` property syntax), then verify and pull it:

```bash
pnpm bing:verify
pnpm bing:pull -- --source main-site --last-days 30
# or all enabled Bing sources
pnpm bing:pull -- --all --last-days 30
```

Bing exposes top query, top page, and page-to-query statistics rather than GSC's
arbitrary dimension query. This pipeline fetches the available history once,
filters it to the requested dates, and writes compatible daily/range/yearly
outputs. `query-page-country.csv` and `query-page-device.csv` are intentionally
empty because Bing does not provide those dimensions through these endpoints.
Bing documents these statistics as updating weekly, so recent dates may have no
rows; empty outputs are retained as an audit trail.

## Sources

Configure Search Console properties in the `google` list of the project file:

```json
{
  "google": [
    {
      "id": "main-site",
      "label": "Main Site",
      "siteUrl": "sc-domain:example.com",
      "type": "main",
      "enabled": true,
      "brandQueryRegex": "\\b(?:example|example brand)\\b",
      "pageFilters": [
        {
          "operator": "notContains",
          "expression": "https://blog.example.com/"
        }
      ]
    }
  ]
}
```

Use the exact property identifier shown in Search Console:

- Domain properties use `sc-domain:example.com` and include all protocols and subdomains.
- URL-prefix properties use a complete prefix such as `https://blog.example.com/`, including the protocol and trailing slash when that is how the property is registered.

`brandQueryRegex` is applied locally and case-insensitively. Complete raw data is retained, while derived files prefixed with `non-branded-` exclude matching queries.

`type` is a free-form source label written to exported CSVs. The built-in combined analysis gives extra treatment to `main`, `blog`, and `legacy`; other values still work as source labels.

## Commands

Bring a project up to date in one step:

```bash
pnpm run sync -- --project my-project
pnpm run sync -- --project my-project --dry-run
pnpm run sync -- --project my-project --engine google
```

`sync` finds the last day already stored for each enabled source and pulls
everything from there up to the lookback day, for Google and Bing. A source with
no stored data gets its last 28 days. Bing days are re-pulled for the previous
two weeks, because Bing publishes weekly and days first stored as empty can gain
rows later. `--dry-run` prints the date ranges without calling either API.

The commands below pull a specific engine or date range.

Verify Google access without pulling data:

```bash
pnpm run gsc:verify
```

Pull Search Console data:

```bash
pnpm run gsc:pull -- --source main-site
pnpm run gsc:pull -- --all
pnpm run gsc:pull -- --all --last-days 7
pnpm run gsc:pull -- --source main-site --from 2026-03-01 --to 2026-06-20
pnpm run gsc:pull -- --source main-site --date 2026-06-20
```

Without `--source` or `--all`, the CLI uses the first enabled source of the project.

Ranges are requested from Search Console one day at a time. Each day gets its own raw files and report, and the complete range also gets an aggregated snapshot.

Analyze already stored data without calling Google:

```bash
pnpm run gsc:analyze -- --source main-site
pnpm run gsc:analyze -- --all
pnpm run gsc:analyze -- --from 2026-06-01 --to 2026-06-20
```

Because analysis is local, it only needs the project's `outputPath`; Google credentials are not required.

Rebuild yearly and combined datasets from stored daily snapshots:

```bash
pnpm run gsc:rebuild
```

Run `gsc:rebuild` after changing a brand regex to regenerate every stored yearly and combined view without calling Google.

## Datasets

Every export includes source metadata and metrics:

- `queries.csv`: `query`
- `pages.csv`: `page`
- `query-page.csv`: `query`, `page`
- `query-page-country.csv`: `query`, `page`, `country`
- `query-page-device.csv`: `query`, `page`, `device`
- `date-query-page.csv`: `date`, `query`, `page`

Columns are `sourceId`, `sourceLabel`, `sourceType`, optional dimensions, `clicks`, `impressions`, `ctr`, `position`, `startDate`, and `endDate`.

For every dataset containing a query, a `non-branded-*.csv` counterpart is written. Reports include both top queries and top non-branded queries. Low-CTR, ranking, quick-win, and blog-idea sections use non-branded queries.

## Output

Inside each project's `outputPath` (Bing uses the same tree under `SEO/Bing/`):

```text
SEO/GSC/
  sources/
    <source-id>/
      raw/daily/YYYY-MM-DD/
      raw/ranges/YYYY-MM-DD_to_YYYY-MM-DD/
      raw/yearly/YYYY/
      reports/daily/
      reports/ranges/
      reports/yearly/
      ideas/
  combined/
    raw/yearly/YYYY/
    reports/
    ideas/
```

The combined yearly folder is the pivot-ready cross-source dataset:

```text
SEO/GSC/combined/raw/yearly/2026/date-query-page.csv
SEO/GSC/combined/raw/yearly/2026/non-branded-date-query-page.csv
```

Per-source idea files:

- `blog-ideas.md`
- `quick-wins.md`
- `low-ctr.md`
- `ranking-5-to-20.md`

Combined idea files:

- `global-blog-ideas.md`
- `global-quick-wins.md`
- `migration-opportunities.md`
- `blog-to-main-internal-links.md`
- `cannibalization.md`

Entries are deduplicated with `sourceId + query + page`.

## Development

```bash
pnpm run typecheck
pnpm run build
```
