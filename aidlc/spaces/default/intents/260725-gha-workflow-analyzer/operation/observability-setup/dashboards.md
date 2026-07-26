# Dashboards — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-design/performance-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`. This
> stage's `monitoring-design.md` and `infrastructure-services.md` inputs
> do not exist: `infrastructure-design` (3.4) self-skipped this intent
> (`application-design/services.md` Q8 = A — no cloud/AWS infrastructure
> applies), so there is no CloudWatch namespace, no hosted environment,
> and no monitoring/infrastructure design to consume. See
> `operation/environment-provisioning/environment-inventory.md` for the
> confirmed "no cloud environments" inventory.

## Position: no CloudWatch (or equivalent) dashboard

This is a local, on-demand, single-invocation CLI with no long-running
process and no server component (`reliability-design.md`: "no
long-running process to health-check"; `security-design.md`: "no
server, no cookies, no user sessions"). There is nothing for a CloudWatch
dashboard to poll, and building one would monitor infrastructure that
does not exist.

## What serves as the dashboard equivalent (Q3 = A, resolved via discussion)

Two artifacts this project already produces stand in for a dashboard:

1. **The generated HTML report** (`html-report.ts`, a chart.js
   dashboard-grid rendering the four fixed report aggregates — see
   `performance-design.md`'s restated aggregate computation). This is
   the **fixed-aggregate view**: whatever `report` computed at
   generation time, laid out visually. It answers "what happened across
   the collected runs" the same way a CloudWatch dashboard answers "what
   is the service doing right now" — just generated on demand rather
   than refreshed live, consistent with this tool having no live
   service to refresh against.
2. **The DuckDB UI** (see `log-queries.md` for the ad-hoc-query
   equivalent) — for anything the fixed HTML report doesn't already
   surface, the user queries the stored `.duckdb` file directly.

No new dashboard artifact is built. Both are documented here as the
tool's already-existing answer to "how do I see what's going on."

## Golden signals (Q1 = A)

Formalizing `code-summary.md`'s existing instrumentation as this
project's golden signals — no new instrumentation added:

| Signal | Source | What it tells you |
|---|---|---|
| Exit code | `src/cli/exit-code.ts` (`Success=0, Usage=1, ApiError=2, StorageError=3, ReportError=4`) | Which failure category (if any) ended the invocation — the tool's primary machine-readable signal, consumed directly by whatever CI step or shell script invokes it |
| Progress | `Collector`'s `onProgress({ page, runningCount })` callback (`collector.ts`) | Page-by-page collection progress during `collect`, printed to the invoking terminal/CI log |

Both are already implemented; this stage documents them rather than
adding anything new, per the resolved Q1 answer.
