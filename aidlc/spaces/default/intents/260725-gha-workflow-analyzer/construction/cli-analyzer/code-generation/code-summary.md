# Code Summary — Unit: cli-analyzer

> Generated per `code-generation-plan.md` (all 12 steps completed).

## Files created/modified

**Source (`src/`):**
- `src/domain/types.ts` — domain types (`WorkflowRun` incl. `startedAt`, `JobTiming`, `StepTiming`, `RepoRef`), error unions (`CollectError`, `EmptyStoreError`, `ReportError`, `HtmlWriteError`, `JsonWriteError`, `StorageError`), aggregation view types
- `src/store/workflow-run-repository.ts` — DuckDB-backed `WorkflowRunRepository` (`findExistingRunIds`, `saveRuns`, `queryRunsByRepo`)
- `src/collector/retry.ts` — hand-written retry/backoff helper (base 500ms, 2x multiplier, 4 total attempts)
- `src/collector/collector.ts` — `Collector.collectRuns` (pagination, dedup, retry classification, token handling)
- `src/report/aggregates.ts` — the four report aggregate computations
- `src/report/html-report.ts` — chart.js dashboard-grid HTML report writer
- `src/report/json-report.ts` — JSON report writer
- `src/report/reporter.ts` — `Reporter.generateReports`
- `src/cli/exit-code.ts` — `ExitCode` enum (`Success=0, Usage=1, ApiError=2, StorageError=3, ReportError=4`)
- `src/cli/cli-runner.ts` — `CliRunner.run` (commander wiring, `handleCollect`/`handleReport`)
- `src/cli/index.ts` — bin entry point

**Tests (`tests/`):**
- `tests/store/workflow-run-repository.test.ts` — real embedded DuckDB (temp file), no mocking
- `tests/collector/collector.test.ts` — HTTP-boundary mocking via `msw`
- `tests/report/reporter.test.ts` — golden-file snapshot tests, normalized `generatedAt`/ordering
- `tests/cli/cli-runner.test.ts` — exit-code and output-shape tests

**Config/docs:**
- `package.json`, `tsconfig.json`, `.env.example` (pre-existing from a prior partial Step 1, verified correct)
- `biome.json` (fixed a pre-existing schema-version bug: `includes` → `include`)
- `vitest.config.ts`
- `README.md` (install, `GITHUB_TOKEN` setup, `collect`/`report` usage)

## Key implementation decisions

1. **`WorkflowRunRepository` bound to one `RepoRef` at construction** — `saveRuns(runs: WorkflowRun[])` per `component-methods.md` has no repo parameter, and `WorkflowRun` carries no owner/repo fields. Scoping one repository instance to one `(owner, repo)` per CLI invocation resolves this without changing any fixed method signature.
2. **Pagination completion uses GitHub's `total_count`** rather than a page-length heuristic — more correct and testable.
3. **`durationTrend`'s date bucket** uses the calendar-date portion (`YYYY-MM-DD`) of `WorkflowRun.startedAt`, a real, persisted ISO-8601 timestamp field (see "Revision Notes" below — this was fixed post-review; it previously used a per-run-unique synthetic key, which was a bug).
4. **`duckdb` and `chart.js` loaded via `createRequire`** at runtime (types via type-only imports) — their CJS/exports-map shapes aren't statically analyzable under `NodeNext` ESM; caught by an end-to-end smoke test of the built binary.
5. Retry/backoff is a small direct helper inside `Collector` — no external retry library, per `tech-stack-decisions.md`.

## Test coverage summary

