# Escalation Matrix — GitHub Actions Workflow Run Analyzer CLI

> Consumes `operation/observability-setup/dashboards.md`,
> `operation/observability-setup/alarms.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`.
> `deployment-architecture.md` does not exist — `infrastructure-design`
> self-skipped (no cloud/AWS infrastructure).

## Q2 = A: Explicitly N/A

There is no on-call rotation, no severity-level escalation path, and no
notification channel for this tool. `alarms.md` already documented "no
SNS routing, no on-call paging" and `team.md` confirms this is a
single-package CLI with no multi-service topology and no distribution
plan beyond local/internal use (README-documented install). An
escalation matrix models paths between severity levels and responding
teams — neither exists here, so this document records that explicitly
rather than fabricating severity levels, response-time SLAs, or
contact roles that have no one behind them.

## What replaces escalation for this tool

- A failed invocation is diagnosed and resolved by the same developer
  who ran it, using `runbooks.md`.
- If a runbook entry doesn't resolve the failure, the natural next step
  is opening an issue against this repository (standard OSS/internal
  bug-report flow) — not a paging escalation.

No severity levels, response-time targets, or named on-call contacts are
defined by this stage.
