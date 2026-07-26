# Domain Entities — Unit: cli-analyzer

> Source: `functional-design-questions.md` (7 questions, answered and
> confirmed). Consumes `application-design/component-methods.md`'s
> `WorkflowRun`/`JobTiming`/`StepTiming` types (extended here per Q1),
> `requirements.md`, `inception/units-generation/unit-of-work.md` (fixes
> this Unit's internal build order — `WorkflowRunRepository` before
> `Collector`/`Reporter` before `CliRunner` — which these entities are
> designed to satisfy: `WorkflowRun` is owned by `WorkflowRunRepository`
> and consumed read-only by the other two).

## WorkflowRun (extended)

```ts
type WorkflowRun = {
  id: number
  workflowName: string        // NEW — added per Q1, not in application-design's type
  trigger: 'push' | 'pull_request' | 'schedule' | 'other'
  conclusion: 'success' | 'failure' | 'cancelled'
  durationMs: number
  reRunCount: number
  jobs: JobTiming[]
  startedAt: string           // NEW — added per reviewer finding 1, ISO-8601 timestamp
}
```

**Extension rationale (Q1):** `application-design/component-methods.md`
fixed `WorkflowRun` without a workflow-name field, since Application
Design's Reporter contract only required repo-level aggregates. Q1's
per-workflow-name duration trend requires distinguishing runs by which
workflow file produced them. `workflowName` is collected by `Collector`
directly from the GitHub Actions API response (every run payload already
includes the workflow name) — no new API call, no new collection
mechanism, just one more field persisted by `WorkflowRunRepository` and
returned by `queryRunsByRepo`. This does not change any method signature
in `component-methods.md` — only the `WorkflowRun` type's shape.

**Extension rationale (`startedAt`, reviewer finding 1):** BR13 requires
`computeDurationTrend` to group by `(date, workflowName)` pairs, but the
original `WorkflowRun` shape carried no timestamp — `Collector` was
already parsing `run_started_at`/`updated_at` to compute `durationMs`,
then discarding the parsed value. `startedAt` (ISO-8601 string, the
run-start instant) is persisted by `WorkflowRunRepository` (a new
`started_at VARCHAR NOT NULL` schema column) and returned by
`queryRunsByRepo`, following the same type-shape-extension precedent as
`workflowName` (Q1) and `StorageError` (BR17) — no method signature in
`component-methods.md` changes. `computeDurationTrend` now derives its
`date` grouping key as `startedAt`'s calendar-date portion
(`YYYY-MM-DD`), so runs of the same workflow on the same day are
genuinely averaged together instead of degenerating to one run per
group under the previous `run-<id>` synthetic key.

**Identity:** `id` (GitHub's run ID) is the entity's identity — globally
unique across all of GitHub (Q7), so `findExistingRunIds`/`saveRuns`
require no compound key.

**Lifecycle (Q6):** Terminal classification only. A `WorkflowRun` is
never observed by this tool before it has finished — `conclusion` is
fixed at collection time and never re-evaluated or transitioned by this
tool. There is no `queued`/`in_progress` state to model. (OQ1 in
`requirements.md` — whether a later re-run should update an
already-stored run's conclusion — remains open; this entity's lifecycle
model does not resolve it, since re-collection would be a full
replace-not-transition operation if OQ1 is ever answered "yes.")

**Invariants:**
- `durationMs >= 0` for every run and every nested `JobTiming`/
  `StepTiming`.
- `reRunCount >= 0`; `0` means the run's first execution succeeded or
  failed without any re-run.
- `jobs` may be an empty array (a run that failed before any job started)
  — `business-rules.md` documents how aggregates handle this.

## JobTiming / StepTiming (unchanged from application-design)

```ts
type JobTiming = { name: string; durationMs: number; steps: StepTiming[] }
type StepTiming = { name: string; durationMs: number }
```

No new invariants beyond `durationMs >= 0`. These are pure nested value
objects with no independent identity or lifecycle — they exist only as
children of a `WorkflowRun`.

## RepoRef (unchanged from application-design)

```ts
type RepoRef = { owner: string; repo: string }
```

Identity for the DuckDB store's scope, per Q7 — one logical dataset per
`(owner, repo)` pair, though `id` alone (not a compound key) is sufficient
for run-level deduplication.

## CollectError (extended)

```ts
type CollectError = AuthError | RetryExhaustedError | UsageError | StorageError
```

**Extension rationale (reviewer finding 1):** `component-methods.md` fixes
`Collector.collectRuns`'s error union as exactly `AuthError |
RetryExhaustedError | UsageError` (no storage variant), yet `collectRuns`
internally calls `WorkflowRunRepository.findExistingRunIds` and
`saveRuns`, both of which return `Result<_, StorageError>`
(`component-methods.md` lines 103, 109). Functional Design surfaces this
as a real gap in the fixed contract and closes it the same way the
`workflowName` extension was handled (Q1): adding `StorageError` as a
fourth `CollectError` member is a type-shape addition, not a change to
`collectRuns`'s signature (still `Promise<Result<CollectSummary,
CollectError>>`) or to any other component's contract. `Collector`
propagates a `StorageError` from either repository call directly as
`CollectError`'s `StorageError` variant — no translation/remapping to
`AuthError`/`RetryExhaustedError` is attempted, since a storage failure
is not an API-auth or retry-exhaustion condition and conflating them
would mislead `CliRunner`'s exit-code mapping. See `business-rules.md`
BR17 and `business-logic-model.md`'s Workflow 1 for the corrected flow.

## ReportError (new — extends `Reporter.generateReports`'s error union)

```ts
type ReportError = EmptyStoreError | UsageError | StorageError
```

**Extension rationale (reviewer finding 2):** `component-methods.md` fixes
`Reporter.generateReports`'s error union as exactly `EmptyStoreError |
UsageError` (no storage variant), yet `generateReports` internally calls
`WorkflowRunRepository.queryRunsByRepo`, which returns `Result<_,
StorageError>`. The original implementation relabeled a genuine
`queryRunsByRepo` storage failure as `EmptyStoreError` with a different
message — same `kind` used for the real zero-rows case (BR7), different
meaning. Functional Design closes this the same way the `CollectError`
gap was closed (BR17): adding `StorageError` as a third `ReportError`
member is a type-shape addition, not a change to `generateReports`'s
signature (still `Promise<Result<ReportOutcome, ReportError>>`).
`Reporter` now propagates a `StorageError` from `queryRunsByRepo`
directly — no relabeling — and `CliRunner.printReportOuterError` maps it
to `ExitCode.StorageError`, distinct from the `ReportError` exit code used
for HTML/JSON write failures.

## Aggregation entities (new — computed, not persisted)

These exist only in-memory during `Reporter.generateReports`, never
written to DuckDB — they are views over `WorkflowRun[]`, not additional
domain entities with independent lifecycle:

```ts
type DailyDurationPoint = { date: string; workflowName: string; meanDurationMs: number }
type ConclusionBreakdown = { successPct: number; failurePct: number; cancelledPct: number }
type ReRunFrequency = { reRunRatePct: number }  // Q3=A only: fraction of runs with reRunCount > 0
type TriggerBreakdown = { push: number; pull_request: number; schedule: number; other: number }
```

See `business-logic-model.md` for the exact computation of each.
