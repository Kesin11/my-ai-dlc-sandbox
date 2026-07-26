import type { Result } from 'neverthrow';

/**
 * Domain types shared across layers.
 *
 * Traces: FR1.4, domain-entities.md (all sections).
 *
 * Ownership: `WorkflowRun` is owned by `WorkflowRunRepository` (the storage
 * layer) and consumed read-only by `Collector` and `Reporter` — per
 * `unit-of-work.md`'s internal build order (Repository -> Collector/Reporter
 * -> CliRunner).
 */

/** A step within a job. Pure nested value object, no independent identity. */
export type StepTiming = {
  name: string;
  /** Duration in milliseconds. Invariant: durationMs >= 0. */
  durationMs: number;
};

/** A job within a workflow run. Pure nested value object, no independent identity. */
export type JobTiming = {
  name: string;
  /** Duration in milliseconds. Invariant: durationMs >= 0. */
  durationMs: number;
  steps: StepTiming[];
};

/** Identity for the DuckDB store's scope — one logical dataset per (owner, repo) pair. */
export type RepoRef = {
  owner: string;
  repo: string;
};

/**
 * A single GitHub Actions workflow run, extended with `workflowName`
 * (domain-entities.md Q1) beyond the fixed application-design shape.
 *
 * Identity: `id` (GitHub's run ID) — globally unique across all of GitHub,
 * so no compound key is required for deduplication.
 *
 * Lifecycle: terminal classification only — a run is never observed before
 * it has finished; `conclusion` is fixed at collection time.
 */
export type WorkflowRun = {
  id: number;
  workflowName: string;
  trigger: 'push' | 'pull_request' | 'schedule' | 'other';
  conclusion: 'success' | 'failure' | 'cancelled';
  /** Duration in milliseconds. Invariant: durationMs >= 0. */
  durationMs: number;
  /** Invariant: reRunCount >= 0. 0 means no re-run occurred. */
  reRunCount: number;
  /** May be empty — a run that failed before any job started. */
  jobs: JobTiming[];
  /**
   * ISO-8601 timestamp the run started at (`startedAt`, reviewer finding 1),
   * added beyond the fixed application-design shape following the same
   * type-shape-extension precedent already used for `workflowName` (Q1) and
   * `StorageError` (BR17). Sourced from `run_started_at`/`updated_at` in the
   * raw GitHub API payload — `Collector` already parsed this value to
   * compute `durationMs` but previously discarded it instead of persisting
   * it. Required so `computeDurationTrend` can group by an actual calendar
   * date (BR13) instead of a synthetic per-run key.
   */
  startedAt: string;
};

// ---------------------------------------------------------------------------
// Error unions
// ---------------------------------------------------------------------------

/** Storage-layer failure: disk-full, permission, or schema-mismatch, distinct from ordinary constraint violations. */
export type StorageError = {
  kind: 'StorageError';
  message: string;
};

/** GitHub API authentication/authorization failure (401/403) or not-found (404) — fails fast, no retry. */
export type AuthError = {
  kind: 'AuthError';
  message: string;
};

/** All retry attempts (base + 3 retries = 4 total) against a 429/transient error were exhausted. */
export type RetryExhaustedError = {
  kind: 'RetryExhaustedError';
  message: string;
};

/** Invalid CLI arguments — detected before any Collector/Reporter call. */
export type UsageError = {
  kind: 'UsageError';
  message: string;
};

/**
 * `CollectError` extended with `StorageError` (reviewer finding 1):
 * `Collector.collectRuns` internally calls `findExistingRunIds`/`saveRuns`,
 * both `Result<_, StorageError>`. A storage failure propagates directly as
 * this variant — never remapped to AuthError/RetryExhaustedError, and never
 * retried (BR17 — retry scope is API-call-only).
 */
export type CollectError = AuthError | RetryExhaustedError | UsageError | StorageError;

/** `Reporter.generateReports` returns this when the store has zero rows for the target repo (BR7). */
export type EmptyStoreError = {
  kind: 'EmptyStoreError';
  message: string;
};

/**
 * `Reporter.generateReports`'s error union extended with `StorageError`
 * (reviewer finding 2), mirroring the `CollectError`/`StorageError`
 * extension precedent (BR17): `generateReports` internally calls
 * `WorkflowRunRepository.queryRunsByRepo`, which returns
 * `Result<_, StorageError>`. A genuine storage failure (locked/corrupt
 * DuckDB file, permission error) now propagates directly as this variant
 * instead of being relabeled as `EmptyStoreError` with a different message
 * — a type-shape addition to the union, not a change to `generateReports`'s
 * signature.
 */
export type ReportError = EmptyStoreError | UsageError | StorageError;

/** Failure writing the HTML report file — independent of the JSON write's outcome (BR9). */
export type HtmlWriteError = {
  kind: 'HtmlWriteError';
  message: string;
};

/** Failure writing the JSON report file — independent of the HTML write's outcome (BR9). */
export type JsonWriteError = {
  kind: 'JsonWriteError';
  message: string;
};

// ---------------------------------------------------------------------------
// Collector output types
// ---------------------------------------------------------------------------

export type CollectSummary = {
  runCount: number;
  dbPath: string;
};

export type CollectProgress = {
  page: number;
  runningCount: number;
};

// ---------------------------------------------------------------------------
// Aggregation entities (computed, not persisted) — views over WorkflowRun[]
// ---------------------------------------------------------------------------

export type DailyDurationPoint = {
  date: string;
  workflowName: string;
  meanDurationMs: number;
};

export type ConclusionBreakdown = {
  successPct: number;
  failurePct: number;
  cancelledPct: number;
};

/** Q3=A only: fraction of runs with reRunCount > 0 (proportion-of-runs-affected, not average-re-runs-per-run). */
export type ReRunFrequency = {
  reRunRatePct: number;
};

/** Closed-set breakdown — exactly these four buckets, unmatched trigger values collapse into `other` (BR12). */
export type TriggerBreakdown = {
  push: number;
  pull_request: number;
  schedule: number;
  other: number;
};

export type ReportAggregates = {
  durationTrend: DailyDurationPoint[];
  /** p95 of durationTrend's meanDurationMs values — the Duration Trend chart omits points above this threshold so a handful of outlier days don't flatten the rest of the series. */
  durationTrendP95Ms: number;
  conclusionBreakdown: ConclusionBreakdown;
  reRunFrequency: ReRunFrequency;
  triggerBreakdown: TriggerBreakdown;
};

/**
 * Independent per-format results — a single `Result<T, E>` cannot express a
 * partial "HTML failed, JSON succeeded" outcome (BR9).
 */
export type ReportOutcome = {
  html: Result<{ path: string }, HtmlWriteError>;
  json: Result<{ path: string }, JsonWriteError>;
};
