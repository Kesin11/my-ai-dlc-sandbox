**Collaborator:** aidlc-developer-agent

## Contribution

### Open question: language/tooling (flag for interview)

The lead correctly left Code Style generic pending a tech-stack decision.
One additional signal worth surfacing at the interview that the lead's
evidence noted but discounted: the stray `dist/`/`node_modules` leftovers
contain `@duckdb` (the official `duckdb-node-neo`/`duckdb` npm binding),
`@octokit` (the standard GitHub API client for Node/TypeScript), `commander`
(a Node CLI-argument-parsing library), and `chart.js` (a browser/JS charting
library for HTML report rendering). Individually these are unrelated
leftovers as the lead states — no `package.json` ties them to a build — but
together they read as a plausible **prior TypeScript/Node.js prototype or
scaffold** for exactly this kind of tool (GitHub API + DuckDB + CLI +
HTML charts). This is not proof of a decision, but it is a stronger prior
than "no signal at all," and worth naming explicitly as an interview
question ("was a Node/TypeScript stack already explored or intended?")
rather than treated as pure noise. Recommend the interview ask this
directly instead of re-deciding from scratch with no information.

Below, language-conditional conventions are pre-drafted for the two most
likely candidates (TypeScript/Node.js and Python) so whichever the
interview picks, this section can drop in with minimal rework.

### Naming conventions (language-conditional, pending decision)

- **If TypeScript/Node.js**: `camelCase` for variables/functions,
  `PascalCase` for classes/types/interfaces, `SCREAMING_SNAKE_CASE` for
  constants. File names `kebab-case.ts` (idiomatic for CLI packages) or
  match existing `src/` convention once one exists.
- **If Python**: `snake_case` for functions/variables, `PascalCase` for
  classes, `SCREAMING_SNAKE_CASE` for constants, module files
  `snake_case.py`.
- Domain-specific naming to fix regardless of language: consistent terms
  for the three pipeline stages — e.g. `collector`/`fetcher` (GitHub API
  ingestion), `store`/`repository` (DuckDB persistence), `reporter`
  (HTML/JSON generation) — so file/module/class names map predictably to
  pipeline stage. Avoid mixing synonyms (e.g. `fetch_*` and `get_*` and
  `retrieve_*` for the same operation across modules).

### Layer boundaries

Recommend a three-layer split matching the three integration points
already identified in the evidence, regardless of language chosen:

1. **Collection layer** — GitHub Actions API client. Isolate all
   `@octokit`/HTTP-client usage here; nothing outside this layer should
   import the API client directly. Enables mocking at the boundary for
   tests (per org.md Testing Posture adaptation note already drafted).
2. **Storage layer** — DuckDB read/write. Isolate SQL and connection
   handling here; expose a repository-style interface (e.g.
   `saveWorkflowRun`, `queryRunsByRepo`) rather than leaking raw SQL or
   connection objects to callers.
3. **Reporting layer** — HTML/JSON generation from stored data. Should
   depend only on the storage layer's query interface, never on the
   collection layer directly, so reports can be regenerated from
   already-collected data without re-hitting the GitHub API.

A thin CLI/orchestration entry point wires the three together. This
layering also gives the walking-skeleton Bolt (if run) a natural seam:
each layer can be stubbed independently while proving the end-to-end path.

### Error handling at integration boundaries

Per `phases/construction.md`'s Error Handling guardrail (always handle
errors at integration boundaries; surface or log, never swallow silently;
distinguish recoverable vs. fatal), this project has three concrete
boundaries needing explicit treatment:

- **GitHub Actions API calls**: must handle rate-limiting (HTTP 429 /
  `X-RateLimit-Remaining`) and transient network failures with
  retry/backoff (recoverable); auth failures (401/403) and not-found
  (404 repo/workflow) should fail fast with a clear message (fatal for
  that run, not necessarily for the whole process). Never let an
  unhandled API exception propagate as a raw stack trace to CLI output.
- **DuckDB writes**: wrap writes in a transaction where multi-row
  consistency matters (e.g. persisting a full workflow run's job/step
  data); handle disk-full/permission errors and schema-mismatch errors
  distinctly from ordinary constraint violations. Corrupt or locked
  database file should produce an actionable error message (e.g. "DuckDB
  file locked by another process"), not a bare exception.
- **File I/O for reports**: handle output-path-not-writable and
  disk-full explicitly; when generating both HTML and JSON, a failure
  writing one should not silently discard the other (partial success
  should be reported to the user, not hidden).

Suggest a single error-mapping convention at the CLI boundary (e.g. all
internal errors map to a small set of exit codes: usage error, API
error, storage error, report-generation error) so the tool's failure
modes are predictable for scripting/CI use — relevant since this tool is
likely to be run inside GitHub Actions itself (per the evidence's
"dogfooding" question).

### File organization

Regardless of language, recommend organizing by the same three layers
rather than by technical type, e.g.:

```
src/
  collector/   (GitHub API client + data shaping)
  store/       (DuckDB schema, migrations, queries)
  report/      (HTML/JSON generators, templates)
  cli/         (command parsing, orchestration)
```

with tests mirroring this structure (`tests/collector/`, `tests/store/`,
`tests/report/`), consistent with the org.md Testing Posture default of
tests alongside code.

## Positions

AGREE: The lead correctly deferred a firm language decision rather than guessing — Code Style should stay generic until the interview settles the stack.
AGREE: Treating the stray `dist/`/`node_modules` contents as non-authoritative (no `package.json` tying them to a build) is the right call for evidence rigor.
OBJECT: The evidence dismisses the `@duckdb`/`@octokit`/`commander`/`chart.js` combination too quickly as unrelated noise — as a *combination* it is a meaningful signal (a plausible prior TypeScript/Node prototype matching this exact tool's shape) and should be surfaced as an explicit interview question, not just noted as discounted evidence.
AGREE: The three external boundaries (GitHub API, DuckDB, report output) identified for testing posture are exactly the right boundaries to also anchor error-handling requirements and layer/file-organization structure — this contribution extends the lead's testing analysis into those adjacent areas rather than contradicting it.
