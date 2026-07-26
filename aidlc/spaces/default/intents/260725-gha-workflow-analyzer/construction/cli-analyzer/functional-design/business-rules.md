# Business Rules — Unit: cli-analyzer

> Source: `functional-design-questions.md`. Consumes `domain-entities.md`,
> `requirements.md`, `application-design/component-methods.md`,
> `inception/units-generation/unit-of-work-story-map.md` (fixes the US
> implementation order this Unit follows: US5 → US1 → US2, and US3 → US4;
> US6 is a cross-cutting constraint on US1 rather than an ordered step —
> the BRs below cite individual US/AC numbers per that map's numbering).

## Collection Rules (Collector)

- **BR1 (Deduplication, Q7):** A run is "already collected" if and only if
  its `id` exists in the DuckDB store for the target repo — scope is
  per-repo query shape, not per-repo correctness (`id` is globally
  unique). `Collector` never re-fetches or re-persists a run whose `id`
  is already present (FR1.5).
- **BR2 (Retry boundary):** Retries apply only to 429 (rate limit) and
  transient network errors, up to 3 attempts with exponential backoff
  (NFR3's testable bound). 401/403/404 never retry — fail fast with a
  clear message (US2 AC2). The exact backoff delay/multiplier/cap values
  are deferred to NFR Requirements/NFR Design (per `requirements.md`'s
  documented deferral); this stage fixes only the retry *count* and the
  retryable-vs-fail-fast classification.
- **BR3 (Pagination completeness):** Collection is not considered
  complete until every available GitHub API page has been fetched — a
  partial-page result is never persisted as if it were the full dataset
  (US1 AC5).
- **BR4 (Token confidentiality):** `GITHUB_TOKEN` never appears in any
  `CollectError` message, log line, or terminal output, including retry/
  failure paths (US6 AC2, NFR2).

## Storage Rules (WorkflowRunRepository)

- **BR5 (Transactional write):** `saveRuns` persists a page's worth of
  new runs (and nested job/step data) in a single transaction — a
  partial-page write never leaves the store with some but not all of a
  page's runs recorded.
- **BR6 (No upsert needed):** Because `Collector` filters out already-
  collected run IDs before calling `saveRuns` (BR1), the storage layer
  never needs conflict/upsert logic — every row `saveRuns` receives is
  guaranteed new.
- **BR17 (Storage failure during collect, reviewer finding 1):** If
  `findExistingRunIds` or `saveRuns` returns `Err(StorageError)` during
  `collectRuns`, `Collector` propagates it directly as `CollectError`'s
  `StorageError` variant (an extension to the fixed `CollectError` union
  — see `domain-entities.md`) rather than retrying (BR2's retry scope is
  API-call-only, never storage) or silently discarding it. A
  `findExistingRunIds` storage failure aborts collection before any page
  is fetched (no partial dedup state); a `saveRuns` storage failure aborts
  after the current page's data was already fetched but not persisted —
  in-memory `newRuns` for that page is discarded, consistent with BR5's
  transactional guarantee (no partial page ever reaches the store).

## Reporting Rules (Reporter)

- **BR7 (Empty-store gate, FR3.5):** If `queryRunsByRepo` returns zero
  rows, `Reporter` returns `Err(EmptyStoreError)` immediately — no HTML
  or JSON file is written, and no aggregate computation is attempted
  (avoids any accidental divide-by-zero path entirely, rather than
  computing and then hiding a bad result).
- **BR18 (Storage failure during report, reviewer finding 2):** If
  `queryRunsByRepo` returns `Err(StorageError)` during `generateReports`,
  `Reporter` propagates it directly as `ReportError`'s `StorageError`
  variant (an extension to the fixed `EmptyStoreError | UsageError` union
  — see `domain-entities.md`), never relabeled as `EmptyStoreError` (BR7
  is reserved for the genuine zero-rows case). `CliRunner` maps this
  variant to `ExitCode.StorageError`, distinct from the report-generation
  error code used for HTML/JSON write failures (BR16).
- **BR8 (Zero-bucket percentage, Q5):** For any computed percentage field
  (success/failure/cancelled rate) where the total run count is
  `> 0` but a specific bucket's count is `0`, that bucket renders as
  literal `0%` — never `N/A` or blank. `N/A` is reserved exclusively for
  the whole-report empty-store case (BR7), not for any individual bucket
  within a non-empty report.
- **BR9 (Independent format writes):** HTML and JSON generation are
  attempted independently; a failure writing one format is recorded in
  that format's own `Result` in `ReportOutcome` and never prevents or
  hides the attempt at the other format (US4 AC2, FR3.3 — already fixed
  at the type level in `component-methods.md`'s `ReportOutcome`; this
  rule is the business-level restatement).
- **BR10 (Success/failure/cancelled are three distinct buckets, Q2):**
  `cancelled` is never folded into `failure` in any aggregate — every
  percentage breakdown sums `successPct + failurePct + cancelledPct =
  100%` (subject to floating-point rounding) across exactly three
  buckets, never two.
- **BR11 (Re-run frequency definition, Q3):** Re-run frequency is
  computed as `(count of runs where reRunCount > 0) / (total run count)`
  — a proportion-of-runs-affected metric, not an average-re-runs-per-run
  metric. Only this one definition is shown (Q3 = A, not the "both"
  option).
- **BR12 (Trigger breakdown is closed-set, Q4):** The trigger-type
  breakdown always reports exactly the four buckets fixed in
  `domain-entities.md`'s `TriggerBreakdown` type (`push`, `pull_request`,
  `schedule`, `other`) — no dynamic/open-ended category list. Any GitHub
  event type not explicitly named collapses into `other`.
- **BR13 (Duration trend grouping, Q1):** The duration-trend series is
  grouped by `(date, workflowName)` pairs, computed as the mean
  `durationMs` of all runs sharing that date and workflow name, over the
  full collected history (no rolling window). A repo with N distinct
  workflow names shows N trend series, not one combined series.
  **Revision (reviewer finding 1):** `date` is the calendar-date portion
  (`YYYY-MM-DD`) of `WorkflowRun.startedAt` (a real, persisted timestamp
  — see `domain-entities.md`'s `startedAt` extension), not a per-run-unique
  synthetic key — the original implementation's `run-<id>` key meant no
  group ever contained more than one run, so `meanDurationMs` degenerated
  to a single run's `durationMs` in every case. `html-report.ts` sorts the
  resulting date labels chronologically (`Date.parse`-based), not
  lexicographically, so multi-digit run counts no longer scramble the
  chart's X-axis order.
- **BR14 (Deterministic output, tier-3 test strategy):** Given the same
  underlying DuckDB data, repeated `report` invocations produce
  byte-identical HTML/JSON output except for the `generatedAt` timestamp
  field — row ordering and floating-point formatting must be
  deterministic (per `team-practices.md`'s snapshot-test strategy).

## CLI Boundary Rules (CliRunner)

- **BR15 (Fail-before-dispatch):** Argument validation failures (missing
  `--repo`, malformed owner/repo string) are detected and mapped to the
  usage-error exit code before `Collector`/`Reporter` is invoked at all
  (US5 AC4) — no partial collection or report attempt on a bad invocation.
- **BR16 (Exit code precedence on partial report failure):** If
  `handleReport` observes `outcome.html` as `Err` and `outcome.json` as
  `Ok` (or vice versa), the process still exits with the report-
  generation error code — success requires both formats to succeed, even
  though both are always attempted (BR9).
