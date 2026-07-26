# Incident Response Questions — GitHub Actions Workflow Run Analyzer CLI

> Consumes `operation/observability-setup/dashboards.md`,
> `operation/observability-setup/alarms.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`. This stage's
> `deployment-architecture.md` input does not exist: `infrastructure-design`
> (3.4) self-skipped this intent (`application-design/services.md` Q8 = A
> — no cloud/AWS infrastructure applies), and `alarms.md` already
> documented "no SNS routing, no on-call paging" for this local,
> single-invocation CLI. This stage's usual AWS Incident Manager/SSM
> Automation/AWS Backup framing does not fit a tool with no running
> service, no on-call team, and no persistent production data store
> beyond a user-owned local file. The questions below adapt "incident
> response" to what actually exists: a failed CLI invocation a single
> developer needs to diagnose and recover from.

## Q1: What are the realistic "failure modes" for this tool, given it has no running service to fail?

`code-summary.md`'s `ExitCode` enum and `domain-entities.md`'s
`CollectError` union already enumerate the complete failure surface:
auth failure, retry-exhausted (transient API failure), usage error,
storage error, report-generation error. Should the runbook be built
around this existing taxonomy, or should something broader be
considered?

A) Build the runbook directly around the existing `ExitCode`/`CollectError`
   taxonomy — one short diagnostic entry per failure category, no new
   failure modes invented
B) Broaden scope to include failure modes outside this taxonomy (e.g.
   corrupted DuckDB file from an interrupted write, disk full) — specify
   which

X. Other (please specify)

[Answer]: A) Build the runbook directly around the existing `ExitCode`/`CollectError` taxonomy — one short diagnostic entry per failure category, no new failure modes invented

## Q2: Is an on-call rotation / escalation matrix meaningful here?

`alarms.md` already established there is no paging and no on-call
rotation for this local developer CLI. Should `escalation-matrix.md`
still be produced in some reduced form, or explicitly marked N/A?

A) Explicitly N/A — document why (single-developer local tool, no team
   to escalate within) rather than fabricating roles/contacts that don't
   exist
B) Produce a minimal escalation note anyway (e.g. "who maintains this
   repo" — a single named point of contact for reporting a bug)

X. Other (please specify)

[Answer]: A) Explicitly N/A — document why (single-developer local tool, no team to escalate within) rather than fabricating roles/contacts that don't exist

## Q3: What "automated remediation" already exists, and is more needed?

`reliability-design.md` already implements retry-with-backoff (500ms
base, 2x multiplier, 8s cap, 3 retries) for transient API failures — the
tool's only automated remediation. Anything else worth adding as
automation (vs. manual runbook steps a developer follows by hand)?

A) The existing retry/backoff is the complete automated remediation;
   everything else in the runbook is a manual diagnostic/recovery step a
   developer follows themselves
B) Add a specific new automated remediation (specify what)

X. Other (please specify)

[Answer]: A) The existing retry/backoff is the complete automated remediation; everything else in the runbook is a manual diagnostic/recovery step a developer follows themselves

## Q4: Are RTO/RPO targets meaningful for a local, user-owned DuckDB file?

`reliability-design.md` already declined a backup strategy for the local
DuckDB file ("under the user's own backup/version-control discipline").
Should this stage still define a Recovery Time/Point Objective, or defer
entirely to the user's own file-management practice?

A) No RTO/RPO — defer entirely to the end user's own backup practice for
   their local `.duckdb` file, consistent with `reliability-design.md`
B) Define an informal recommendation (e.g. "re-run `collect` from
   scratch is an acceptable recovery path since GitHub retains the source
   data") without a formal RTO/RPO number

X. Other (please specify)

[Answer]: A) No RTO/RPO — defer entirely to the end user's own backup practice for their local `.duckdb` file, consistent with `reliability-design.md`
