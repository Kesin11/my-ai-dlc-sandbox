# Incident Response Plan — GitHub Actions Workflow Run Analyzer CLI

> Consumes `operation/observability-setup/dashboards.md`,
> `operation/observability-setup/alarms.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`.
> `deployment-architecture.md` does not exist — `infrastructure-design`
> self-skipped (no cloud/AWS infrastructure). No AWS Incident Manager
> integration exists for a local-only CLI with no running service.

## Position: no formal incident management system

`alarms.md` already established there is no paging and no on-call
rotation for this tool — a "declared incident" in the traditional sense
(a customer-impacting service degradation triggering a team response)
cannot occur, because there is no running service to degrade
(`reliability-design.md`). What follows is this project's real
equivalent: what a single developer does when the tool fails.

## Incident-equivalent flow (single-developer scope)

1. **Detect:** the CLI invocation exits non-zero, or `report` produces
   unexpected output. The exit code (`dashboards.md`'s golden signals)
   is the sole detection signal — no monitoring system watches for this
   independently.
2. **Diagnose:** match the exit code / message against `runbooks.md`'s
   per-`ExitCode` entries.
3. **Recover:** follow the matched runbook's recovery steps. Every
   documented failure mode is either directly retryable (safe due to
   `collect`'s idempotent dedup-by-run-ID) or resolved by a local
   environment fix (credentials, disk space, file lock).
4. **Review (optional, lightweight):** if a failure recurs or reveals a
   gap the runbook doesn't cover, note it — this is the natural feed
   into a future `feedback-optimization` pass or a new
   `requirements-analysis` cycle, not a formal blameless-postmortem
   process (there is no team to convene one with).

## RTO/RPO (Q4 = A: not defined)

No formal Recovery Time Objective or Recovery Point Objective is
defined. `reliability-design.md` already declined an automated backup
strategy for the local DuckDB file, leaving it "under the user's own
backup/version-control discipline." Consistent with that: recovery time
and data currency are the end user's own concern, not a target this
project commits to.

- Informal note (not a target): if the local `.duckdb` file is lost or
  corrupted, `collect` can be re-run from scratch against GitHub's own
  API — GitHub itself retains the source workflow-run data, so this
  tool's local store is a reconstructible cache, not a system of record.

## Communication procedures (Q2 = A: N/A)

No incident communication procedure is defined — see
`escalation-matrix.md` for the explicit N/A rationale (single-developer
tool, no team to notify).
