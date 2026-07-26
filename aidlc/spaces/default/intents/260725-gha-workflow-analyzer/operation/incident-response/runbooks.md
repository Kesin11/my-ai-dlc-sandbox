# Runbooks — GitHub Actions Workflow Run Analyzer CLI

> Consumes `operation/observability-setup/dashboards.md`,
> `operation/observability-setup/alarms.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`. This stage's
> `deployment-architecture.md` input does not exist — `infrastructure-design`
> self-skipped (no cloud/AWS infrastructure per
> `application-design/services.md` Q8 = A). No SSM Automation library or
> AWS Incident Manager integration exists for a local-only CLI; `alarms.md`
> already established there is no paging/on-call rotation to trigger a
> runbook. These are manual diagnostic steps a developer follows
> themselves when a single CLI invocation exits non-zero.

## Position: no SSM Automation library

There is no AWS account, no SSM-managed instance, and no automation
document to author (`environment-inventory.md`: no cloud environments).
The five runbook entries below (Q1 = A: built directly around the
existing `ExitCode`/`CollectError` taxonomy, no new failure modes
invented) are plain manual steps, triggered by reading the tool's own
exit code and stderr message (`dashboards.md`'s golden signals).

## Runbook: `ExitCode.Usage` (1)

- **Trigger:** invocation exited 1 with a usage-error message.
- **Cause:** missing/malformed CLI argument (e.g. `--repo` not supplied),
  caught by `CliRunner`'s fail-before-dispatch validation (BR15) before
  any network or storage call was made.
- **Recovery:** re-run with corrected arguments per the message and
  `README.md`'s usage section. No state was touched — safe to retry
  immediately.

## Runbook: `ExitCode.ApiError` (2)

- **Trigger:** invocation exited 2, message names an authentication or
  API failure.
- **Cause:** either (a) `AuthError` — `GITHUB_TOKEN`/`GH_TOKEN` missing,
  expired, or lacking required scopes (`security-design.md`'s credential
  handling), or (b) `RetryExhaustedError` — a transient network/429
  error survived all 4 attempts of the built-in retry/backoff
  (`reliability-design.md`).
- **Recovery:**
  1. For an auth message: verify `GITHUB_TOKEN`/`GH_TOKEN` is set and
     has required scopes (`gh auth status` if using the `gh` credential
     helper), then re-run.
  2. For a retry-exhausted message: the underlying GitHub API issue was
     likely transient (rate limit, brief outage) — wait and re-run
     `collect`; it is idempotent (dedup on run ID via
     `findExistingRunIds`), so re-running is always safe.

## Runbook: `ExitCode.StorageError` (3)

- **Trigger:** invocation exited 3, message names a storage failure
  (e.g. "database file locked or inaccessible").
- **Cause:** the local DuckDB file is locked by another process, the
  directory is not writable, or disk is full
  (`reliability-design.md`'s "Storage failure handling").
- **Recovery:** confirm no other process (including a concurrent
  invocation of this same tool) holds the DuckDB file open, confirm
  write permission and free disk space on the file's directory, then
  re-run. No retry is attempted automatically for storage failures
  (retry scope is API-call-only, per `reliability-design.md`).

## Runbook: `ExitCode.ReportError` (4)

- **Trigger:** invocation exited 4 during `report`.
- **Cause:** either the HTML or JSON report file failed to write (e.g.
  output path not writable, disk full) — `CollectError`'s `StorageError`
  variant is distinct from `ReportError` (verified in
  `code-summary.md`'s Review section); this exit code is
  report-generation-specific.
- **Recovery:** confirm the output directory is writable and has free
  space, then re-run `report` — it reads already-collected data from the
  DuckDB file and does not require re-running `collect`.

## Runbook: empty store

- **Trigger:** `report` produces an "empty store" condition
  (`EmptyStoreError` per `domain-entities.md`).
- **Cause:** `report` was invoked before any `collect` run persisted data
  for the target repo.
- **Recovery:** run `collect --repo <owner/repo>` first, then `report`.

## What this project deliberately does NOT add (Q1 = A, Q3 = A)

- No runbook entry for failure modes outside the existing
  `ExitCode`/`CollectError` taxonomy (e.g. speculative DuckDB file
  corruption scenarios) — Q1 resolved to keep the runbook scoped to
  what the code actually enumerates.
- No new automated remediation beyond the existing retry/backoff — Q3
  resolved that the existing mechanism is sufficient; every runbook
  entry above is a manual step a developer executes themselves.
