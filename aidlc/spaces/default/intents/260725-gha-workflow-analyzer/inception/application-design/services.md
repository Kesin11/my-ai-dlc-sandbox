# Services — GitHub Actions Workflow Run Analyzer CLI

> Source: `components.md`, `application-design-questions.md`. Consumes
> `inception/practices-discovery/team-practices.md`.

## Service topology

This is a **single-process, single-deployable modular monolith** (Q7 = A) —
there are no independently deployed or independently scaled "services" in
the distributed-systems sense. The four components in `components.md`
(CliRunner, Collector, Reporter, WorkflowRunRepository) are the closest
equivalent to "services" this stage produces, and they are documented here
in that role.

## Orchestration pattern: orchestration, not choreography

`CliRunner` is the single orchestrator: it directly invokes `Collector` or
`Reporter` and owns the end-to-end flow of one CLI invocation. Neither
`Collector` nor `Reporter` invoke each other, and neither publishes events
for the other to react to — there is no choreography, no message broker,
and no shared event bus (Q2). The only cross-component signal beyond a
direct call/return is the `onProgress` callback `CliRunner` passes into
`Collector` (Q2 = B), which is still a synchronous, in-process mechanism.

## Communication contracts

| From | To | Mechanism | Contract |
|---|---|---|---|
| CliRunner | Collector | direct async function call | `collectRuns(repo, { onProgress }) → Promise<Result<CollectSummary, CollectError>>` |
| CliRunner | Reporter | direct async function call | `generateReports(repo) → Promise<Result<ReportSummary, ReportError>>` |
| Collector | WorkflowRunRepository | direct async function call | `findExistingRunIds`, `saveRuns` |
| Reporter | WorkflowRunRepository | direct async function call | `queryRunsByRepo` |
| Collector | GitHub Actions API (external) | HTTPS via `@octokit` | paginated REST calls, retried per Q6 |
| Reporter | filesystem (external) | Node `fs` writes | HTML + JSON report files |
| WorkflowRunRepository | DuckDB file (external) | DuckDB Node binding | local embedded database, no network |

All in-process calls return `Result<T, E>` (`neverthrow`, Q5) rather than
throwing — this is the uniform "service contract" style across every
component boundary in this system, standing in for a network API contract
since there is no network between these components.

## Lifecycle and scaling characteristics

- **Lifecycle:** Each CLI invocation is a single, short-lived process —
  start, run one command (`collect` or `report`), exit. No long-running
  server process, no background workers (C2: manual invocation only).
- **Scaling:** Not applicable in the traditional sense — there is one user
  running one command at a time against one local DuckDB file (NFR1: small
  scale, hundreds to a few thousand runs). No concurrent-invocation
  handling is designed at this stage (not named in any FR/NFR); if this
  ever matters it belongs in a later NFR Requirements/NFR Design pass, not
  invented here.
- **State:** All state lives in the DuckDB file that `WorkflowRunRepository`
  owns. `CliRunner`, `Collector`, and `Reporter` are stateless between
  invocations.

## Cloud/infrastructure services

None. No AWS or other cloud service is part of this system (Q8 = A) — this
is a local CLI tool per NFR5 and `team-practices.md`'s Deployment section.
`aidlc-aws-platform-agent` has no service-mapping contribution to this
artifact.
