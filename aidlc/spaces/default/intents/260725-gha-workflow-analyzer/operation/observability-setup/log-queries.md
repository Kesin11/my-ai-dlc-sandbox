# Log Queries — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-design/performance-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`.
> `monitoring-design.md`/`infrastructure-services.md` do not exist — no
> CloudWatch Logs group exists for a local, no-cloud CLI
> (`environment-inventory.md`).

## Position: no CloudWatch Logs Insights

There is no centralized log-aggregation service for this tool. Two
existing surfaces already cover the "query my logs" need (Q3, resolved
via discussion — DuckDB UI added to the original two-option answer set):

## 1. GitHub Actions run log (process stdout/stderr)

When this tool runs as a step inside a GitHub Actions workflow
(`deployment-log.md`'s documented usage context, and `project.md`'s note
that "this tool is expected to run inside GitHub Actions itself"), every
`console.log`/`console.error` line and the `Collector`'s `onProgress`
output land in that step's own captured log, retained per the
repository's standard GitHub Actions log-retention setting. No
additional log shipping, no log group, no retention policy is configured
by this project — GitHub Actions' own log capture is the query surface,
and it is already timestamped and searchable through the GitHub Actions
UI/API without any change here.

## 2. DuckDB UI — ad-hoc queries against the stored data

DuckDB ships a built-in web-based SQL notebook: running
`duckdb <path-to-file>.duckdb -ui` (or `CALL start_ui();` from any
DuckDB session connected to the file) opens a local browser UI against
the project's own `.duckdb` file — the same file
`WorkflowRunRepository` reads and writes (`workflow-run-repository.ts`).
This gives a user direct SQL access to the raw collected
`workflow_runs` table, beyond whatever the four fixed aggregates in
`html-report.ts` already compute — e.g. ad-hoc filters, one-off
groupings, or exploring a specific run's job/step timing data that the
generated report doesn't show.

- No new artifact or code is added by this project to enable this — it
  is an existing capability of the `duckdb` dependency already declared
  in `package.json` (`tech-stack-decisions.md`).
- Usage is documented here (and should be added to `README.md` at a
  future doc-touch-up) as: `duckdb <path-to-file>.duckdb -ui`, then query
  the `workflow_runs` table directly.
- This complements, not replaces, the generated HTML report
  (`dashboards.md`): the HTML report is the fixed/repeatable view; the
  DuckDB UI is the ad-hoc/exploratory view.

## Explicitly out of scope

No log shipping to any external system (CloudWatch, Datadog, etc.), no
structured-JSON-log format change (`Q1` resolved to "existing signals
sufficient" in `dashboards.md`), and no log retention policy beyond
whatever GitHub Actions and the user's own local machine already apply.