Minimal test strategy (per `team.md`'s Testing Posture): 23/23 tests passing — 5 store (real embedded DuckDB), 6 collector (HTTP-mocked via `msw`), 6 report (golden-file snapshots, plus the new BR13 multi-run grouping regression test and the StorageError-propagation test added post-review), 6 CLI (exit-code/output-shape, plus the new StorageError-exit-code test added post-review). See "Revision Notes" for detail on the tests added during the reviewer-fix pass.

## Deviations from the plan

None beyond the documented implementation decisions above — all 12 plan steps executed as specified. (Two implementation bugs were found in review and fixed post-generation; see "Revision Notes".)

## Verification

- `npx tsc --noEmit` — clean
- `npx biome check src tests` — clean
- `npx vitest run` — 23/23 passing (post-review count; see "Revision Notes")
- `npx tsc -p tsconfig.json` (build) — clean
- Manual smoke test of built `dist/cli/index.js`: usage error, malformed `--repo`, auth-failure, empty-store, and full `collect`-then-`report` happy path all match `mockups.md` verbatim, correct exit codes.

## Review

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: NOT-READY**

Verified independently: `npx tsc --noEmit` clean, `npx biome check src tests` clean,
`npx vitest run` 20/20 passing (5 store / 6 collector / 4 report / 5 cli, matching
the claimed split). Claims 2 (token never leaked — confirmed by grep across `src/`
and by `collector.test.ts`'s explicit assertion), 4 (layer-boundary imports —
confirmed by grep; `reporter.ts`'s `@octokit` hit is only a comment, not an
import), 1 (`WorkflowRunRepository`'s bound-`RepoRef` constructor — confirmed it
does not touch `saveRuns(runs: WorkflowRun[])`'s fixed signature in
`component-methods.md` lines 109-115), 3 (retry constants 500ms/2x/4-total,
401/403/404 fail-fast — confirmed against `retry.ts`/`collector.ts` and
`reliability-requirements.md`), and 5 (neverthrow `Result` only unwrapped in
`CliRunner` — confirmed) all hold. However, two findings below are material
enough to block readiness.

### Finding 1 (High) — BR13's duration-trend aggregate is not actually implemented; violates the business rule and the mockup it claims to satisfy

- `src/report/aggregates.ts:57-59` (`dateKeyFromId`): the "date" key fed into
  `computeDurationTrend` (`aggregates.ts:25-48`) is `run-${run.id}` — a string
  unique to *every single run*, never shared by two runs. `business-rules.md`
  BR13 requires grouping "by `(date, workflowName)` pairs, computed as the mean
  `durationMs` of all runs sharing that date and workflow name." With a
  per-run-unique key, no group ever contains more than one run, so `meanDurationMs`
  in `aggregates.ts:42` degenerates to a single run's own `durationMs` in every
  case — the "mean" computation is dead code for any repo with more than one run
  per workflow, and the aggregate never actually trends anything over time.
- This also breaks `mockups.md` Screen 3's explicit chart spec
  (`mockups.md:127`): "Duration Trend → line chart (**X: run timestamp**, Y:
  duration)". There is no timestamp anywhere in the output — the X-axis labels
  are the synthetic `run-<id>` strings (`html-report.ts:107`,
  `buildChartData`'s `dates` array).
- Compounding bug: `html-report.ts:107` sorts those synthetic labels with
  `Array.from(...).sort()`, i.e. lexicographic string sort. For a repo with
  >9 runs, `"run-100"` sorts before `"run-99"` (`'1' < '9'` lexicographically),
  so the chart's X-axis is not even in run-id order, let alone chronological
  order, once IDs reach two vs. three digits.
- This was an avoidable gap, not an unavoidable one: `collector.ts:207-210`
  already parses `raw.run_started_at`/`raw.updated_at` into real timestamps
  (`startedAt`, used for `durationMs`) but discards the value instead of
  persisting it. `domain-entities.md` and `project.md`'s own learned rule
  ("Construction design stages may extend a fixed application-design type ...
  when a genuine gap surfaces") already established the precedent for exactly
  this situation — twice in this same codebase (`workflowName` added to
  `WorkflowRun` per Q1; `StorageError` added to `CollectError` per BR17/finding
  1) — yet it was not applied here to add a real date/timestamp field, even
  though the raw data was already in hand at the point of discard.
- `code-summary.md`'s decision #3 documents that a synthetic key is used, but
  frames it only as a missing-timestamp-field workaround, not as a
  BR13-breaking regression, and does not surface it as a question or flag it in
  "Deviations from the plan" (which states "None beyond the documented
  implementation decisions above"). `reporter.test.ts`'s happy-path test
  (`reporter.test.ts:81-108`) only checks that four `<canvas>` tags exist and
  snapshots the JSON/HTML shape with all three fixture runs sharing one
  `workflowName` — it does not assert anything about grouping/mean behavior, so
  it passes trivially without exercising (or catching) this gap.

### Finding 2 (Medium) — `Reporter.generateReports` silently overloads the `EmptyStoreError` kind for genuine storage failures; undocumented, untested

- `reporter.ts:44-51`: when `queryRunsByRepo` returns `Err(StorageError)` (e.g.
  a locked/corrupt DuckDB file, a permission error), the code returns
  `Err({ kind: 'EmptyStoreError', message: 'Could not read collected data for
  ...: <underlying storage message>' })` — i.e. it relabels a storage failure
  as the same `kind` used for the real "store has zero rows" case (BR7),
  producing an object whose `kind` says one thing and whose message says
  another.
- `component-methods.md:69` fixes `generateReports`'s error union as exactly
  `EmptyStoreError | UsageError` (no storage variant), the same kind of gap
  that `Collector.collectRuns` hit and that Functional Design resolved
  properly for `CollectError` (extend the union with a real `StorageError`
  variant, BR17). `Reporter` had the identical option available and the same
  precedent to follow, but instead reused an existing `kind` with a different
  message rather than extending `EmptyStoreError | UsageError` with a fourth,
  honestly-named variant.
- This path is not mentioned anywhere in `business-rules.md`,
  `business-logic-model.md`, `domain-entities.md`, or this file's "Key
  implementation decisions"/"Deviations from the plan" sections, and it is not
  covered by any test — `reporter.test.ts` never simulates a
  `queryRunsByRepo` failure, only the zero-rows case and I/O write failures.
  `CliRunner.printReportOuterError` (`cli-runner.ts:183-186`) will still exit
  with `ReportError` (since `kind !== 'UsageError'`), so this does not crash or
  silently swallow the error, but a user hitting a real storage fault on
  `report` sees an "empty store" branded error object internally with a message
  that doesn't match `mockups.md`'s fixed empty-store text, for a condition
  `mockups.md` never describes at all.

### What must change before READY

1. Give `WorkflowRun` a real, persisted timestamp field (e.g. `startedAt: string`
   ISO date, sourced from the value `collector.ts` already parses and
   currently discards) and group `computeDurationTrend` by an actual calendar
   date derived from it, per BR13 and `mockups.md` Screen 3's "X: run
   timestamp" — with schema/migration, `queryRunsByRepo`/`saveRuns` mapping,
   and a chronological (not lexicographic) sort for the resulting labels. Add
   at least one `reporter.test.ts` case with multiple runs sharing the same
   date/workflowName that asserts the mean is actually averaged over more than
   one run.
2. Either extend `Reporter.generateReports`'s error union with a genuine
   `StorageError`-shaped variant (mirroring the `CollectError` precedent) or,
   at minimum, document the current `EmptyStoreError`-relabeling choice as an
   explicit decision in `business-rules.md`/`domain-entities.md` and add a test
   exercising the `queryRunsByRepo` failure path through `Reporter` and
   `CliRunner`.

No other findings. Everything else claimed in this summary (files list, layer
boundaries, retry/backoff constants, token handling, neverthrow discipline,
BR7/BR8/BR9/BR10/BR15/BR16, test counts/strategy, verification commands) was
checked against the actual source and holds.

## Revision Notes

Fixes applied for the two blocking review findings above. The `## Review`
section is left untouched as historical record — this section documents the
current, post-fix state.

### Finding 1 (BR13 duration-trend aggregate) — fixed

- **`src/domain/types.ts`:** `WorkflowRun` extended with `startedAt: string`
  (ISO-8601 timestamp) — a type-shape-only addition, same precedent as
  `workflowName` (Q1) and `StorageError` (BR17). Documented in
  `domain-entities.md`.
- **`src/collector/collector.ts` (`attachJobs`):** now captures the parsed
  `run_started_at`/`updated_at` value as `startedAt` (normalized to a real
  ISO string via `Date.parse` + `toISOString`) instead of discarding it
  after computing `durationMs`.
- **`src/store/workflow-run-repository.ts`:** schema gains a
  `started_at VARCHAR NOT NULL` column; `insertRunsSequentially` persists
  it; `rowToWorkflowRun` reads it back.
- **`src/report/aggregates.ts`:** `dateKeyFromId` (synthetic `run-<id>` key)
  replaced with `dateKeyFromStartedAt`, which derives the `YYYY-MM-DD`
  calendar-date portion of `startedAt` as the BR13 grouping key. Runs of the
  same workflow on the same calendar date are now genuinely averaged
  together.
- **`src/report/html-report.ts` (`buildChartData`):** the `dates` array is
  now sorted chronologically via `Date.parse`-based comparison instead of
  the previous lexicographic `.sort()`, which had scrambled the X-axis for
  any repo with two/three-digit run-derived labels.
- **Tests added:** `tests/report/reporter.test.ts` — a regression test
  (`BR13: duration trend actually averages multiple runs sharing (date,
  workflowName)`) with four runs across two workflow names and two calendar
  dates, asserting the mean is a true average over multiple runs, not a
  single run's own value, and that distinct (date, workflowName) pairs stay
  separate. `tests/store/workflow-run-repository.test.ts` and
  `tests/collector/collector.test.ts` gained assertions that `startedAt`
  round-trips through storage and is captured (not discarded) by the
  collector, respectively.
- **`business-rules.md` (BR13) / `domain-entities.md`:** updated with a
  "Revision" note and the new `startedAt` extension rationale.

### Finding 2 (Reporter mislabeling storage failures) — fixed

- **`src/domain/types.ts`:** added `ReportError = EmptyStoreError |
  UsageError | StorageError` — a type-shape addition to
  `Reporter.generateReports`'s error union, mirroring the `CollectError`/
  `StorageError` extension (BR17). Documented in `domain-entities.md` and
  as new rule BR18 in `business-rules.md`.
- **`src/report/reporter.ts`:** `generateReports`'s return type changed
  from `Result<ReportOutcome, EmptyStoreError | UsageError>` to
  `Result<ReportOutcome, ReportError>`; a `queryRunsByRepo` failure now
  propagates its real `StorageError` directly instead of being relabeled
  as `EmptyStoreError` with a different message.
- **`src/cli/cli-runner.ts`:** `printReportOuterError`'s parameter type
  updated to `ReportError`; it now maps the `StorageError` variant to
  `ExitCode.StorageError` (distinct from `ExitCode.ReportError`, which
  remains the code for HTML/JSON write failures), matching the same
  mapping `printCollectError` already uses for `CollectError`'s
  `StorageError` variant.
- **Tests added:** `tests/report/reporter.test.ts` — a new test asserting
  a `queryRunsByRepo` storage failure surfaces as `result.error.kind ===
  'StorageError'` with the real underlying message, not `EmptyStoreError`.
  `tests/cli/cli-runner.test.ts` — a new test asserting a `Reporter`
  `StorageError` result exits with `ExitCode.StorageError`, not
  `ExitCode.ReportError`.

### Post-fix verification

- `npx tsc --noEmit` — clean
- `npx biome check src tests` — clean (no fixes needed)
- `npx vitest run` — 23/23 passing (5 store, 6 collector, 6 report, 6 CLI)
- `npx tsc -p tsconfig.json` (build) — clean

## Review — Iteration 2 (2026-07-26)

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: READY**

Independently re-verified against the actual current source (not just the
Revision Notes' claims): `npx tsc --noEmit` clean, `npx biome check src
tests` clean ("Checked 15 files ... No fixes applied"), `npx vitest run`
23/23 passing (6 cli / 6 report / 5 store / 6 collector), matching the
claimed split exactly.

### Finding 1 (BR13 duration-trend) — confirmed fixed

- `src/domain/types.ts:66` adds `startedAt: string` to `WorkflowRun` as a
  genuine type-shape-only extension (no method signature touched).
- `src/collector/collector.ts:207-223` (`attachJobs`) now persists
  `startedAt` (normalized via `Date.parse` + `toISOString`) instead of
  discarding it after computing `durationMs`.
- `src/store/workflow-run-repository.ts:212,223,243,260` — schema gains
  `started_at VARCHAR NOT NULL`; `insertRunsSequentially` writes it;
  `rowToWorkflowRun` reads it back.
- `src/report/aggregates.ts:31,58-60` (`dateKeyFromStartedAt`) derives the
  real `YYYY-MM-DD` calendar-date grouping key from `startedAt`, fully
  replacing the old per-run-unique `dateKeyFromId`/`run-<id>` key (grepped
  `src/` — zero remaining references to the removed synthetic-key
  helper). `computeDurationTrend`'s sort (`aggregates.ts:43-47`) is now
  chronological (`Date.parse`), with a `workflowName` tie-break for same-date
  groups.
- `src/report/html-report.ts:112-114` (`buildChartData`) sorts the `dates`
  label array chronologically via `Date.parse`-based comparison, replacing
  the old lexicographic `.sort()` that had scrambled two/three-digit labels.
- `tests/report/reporter.test.ts:138-167` — the new BR13 regression test
  uses four runs across two workflow names and two calendar dates and
  asserts real averaging (`ciOn25?.meanDurationMs === 2000`, the mean of
  1000 and 3000 — not either single run's value) plus correct group
  separation by date and by workflow name. This is not a superficial test:
  it would fail against the old synthetic-key implementation.
  `tests/collector/collector.test.ts:86-87` and
  `tests/store/workflow-run-repository.test.ts:57` add real
  round-trip/capture assertions on `startedAt`.
- `domain-entities.md`'s `startedAt` extension and `business-rules.md`
  BR13's "Revision" note both accurately describe the fix and stay
  consistent with `component-methods.md`'s fixed signatures (type-shape
  addition only, confirmed no method signature changed).

### Finding 2 (Reporter mislabeling storage failures) — confirmed fixed

- `src/domain/types.ts:123` adds `ReportError = EmptyStoreError |
  UsageError | StorageError`, and `src/report/reporter.ts:39-47`
  (`generateReports`) now propagates `runsResult.error` (the real
  `StorageError`) directly — grepped `reporter.ts` and confirmed no
  remaining `EmptyStoreError`-relabeling code path; the only
  `EmptyStoreError` construction left (`reporter.ts:53-56`) is the genuine
  BR7 zero-rows case, gated after the storage-error check, so the two
  cases can no longer collide.
- `src/cli/cli-runner.ts:183-198` (`printReportOuterError`) now takes
  `ReportError` and maps `StorageError` to `ExitCode.StorageError`,
  distinct from `ExitCode.ReportError` (confirmed `exit-code.ts`'s fixed
  four-code set: `Usage=1, ApiError=2, StorageError=3, ReportError=4` —
  matches `team.md`'s "usage error, API error, storage error,
  report-generation error" convention verbatim, and each code stays
  distinguishable end-to-end from `CollectError`'s equivalent mapping).
- `tests/report/reporter.test.ts:169-183` asserts
  `result.error.kind === 'StorageError'` with the real underlying message
  surviving through `Reporter`, and `tests/cli/cli-runner.test.ts:84-94`
  asserts the same failure exits `ExitCode.StorageError` (not
  `ExitCode.ReportError`) through `CliRunner`. Both are genuine
  regression tests, not smoke tests — they'd fail against the pre-fix
  relabeling code.
- `domain-entities.md`'s `ReportError` section and `business-rules.md`
  BR18 both document the extension and stay consistent with
  `component-methods.md`'s fixed `generateReports` signature (return type
  unchanged; only the error union's shape grows).

### New-issue scan (per instructions) — one new Low finding, not blocking

**(Low) No DuckDB schema migration path for a pre-fix database file.**
`workflow-run-repository.ts:250` uses `CREATE TABLE IF NOT EXISTS
workflow_runs (...)` with `started_at VARCHAR NOT NULL` in the fixed
schema. If a `.duckdb` file already exists from a run of the pre-fix code
(no `started_at` column), `CREATE TABLE IF NOT EXISTS` is a no-op against
the existing table, and the next `saveRuns` call's 10-column `INSERT`
(`workflow-run-repository.ts:210-223`) will fail against the old
9-column table — surfaced as a `StorageError` (via `mapDuckDbError`'s
schema/column branch), not a crash, but with no automatic upgrade path
and no note of this in `README.md` or the artifacts. Given `team.md`'s
"not considering distribution" / local-only stance and this being a
greenfield project with no prior shipped release, the practical blast
radius is limited to a developer who ran `collect` locally before this
fix and re-runs it after pulling the fix without deleting the old
`.duckdb` file — a real but narrow window, and the resulting failure is
at least a clearly-typed `StorageError`, not silent data corruption or an
unhandled exception. Not blocking readiness at this scope, but worth a
one-line README/runbook note ("delete the local `.duckdb` file if
upgrading from a pre-`startedAt` build") or an `ALTER TABLE ... ADD
COLUMN IF NOT EXISTS` guard if this project is ever revisited for
distribution.

No other new issues found. `startedAt` is only ever produced by
`Collector` via `Date.parse` + `toISOString` (always a valid non-empty
ISO string in the normal path) and read back via `rowToWorkflowRun`'s
`String(row.started_at)`; the chronological sorts in both
`aggregates.ts` and `html-report.ts` correctly handle the new
`YYYY-MM-DD` format (confirmed via the BR13 regression test's
multi-date assertions). `ExitCode.StorageError` is cleanly distinguishable
from `ExitCode.ReportError` both in the enum and in both call sites
(`printCollectError`/`printReportOuterError`).

**Verdict: READY.** Both blocking findings from iteration 1 are
genuinely fixed in the actual source (not just documented as fixed),
backed by regression tests that would fail against the pre-fix code, and
the design-doc updates (`domain-entities.md`, `business-rules.md` BR13
revision + new BR18) accurately reflect the change while preserving every
fixed signature in `component-methods.md`.
