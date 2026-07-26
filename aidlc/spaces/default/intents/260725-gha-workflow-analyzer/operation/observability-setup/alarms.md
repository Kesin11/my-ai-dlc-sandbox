# Alarms — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-design/performance-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`.
> `monitoring-design.md`/`infrastructure-services.md` do not exist —
> `infrastructure-design` self-skipped (no cloud/AWS infrastructure per
> `application-design/services.md` Q8 = A).

## Position: no CloudWatch alarms, no SNS routing, no on-call paging

Alarms exist to page a human when a **running** service degrades.
There is no running service here: the tool starts, does one `collect`
or `report` invocation, and exits (`reliability-design.md`'s
Lifecycle). Nothing is "up" between invocations to alarm on, and there
is no on-call rotation for a local developer CLI.

## What replaces alerting for this tool

The tool's own exit code (see `dashboards.md`'s golden-signals table) IS
the alerting mechanism, scoped to a single invocation rather than a
fleet:

- A non-zero exit code (`Usage=1`, `ApiError=2`, `StorageError=3`,
  `ReportError=4`) is itself the "alert" — surfaced synchronously to
  whatever invoked the tool (a developer's shell, or a CI job step).
- If this tool is invoked as a step inside a GitHub Actions workflow
  (the deployment target `deployment-log.md` documents), a non-zero
  exit code fails that step natively — GitHub Actions' own job-failure
  notification (email/Slack integration, if the invoking workflow has
  one configured) is the equivalent of an alarm notification. That
  routing belongs to the invoking workflow's own configuration, not to
  this tool.
- `security-design.md`'s fixed-message-template pattern ensures a
  failure's error message names the failure category without leaking
  credentials — so whatever surfaces the "alarm" (a CI log, a terminal)
  is safe to look at directly.

No SLO-derived burn-rate alerting exists, consistent with `slo-config.md`
(Q2 = A: no SLO/SLI defined for this tool).
