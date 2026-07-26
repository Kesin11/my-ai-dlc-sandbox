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
