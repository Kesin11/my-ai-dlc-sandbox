# Functional Design — Questions (Unit: cli-analyzer)

> Scope: workshop (Standard depth). Consumes `unit-of-work.md`,
> `unit-of-work-story-map.md`, `requirements.md`,
> `application-design/{components,component-methods,services}.md`.
> `component-methods.md` already fixes every public method signature and
> `Result<T,E>` error union — these questions target the business-logic
> detail *inside* those methods that Application Design deliberately left
> open (aggregation formulas, entity lifecycle, edge-case rules), not
> re-litigating the component contracts themselves.

## Q1 — Duration-trend aggregation (FR3.1)

`Reporter.generateReports` computes "duration trend" for the HTML report.
What is the aggregation unit and window?

- A. Mean run duration grouped by day, over all collected history (no
  rolling window — simplest for a workshop-scope local tool).
- B. Mean run duration grouped by day, over a trailing 30-day window only.
- C. Median (not mean) run duration grouped by day.
- D. Per-workflow-name grouped trend (not just per-repo).
- X. Other (please specify)

[Answer]: D — Per-workflow-name grouped trend. Requires extending
`WorkflowRun` with a new `workflowName: string` field (not present in
application-design's `component-methods.md`) — confirmed via follow-up as
an intentional Functional Design extension, collected as part of FR1.4's
per-run data. See `domain-entities.md` and `business-logic-model.md` for
the extension.

## Q2 — Success/failure/cancelled rate definition

FR3.1 requires a "success/failure rate." How is `cancelled` treated?

- A. Three-way split: success % / failure % / cancelled %, all three shown
  (cancelled is not folded into failure — it's a distinct outcome, e.g. a
  superseded run). Matches `WorkflowRun.conclusion`'s three-value type in
  `component-methods.md`.
- B. Two-way split: success % / failure % where cancelled counts as failure.
- C. Two-way split: success % / non-success % where cancelled and failure
  are both non-success but not distinguished.
- X. Other (please specify)

[Answer]: A

## Q3 — Re-run frequency definition

FR1.4/FR3.1 track "re-run count" and "re-run frequency." What does the
report show?

- A. Re-run frequency = (count of runs with `reRunCount > 0`) / (total
  runs) — "what fraction of runs needed at least one re-run."
- B. Re-run frequency = sum of all `reRunCount` values / total runs —
  "average re-runs per run."
- C. Both A and B shown side by side.
- X. Other (please specify)

[Answer]: A

## Q4 — Trigger-type breakdown granularity

FR3.1's "breakdown by trigger type" — which trigger values are tracked?

- A. Exactly the four named in `component-methods.md`'s
  `WorkflowRun.trigger` type: `push`, `pull_request`, `schedule`, `other`.
- B. Expand `other` into more granular GitHub event names
  (`workflow_dispatch`, `release`, etc.) at the domain-entity level.
- X. Other (please specify)

[Answer]: A

## Q5 — Zero-data / zero-success boundary handling

`Reporter` must handle the "zero rows" case (FR3.5, already returns
`EmptyStoreError`) and the "rows exist but all cancelled/none successful"
case (US3's zero-data-boundary AC) without dividing by zero. What's the
exact business rule for percentage fields when the denominator segment is
zero?

- A. If total runs > 0 but a specific bucket (e.g. zero failures) is 0,
  render that bucket's percentage as `0%` (not `N/A` or blank) — division
  by the non-zero total is always well-defined here.
- B. Render `N/A` for any bucket that has zero occurrences, to distinguish
  "zero occurrences" from "zero percent of a large sample."
- X. Other (please specify)

[Answer]: A

## Q6 — Domain entity lifecycle states

`domain-entities.md` needs to document `WorkflowRun`'s lifecycle. Per
`component-methods.md`'s type, `conclusion` is one of
`success | failure | cancelled` — is this a true state machine (a run
transitions between these) or a terminal classification fixed at
collection time?

- A. Terminal classification only — by the time this tool collects a run
  via the GitHub API, the run has already finished; there is no in-tool
  state transition to model (no "queued"/"in_progress" states are
  collected). Matches OQ1's still-open question about re-run updates;
  treat as fixed at collection time, not evolving in this tool.
- B. A real lifecycle should be modeled (`queued → in_progress →
  completed`), even though only the terminal state is currently collected,
  to leave room for future in-progress tracking.
- X. Other (please specify)

[Answer]: A

## Q7 — Business rule for `findExistingRunIds` scope

`Collector` calls `findExistingRunIds(repo)` before paginating (Q4 of
application-design). Is "already collected" scoped per-repo only, or
could the same run ID theoretically appear across two different repos'
data (requiring a compound key)?

- A. Per-repo scope is sufficient — GitHub run IDs are globally unique
  across all of GitHub, so no compound key is needed; `findExistingRunIds`
  filtering by `repo` is purely a performance/query-shape choice, not a
  correctness requirement.
- B. A compound `(owner, repo, runId)` key is required for correctness.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Prompt:** Does this all look correct before I generate the artifacts?

- Looks correct — Generate the artifact from these answers
- Request changes — Revise one or more answers before generation

[Answer]: Looks correct
