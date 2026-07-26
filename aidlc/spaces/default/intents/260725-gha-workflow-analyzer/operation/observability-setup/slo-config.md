# SLO/SLI Configuration — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/nfr-design/performance-design.md`,
> `construction/cli-analyzer/nfr-design/reliability-design.md`,
> `construction/cli-analyzer/nfr-design/security-design.md`.
> `monitoring-design.md`/`infrastructure-services.md` do not exist —
> `infrastructure-design` self-skipped (no cloud/AWS infrastructure).

## Q2 = A: No SLO/SLI defined

`performance-design.md` already fixed no hard latency/throughput target
(`performance-requirements.md` Q2 = A), and `reliability-design.md`
already declined uptime/health-check applicability (no long-running
process). Consistent with both, this stage defines **no** Service Level
Objective or Service Level Indicator for this tool:

- No availability SLO — there is no service to be "available"; the tool
  either runs successfully on invocation or it doesn't.
- No latency SLO — no fixed throughput/latency target was ever set
  upstream, and none is introduced here.
- No error budget, no burn-rate tracking, no error-budget policy — all
  of these derive from an SLO that does not exist for this project.

## Why not even an informal target (resolved: Q2 = A over Q2 = B)

An informal, undocumented-enforcement target ("collect should finish in
under N seconds for M runs") was considered and declined: this project
has no measured baseline yet (greenfield, first release), so any number
written here would be an unfounded guess rather than a grounded target.
`performance-design.md`'s own "Explicitly deferred" section already
states the correct process — a future requirements-analysis pass sets a
concrete target once real usage data exists. Duplicating a guessed
number here would contradict that documented deferral.

## Revisit trigger

Per `performance-design.md`: "If real performance problems are observed
in practice... a future requirements-analysis pass should set a concrete
target." This stage does not pre-empt that decision.
