# Code Generation Plan — Unit: cli-analyzer

> Source: `functional-design/{business-logic-model,business-rules,domain-entities}.md`,
> `nfr-design/{performance-design,security-design}.md`,
> `nfr-requirements/{reliability-requirements,tech-stack-decisions}.md`,
> `inception/application-design/{components,component-methods}.md`,
> `inception/units-generation/unit-of-work.md`,
> `inception/requirements-analysis/requirements.md`,
> `inception/refined-mockups/mockups.md`.
> Test strategy: **Minimal** (per `aidlc-state.md` / `team.md`'s Testing
> Posture) — unit tests only, ~1 test per requirement plus a happy-path
> floor per component.

Internal build order fixed by `unit-of-work.md`: `WorkflowRunRepository`
(storage) → `Collector` / `Reporter` (independent of each other) →
`CliRunner` (integration point, depends on both).

- [x] **Step 1: Project structure & tooling setup**
  - `package.json` (name `ghworkflow`, TypeScript/Node, bin entry), `tsconfig.json`,
    `biome.json` (lint+format, per `team.md`'s Code Style), `.env.example`
    (documents `GITHUB_TOKEN`, no real value — Forbidden-section compliant)
  - Dependencies: `@octokit/rest`, a DuckDB Node binding (`duckdb` or
    `@duckdb/node-api`), `commander`, `chart.js`, `neverthrow`; dev deps:
    `typescript`, `@biomejs/biome`, `vitest`, `@types/node`
  - Directory layout mirrors the fixed layers: `src/collector/`,
    `src/store/`, `src/report/`, `src/cli/`, `src/domain/` (shared types),
    with `tests/collector/`, `tests/store/`, `tests/report/` mirroring
    `src/` (per `team.md`)

- [x] **Step 2: Domain types (`src/domain/`)**
  - `WorkflowRun`, `JobTiming`, `StepTiming`, `RepoRef` (extended with
    `workflowName`, per `domain-entities.md`)
  - Error unions: `CollectError` (`AuthError | RetryExhaustedError |
    UsageError | StorageError`), `EmptyStoreError`, `HtmlWriteError`,
    `JsonWriteError`, `StorageError`
  - Aggregation view types: `DailyDurationPoint`, `ConclusionBreakdown`,
    `ReRunFrequency`, `TriggerBreakdown`
  - Traces: FR1.4, domain-entities.md (all sections)

- [x] **Step 3: Storage layer — `WorkflowRunRepository` (`src/store/`)**
  - Embedded DuckDB Node binding; schema for `workflow_runs` (+ nested
    job/step timing, per FR2.1/FR2.2) with `id` as stable identity
  - `findExistingRunIds(repo): Promise<Result<Set<number>, StorageError>>`
  - `saveRuns(runs): Promise<Result<void, StorageError>>` — single
    transaction per call (BR5), no upsert logic needed (BR6)
  - `queryRunsByRepo(repo): Promise<Result<WorkflowRun[], StorageError>>`
    — most-recent-first, empty array is a valid non-error result (FR2.3)
  - Distinct disk-full/permission/schema-mismatch error surfacing per
    `team.md`'s error-handling guidance
  - Traces: FR2.1–FR2.3, BR1, BR5, BR6, BR17 (repository side)

- [x] **Step 4: Storage layer tests (`tests/store/`)**
  - Real embedded DuckDB (temp file or in-memory) per `team.md`'s
    integration-style storage testing posture — no mocking
  - Tests: first-ever collection (empty existing-IDs set), transactional
    save + query round-trip, `queryRunsByRepo` on empty store returns
    `Ok([])`, storage error surfaced as `Result` (e.g. bad path)
  - Traces: FR2.1–FR2.3 (Minimal strategy: 1 test/requirement + happy path)

- [x] **Step 5: Collection layer — `Collector` (`src/collector/`)**
  - `collectRuns(repo, { onProgress }): Promise<Result<CollectSummary, CollectError>>`
  - Reads `GITHUB_TOKEN`/`GH_TOKEN` once per call into a local variable,
    passed only to the `@octokit` client constructor (security-design.md)
  - Calls `findExistingRunIds` before paginating (BR1); pagination loop
    with dedup filter, `onProgress({page, runningCount})` per page (BR3)
  - Retry/backoff helper (direct implementation, no external library per
    tech-stack-decisions.md): 429/transient → retry, base 500ms, 2x
    multiplier, 4 total attempts (1 initial + 3 retries per
    reliability-requirements.md); 401/403/404 → fail fast, no retry (BR2)
  - `StorageError` from `findExistingRunIds`/`saveRuns` propagates
    directly as `CollectError`'s `StorageError` variant, no retry (BR17)
  - Fixed message templates per error variant — never raw HTTP
    body/headers, never the token (security-design.md steps 3–4)
  - `--verbose`/`--debug` diagnostic output to `stderr` (retry attempts +
    wait duration, per-page raw count) — additive, default behavior
    unchanged (reliability-requirements.md Q6)
  - Traces: FR1.1–FR1.5, NFR2, NFR3, BR1–BR4, BR17, US1, US2, US6

- [x] **Step 6: Collection layer tests (`tests/collector/`)**
  - HTTP-level mocking (`nock` or MSW-style) at the `@octokit` HTTP
    boundary — no live API calls, no hand-rolled octokit-client stubs
    (`team.md`'s Testing Posture)
  - Test fixtures use obviously-fake tokens (`ghp_xxx_fake`)
  - Tests: dedup skips already-collected IDs, pagination completes across
    multiple pages, retry-then-succeed on 429, fail-fast on 401/403/404
    (no retry attempted), token never appears in any thrown/returned error
    message, storage failure during collect propagates as `StorageError`
  - Traces: FR1.5, NFR2, NFR3, BR2, BR4, BR17 (Minimal strategy: 1
    test/requirement + happy path)

- [x] **Step 7: Reporting layer — `Reporter` (`src/report/`)**
  - `generateReports(repo): Promise<Result<ReportOutcome, EmptyStoreError | UsageError>>`
  - Empty-store gate before any aggregate computation (BR7)
  - Four independent aggregate computations: duration trend (grouped by
    `date` + `workflowName`, mean `durationMs`, BR13), conclusion
    breakdown (3 distinct buckets, 0%-not-N/A per bucket, BR8/BR10),
    re-run frequency (proportion-of-runs-affected, BR11), trigger
    breakdown (closed 4-bucket set, unmatched → `other`, BR12)
  - Independent HTML write (chart.js dashboard-grid: 2x2 metric chart
    grid + runs table, per `mockups.md` Screen 3) and JSON write
    (`runs`/`summary`/`generatedAt` shape, per `mockups.md` Screen 4) —
    each its own `Result` inside `ReportOutcome` (BR9)
  - Deterministic output: stable row ordering, fixed float formatting,
    only `generatedAt` varies between runs (BR14)
  - No GitHub API import in this layer (FR2.3, component boundary)
  - Traces: FR3.1–FR3.5, BR7–BR14, US3, US4

- [x] **Step 8: Reporting layer tests (`tests/report/`)**
  - Snapshot/golden-file tests with `generatedAt` and row order
    normalized before comparison (`team.md`'s reporting test strategy)
  - Tests: empty store → `EmptyStoreError`, zero-success/all-cancelled →
    0%/0%/100% (no divide-by-zero), HTML+JSON both written on happy path,
    one format's write failure doesn't skip the other's `Result`
  - Traces: FR3.1–FR3.5, BR7–BR10, BR14 (Minimal strategy: 1
    test/requirement + happy path)

- [x] **Step 9: CLI layer — `CliRunner` (`src/cli/`)**
  - `run(argv): Promise<ExitCode>` using `commander`; `collect`/`report`
    subcommands, `--repo <owner/repo>` required, `--verbose`/`--debug`
    optional flag
  - Fail-before-dispatch argument validation → usage `ExitCode` (BR15)
  - `handleCollect`: unwraps `Collector`'s `Result` to an `ExitCode`,
    prints `Collected N runs. Wrote to <dbPath>` on success (per
    `mockups.md` Screen 1), renders the single overwriting progress line
    from `onProgress`
  - `handleReport`: inspects `outcome.html`/`outcome.json` independently,
    prints each path/error, report-error `ExitCode` if either is `Err`
    (BR16), or the two-line happy-path output (per `mockups.md` Screen 2)
  - Sole place a `Result` is unwrapped to a process `ExitCode`
    (`project.md`'s neverthrow convention)
  - Never logs `GITHUB_TOKEN` in any exit path
  - Traces: FR4.1, FR4.2, BR15, BR16, US5, US6 AC2

- [x] **Step 10: CLI layer tests (`tests/cli/`)**
  - Tests: missing `--repo` → usage exit code before any Collector/
    Reporter call, `collect` happy path exit code + output shape,
    `report` happy path exit code + output shape, partial report failure
    (HTML ok / JSON err) still exits with report-error code (BR16)
  - Traces: FR4.1, FR4.2, BR15, BR16 (Minimal strategy: 1
    test/requirement + happy path)

- [x] **Step 11: Test configuration**
  - `vitest.config.ts` (or equivalent) wiring the four test directories,
    coverage reporting (informational — no 80% floor at workshop scope
    per `team.md`)

- [x] **Step 12: Documentation**
  - `README.md`: install (clone + build + run locally per NFR5/C4, no
    publish pipeline), `GITHUB_TOKEN` setup, `collect`/`report` usage
    examples, output file locations
  - Inline JSDoc on public method signatures where non-obvious

## Story-to-code-step traceability

| User Story | Plan Step(s) |
|---|---|
| US1 (collect workflow run data) | 3, 5, 9 |
| US2 (resilient collection) | 5, 6 |
| US3 (HTML report) | 7, 8, 9 |
| US4 (JSON report) | 7, 8, 9 |
| US5 (predictable CLI) | 9, 10 |
| US6 (credential handling) | 5, 6, 9 |

## Notes

- No `infrastructure-design` artifacts exist for this unit (expected —
  local-only CLI, no cloud infra per `unit-of-work.md`); no deployment
  artifact steps (Dockerfile/IaC) are included.
- Retry/backoff implemented as a small direct helper inside `Collector`
  — no external retry library (tech-stack-decisions.md).
- Application code goes to the workspace root (`src/`, `tests/`), never
  under the `aidlc/` record dir.
