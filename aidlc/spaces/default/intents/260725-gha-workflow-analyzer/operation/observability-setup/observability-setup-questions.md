# Observability Setup Questions — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-design/{performance-design,security-design,reliability-design}.md`,
> `operation/deployment-execution/deployment-log.md`. `infrastructure-design`
> (3.4) self-skipped this intent (`application-design/services.md` Q8 = A:
> no cloud/AWS infrastructure applies), so `monitoring-design.md` and
> `infrastructure-services.md` do not exist to consume — there is no
> CloudWatch namespace, no hosted environment, and no long-running process
> to instrument. This stage's usual CloudWatch-dashboards/alarms/X-Ray
> framing does not fit a local, on-demand, single-invocation CLI
> (`reliability-design.md`: "no long-running process to health-check";
> `environment-inventory.md`: "no cloud environments"). The questions below
> adapt "observability" to what actually exists: process exit codes,
> stderr/stdout output, and the fact this tool is expected to run as a
> step inside GitHub Actions itself (`project.md`'s error-mapping
> convention note).

## Q1: What should count as this tool's "golden signals" given it has no server to monitor?

`code-summary.md` already implements a fixed `ExitCode` enum
(`Success=0, Usage=1, ApiError=2, StorageError=3, ReportError=4`) as the
tool's sole machine-readable signal, plus an `onProgress` callback
(`page`, `runningCount`) surfaced during `collect`. Is that the complete
signal set to formalize as this stage's "golden signals," or should
anything be added?

A) The existing exit-code taxonomy + progress callback is sufficient —
   this stage documents them as the golden signals; no new instrumentation
B) Add a `--verbose`/`--debug` CLI flag that prints structured
   per-page/per-query timing to stderr, for troubleshooting slow runs
C) Add structured JSON logging (one JSON line per event) to stdout/stderr
   for machine parsing by whatever CI system invokes this tool

X. Other (please specify)

[Answer]: A) The existing exit-code taxonomy + progress callback is sufficient — this stage documents them as the golden signals; no new instrumentation

## Q2: Are any SLOs/SLIs meaningful for a single-invocation local CLI?

`reliability-design.md` and `performance-design.md` both already declined
uptime/latency SLAs as inapplicable (no server, no fixed throughput
target per `performance-requirements.md` Q2 = A). Should this stage still
define an informal operational target (e.g. "collect completes within N
seconds for M runs") for documentation purposes, or leave it undefined?

A) No SLO/SLI — nothing to define; document that explicitly and move on
B) Define one informal, non-enforced target in this stage's output for
   future reference (not wired into any alerting, since there is nothing
   to alert)

X. Other (please specify)

[Answer]: A) No SLO/SLI — nothing to define; document that explicitly and move on

## Q3: What satisfies "dashboards" and "log queries" for this tool?

There is no CloudWatch (or other) dashboard to build, and no centralized
log aggregation system — GitHub Actions itself captures stdout/stderr per
step run, and the tool's own `report` command already generates an HTML
file (`html-report.ts`) as its primary output.

A) The generated HTML report IS the closest equivalent to a "dashboard";
   the GitHub Actions run log IS the closest equivalent to a "log query"
   surface — document both as such, with no new artifacts built
B) Something more is needed (specify what)

X. Other (please specify)

[Answer]: X) Discussed — DuckDB ships a built-in "DuckDB UI"
(`duckdb <file> -ui`, or `CALL start_ui();` from any DuckDB session),
a local web-based SQL notebook that opens against the stored `.duckdb`
file for ad-hoc querying. Resolution: document BOTH the HTML report
(fixed-aggregate dashboard equivalent) AND the DuckDB UI (ad-hoc
log-query equivalent against the raw stored data) in `log-queries.md`.
No new artifact is built — this documents existing tool capabilities
(the project's own DuckDB dependency) already available to any user
with the stored `.duckdb` file.

## Q4: Is distributed tracing (X-Ray or equivalent) needed anywhere in this tool?

The only outbound calls are sequential `@octokit` requests from a single
process (`logical-components.md` Q3 = A: single failure domain, no
per-component isolation); there is no distributed system to trace across.

A) No — document that tracing is not applicable; no instrumentation added
B) Yes — add request-id correlation across the collect→store→report path
   for future debugging value

X. Other (please specify)

[Answer]: A) No — document that tracing is not applicable; no instrumentation added
