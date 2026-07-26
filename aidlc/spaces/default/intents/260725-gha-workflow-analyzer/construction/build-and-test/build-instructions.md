# Build Instructions — GitHub Actions Workflow Run Analyzer CLI (`ghworkflow`)

> Source: `construction/cli-analyzer/code-generation/{code-generation-plan,code-summary}.md`.
> Consumes the code-generation stage's Step 1 project setup and Step 12
> documentation outputs.

## Dependency installation

```bash
npm install
```

Installs runtime deps (`@octokit/rest`, `duckdb`, `commander`, `chart.js`,
`neverthrow`) and dev deps (`typescript`, `@biomejs/biome`, `vitest`,
`@types/node`, `msw`). `duckdb` has a native-binding postinstall step;
`package.json`'s `trustedDependencies` covers `@biomejs/biome` only — if
your package manager blocks lifecycle scripts by default (e.g. Bun), also
trust `duckdb`, `esbuild`, and `msw` explicitly (`bun pm trust duckdb
esbuild msw`) so their postinstall steps (native binding build/download,
MSW service-worker init) complete.

## Environment setup

- **`GITHUB_TOKEN`** (or `GH_TOKEN` fallback) — a GitHub Personal Access
  Token with Actions read access, required for `collect` (never required
  for `report`, which only reads local DuckDB data). See `.env.example`
  at the workspace root; do not commit a real token.
- No other environment variables, config files, or local services
  (databases, queues) are required — DuckDB is embedded/file-backed, no
  server process to start.

## Build commands

```bash
npm run build       # tsc -p tsconfig.json — compiles src/ to dist/
npm run typecheck   # tsc --noEmit — type-check only, no output
```

`npm run build` is required before `npm start` / running `dist/cli/index.js`
directly; `vitest` (tests) runs directly against TypeScript sources and
does not require a prior build.

## Build verification

```bash
node dist/cli/index.js --help
```

Confirms the compiled bin entry loads and commander registers the
`collect`/`report` subcommands without a runtime import error (this is
also where the `duckdb`/`chart.js` `createRequire` runtime-loading
pattern, documented in `code-summary.md`'s implementation decisions,
would surface any packaging issue not caught by `tsc`/`vitest` alone).

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `npm install` hangs or a native module fails to load | `duckdb`'s postinstall (native binding) was blocked — see the `trustedDependencies` note above |
| `node dist/cli/index.js` throws a `require is not defined` / ESM import error | Build wasn't run after a source change — re-run `npm run build` |
| `tsc --noEmit` passes but `vitest run` fails on `duckdb`/`chart.js` imports | Confirm Node ≥18 (`engines` field) — older Node's `createRequire`/ESM interop differs |
| Lint (`npm run lint`) flags unrelated files under `aidlc/` | Fixed in this stage — `biome.json`'s `include` was scoped from a bare `*.json` (repo-wide) to `src/**/*.ts`, `tests/**/*.ts`, and the root config files only |
