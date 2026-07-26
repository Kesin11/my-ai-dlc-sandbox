# my-ai-dlc-sandbox

My sandbox of aidlc-workflows.

This repository also hosts **ghworkflow**, a GitHub Actions Workflow Run
Analyzer CLI, built under `src/`.

## ghworkflow — GitHub Actions Workflow Run Analyzer CLI

A local CLI that collects a repository's GitHub Actions workflow run
history into an embedded DuckDB file and generates HTML/JSON reports
(duration trend, success/failure rate, re-run frequency, trigger-type
breakdown). Local/internal use only — no publish pipeline (clone, build,
run locally).

### Prerequisites

- Node.js >= 18
- A GitHub Personal Access Token with Actions read access

### Install

```bash
git clone <this-repo>
cd my-ai-dlc-sandbox
npm install
npm run build
```

### `GITHUB_TOKEN` setup

`collect` reads `GITHUB_TOKEN` (or `GH_TOKEN` as a fallback) from the
environment — never from a CLI argument or a config file. Copy
`.env.example` to `.env` (or export the variable directly in your shell):

```bash
export GITHUB_TOKEN=ghp_your_real_token_here
```

Never commit a real token. `.env.example` documents the variable with an
obviously-fake placeholder value only.

### Usage

Collect workflow run data for a repository:

```bash
npm start -- collect --repo owner/repo
# or, after `npm run build`:
node dist/cli/index.js collect --repo owner/repo
```

```
Collecting… 340 runs (page 4)
Collected 342 runs. Wrote to .ghworkflow/data.duckdb
```

Generate HTML/JSON reports from already-collected data (no GitHub API
call is made during report generation):

```bash
npm start -- report --repo owner/repo
```

```
Wrote report/index.html
Wrote report/data.json
```

`--verbose` / `--debug` (either flag): print additional diagnostic output
during `collect` (retry attempts and wait durations, per-page raw run
counts before dedup) to stderr, so it never interferes with stdout.

The HTML report's Duration Trend chart plots duration in seconds and
omits data points above the p95 threshold for that series (shown as a
gap in the line, not clipped against the axis) so a handful of outlier
runs don't flatten the rest of the trend; a caption below the chart
states how many points were omitted and the threshold used.
`report/data.json` is unaffected — it always reports raw millisecond
durations for every run.

### Output file locations

- `.ghworkflow/data.duckdb` — the embedded DuckDB store (relative to the
  current working directory), created on the first `collect`.
- `report/index.html` — dashboard-grid HTML report (chart.js), with a
  runs table below the charts.
- `report/data.json` — pretty-printed JSON report (`runs` / `summary` /
  `generatedAt`).

### Exit codes

A small, fixed set of exit codes (see `src/cli/exit-code.ts`): usage
error, GitHub API error, storage error, report-generation error, or
success — so scripted/CI invocations get a predictable result.

### Development

```bash
npm test        # vitest (unit tests; collection layer mocked at the HTTP
                 # boundary, storage layer tested against a real embedded
                 # DuckDB instance, report layer via golden-file snapshots)
npm run typecheck
npm run lint
npm run format
```
