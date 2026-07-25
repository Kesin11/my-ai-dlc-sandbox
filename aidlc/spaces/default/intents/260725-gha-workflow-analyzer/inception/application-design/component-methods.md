# Component Methods — GitHub Actions Workflow Run Analyzer CLI

> Source: `components.md`, `application-design-questions.md`. Consumes
> `inception/requirements-analysis/requirements.md`. Error handling per Q5
> (`neverthrow`'s `Result<T, E>` — no thrown exceptions cross component
> boundaries; each method's error union is named explicitly below).

## CliRunner

```ts
run(argv: string[]): Promise<ExitCode>
```
- Parses `argv` via `commander`. On parse failure or missing `--repo`,
  returns the usage-error `ExitCode` immediately (US5 AC4) — never calls
  `collect()`/`report()` below.
- Dispatches to exactly one of the next two internal handlers based on the
  parsed command. `handleCollect` returns a `Result` that this method
  unwraps to an `ExitCode`; `handleReport` already returns an `ExitCode`
  directly (see below — it must inspect two independent `Result`s rather
  than unwrap one).

```ts
private handleCollect(repo: RepoRef): Promise<Result<void, CollectError>>
```
- Calls `Collector.collectRuns(repo, { onProgress })`, where `onProgress`
  renders the overwriting terminal progress line.
- On `Ok`, prints `Collected N runs. Wrote to <dbPath>` (US1's output-path
  AC).

```ts
private handleReport(repo: RepoRef): Promise<ExitCode>
```
- Calls `Reporter.generateReports(repo)`. If the outer `Result` is
  `Err(EmptyStoreError | UsageError)`, maps directly to the corresponding
  `ExitCode` (FR3.5 / usage-error).
- On `Ok(outcome)`, inspects `outcome.html` and `outcome.json`
  independently: prints each format's path on `Ok`, or that format's error
  message on `Err` — both are always inspected, so one format's failure
  never causes the other's result to be skipped (US4 AC2). Returns the
  report-generation `ExitCode` if either format is an `Err`, otherwise the
  success `ExitCode`.

## Collector

```ts
collectRuns(
  repo: RepoRef,
  opts: { onProgress: (progress: { page: number; runningCount: number }) => void }
): Promise<Result<CollectSummary, CollectError>>
```
- **Input:** `RepoRef` (`{ owner: string; repo: string }`, FR4.1), an
  `onProgress` callback (Q2 = B).
- **Output:** `Ok(CollectSummary)` where `CollectSummary = { runCount:
  number; dbPath: string }`, or `Err(CollectError)` where `CollectError =
  AuthError | RetryExhaustedError | UsageError`.
- **Behavior:** Calls `WorkflowRunRepository.findExistingRunIds(repo)`
  first (Q4 = A), then paginates the GitHub API, skipping any run ID
  already present, invoking `onProgress` after each page, retrying
  429/transient failures up to 3 times with exponential backoff (US2 AC1),
  failing fast (no retry) on 401/403/404 (US2 AC2), and finally calling
  `WorkflowRunRepository.saveRuns(newRuns)`.
- **Error handling:** Auth failures and exhausted retries are returned as
  typed `Err` variants, never thrown; the token itself never appears in any
  `CollectError` message (US6 AC2).

## Reporter

```ts
generateReports(repo: RepoRef): Promise<Result<ReportOutcome, EmptyStoreError | UsageError>>
```
- **Input:** `RepoRef`.
- **Output:** `Err(EmptyStoreError | UsageError)` only for the two cases
  that abort before any file write is attempted (empty store, FR3.5; bad
  arguments). Otherwise `Ok(ReportOutcome)`, where:
  ```ts
  type ReportOutcome = {
    html: Result<{ path: string }, HtmlWriteError>
    json: Result<{ path: string }, JsonWriteError>
  }
  ```
  A single `Result<T, E>` cannot itself express "HTML failed, JSON
  succeeded" — that is a partial outcome, not a binary success/failure —
  so `ReportOutcome` carries one independent `Result` per output format
  instead of collapsing both into one top-level error. `CliRunner` inspects
  `outcome.html` and `outcome.json` separately: it prints each format's
  path on `Ok` and that format's error message on `Err`, and maps to the
  report-generation `ExitCode` only if at least one of the two is an `Err`
  (US4 AC2's "the other format's generation is not silently skipped" is
  satisfied structurally — both `Result`s are always populated and always
  inspected, never short-circuited).
- **Behavior:** Calls `WorkflowRunRepository.queryRunsByRepo(repo)`. If
  empty, returns `Err(EmptyStoreError)` (FR3.5) without attempting to
  write any file. Otherwise computes the FR3.1 aggregates (duration trend,
  success/failure/cancelled rate, re-run frequency, trigger-type
  breakdown) and independently attempts the HTML write and the JSON write,
  populating both fields of `ReportOutcome` regardless of whether one
  attempt fails (FR3.3, US4 AC2).
- **Error handling:** No GitHub API call is made in this method (FR2.3).

## WorkflowRunRepository

```ts
findExistingRunIds(repo: RepoRef): Promise<Result<Set<number>, StorageError>>
```
- Returns the set of run IDs already stored for `repo` — empty set on
  first-ever collection (US1 AC4), never an error in that case.

```ts
saveRuns(runs: WorkflowRun[]): Promise<Result<void, StorageError>>
```
- Persists new runs (and their nested job/step timing) in a single
  transaction (per `team-practices.md`'s DuckDB write guidance). Runs
  already present are never passed here — `Collector` filters them out
  before calling this method (Q4), so this method does not need its own
  upsert/conflict-handling logic.

```ts
queryRunsByRepo(repo: RepoRef): Promise<Result<WorkflowRun[], StorageError>>
```
- Returns all stored runs for `repo`, most recent first, for `Reporter` to
  aggregate. An empty array is a valid (non-error) result — `Reporter`,
  not this method, decides that an empty result means "run collect first."

### Types (shared, referenced above)

```ts
type RepoRef = { owner: string; repo: string }
type WorkflowRun = {
  id: number
  trigger: 'push' | 'pull_request' | 'schedule' | 'other'
  conclusion: 'success' | 'failure' | 'cancelled'
  durationMs: number
  reRunCount: number
  jobs: JobTiming[]
}
type JobTiming = { name: string; durationMs: number; steps: StepTiming[] }
type StepTiming = { name: string; durationMs: number }
```
