# NFR Validation Matrix — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-requirements/performance-requirements.md`,
> `construction/cli-analyzer/nfr-requirements/scalability-requirements.md`,
> `construction/cli-analyzer/nfr-design/performance-design.md`,
> `construction/cli-analyzer/nfr-design/scalability-design.md`,
> `operation/observability-setup/dashboards.md`.

## Target vs. actual

| NFR | Target | Actual | Status |
|---|---|---|---|
| Latency (collect/report) | None set (`performance-requirements.md` Q2 = A) | Not measured (Q1 = A: load test skipped) | N/A — no target to validate against |
| Throughput | None set | Not measured | N/A |
| Scalability / capacity threshold | None set (`scalability-requirements.md`/`scalability-design.md`: not applicable) | Not measured | N/A — no scaling design exists |
| Auto-scaling behavior | None set | Not measured (Q3 = A) | N/A — no compute layer to scale |
| Correctness under pagination (BR3) | Full completion, no early stop | Verified functionally in `build-and-test`/`deployment-execution` (not this stage) | Covered elsewhere, out of this matrix's scope |

## Why every performance/scalability row is N/A

This project's NFR design deliberately deferred setting a quantitative
performance or scalability target (see `performance-requirements.md`'s
"deliberate deferral, not an oversight" and `scalability-design.md`'s
"not applicable" position). A validation matrix's purpose is to compare
measured actuals against a fixed target; with no target fixed anywhere
upstream, every performance/scalability row in this matrix is
necessarily N/A rather than pass/fail. This is the correct, honest
outcome for this project's scope — not a gap in this stage's execution.

## Revisit trigger

If a future requirements-analysis pass sets a concrete performance or
scalability target, this matrix should be regenerated against real
measured data at that point.
