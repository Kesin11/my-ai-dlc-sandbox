# Anomaly Detection Configuration — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-design/performance-design.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`.
> `monitoring-design.md`/`infrastructure-services.md` do not exist —
> `infrastructure-design` self-skipped (no cloud/AWS infrastructure).

## Position: no CloudWatch anomaly detection

Anomaly detection (e.g. CloudWatch's statistical anomaly-detection
alarms) models a metric's expected range over time from a continuous
stream of data points emitted by a running service. This tool has no
such stream: it produces at most one exit code and one progress trace
per invocation, with no continuously-running process to sample
(`reliability-design.md`; `slo-config.md`'s "no SLO/SLI" position). There
is no metric time series for an anomaly-detection model to fit.

## What this means in practice

- No CloudWatch (or equivalent) anomaly-detection model is configured —
  there is no metric namespace to attach one to.
- The closest available signal for "is this run behaving unusually" is
  the golden-signal pair already documented in `dashboards.md` (exit
  code, progress count) — a human reviewing a CI log or terminal output
  can compare a run's `runningCount` progression or its exit code against
  their own expectation, which is a manual, not automated, anomaly check.
- Should a future version introduce a persistent/scheduled invocation
  pattern (e.g. a recurring scheduled collection), revisit this decision
  at that point's own NFR design stage, where a real metric series would
  first come into existence.

No new instrumentation or configuration is added by this stage.
