# Tracing Configuration — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-design/reliability-design.md`,
> `construction/cli-analyzer/nfr-design/performance-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`.
> `monitoring-design.md`/`infrastructure-services.md` do not exist — no
> X-Ray (or equivalent) service exists for a local, no-cloud CLI.

## Q4 = A: No distributed tracing

`logical-components.md`'s Q3 = A already established a single failure
domain — the whole process is one blast radius, with no per-component
isolation. The only outbound calls are sequential `@octokit` HTTP
requests made directly by `Collector` (the sole component permitted to
import `@octokit`, per `security-design.md`'s import boundary), followed
by a local, in-process DuckDB read/write and a local file write for the
generated reports. There is no second service, no message queue, and no
cross-process boundary for a trace to correlate across.

## Why request-id correlation (Q4 = B) was declined

A request-id correlating `collect → store → report` was considered and
declined: those three steps already run sequentially within one process
invocation, in one call stack, with no concurrency and no cross-process
handoff — `reliability-design.md`'s "single failure domain" position
means there is nothing a correlation ID would disambiguate that the
process's own single, linear execution doesn't already make obvious from
the exit code and any error message alone.

## Revisit trigger

If a future version of this tool adds a distributed component (a
scheduled service, a webhook receiver, multiple cooperating processes),
tracing should be reconsidered at that point's own NFR design stage —
not retrofitted here speculatively.
