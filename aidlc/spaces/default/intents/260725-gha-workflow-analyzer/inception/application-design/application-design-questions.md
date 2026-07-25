# Application Design — Questions

> Stage: application-design (inception). Lead: aidlc-architect-agent.
> Support: aidlc-aws-platform-agent, aidlc-design-agent. Scope: workshop
> (Standard depth). Source context:
> `inception/requirements-analysis/requirements.md`,
> `inception/user-stories/stories.md`,
> `inception/practices-discovery/team-practices.md`,
> `inception/refined-mockups/` artifacts.
>
> `team-practices.md` already fixes the tech stack (TypeScript/Node.js,
> `@octokit`, DuckDB, `commander`, `chart.js`) and a **layer-mirrored source
> structure**: Collection layer (isolates `@octokit`), Storage layer
> (repository interface over DuckDB), Reporting layer (depends only on
> storage), plus a CLI layer. This stage's job is largely to formalize that
> already-affirmed structure into concrete components/services/interfaces,
> not to re-decide it. There is no AWS/cloud infrastructure in this project
> (local CLI only, per NFR5/`team-practices.md` Deployment) — aidlc-aws-platform-agent
> has no service-mapping contribution to make here; that is noted explicitly
> rather than silently skipped.

## Q1. Component boundaries beyond the three named layers

`team-practices.md` names three layers (Collection, Storage, Reporting) plus
a CLI entry point. Should the CLI layer itself be split into components, or
treated as a single thin component?

- A. Single `CliRunner` component: parses args, dispatches to `collect` or
     `report`, maps errors to exit codes — no further internal split.
- B. Split into two components: `CollectCommand` and `ReportCommand`, each
     owning its own argument parsing and orchestration, sharing a small
     `ExitCode`/error-mapping utility.
- X. Other (please specify)

[Answer]: A

## Q2. Component communication pattern

Given this is a single-process CLI (no network boundary between these
components, no distributed system per Architecture Patterns' Decision
Framework):

- A. Direct in-process function/method calls between components (e.g. CLI
     layer calls Collection layer's exported functions directly) — no
     internal message bus, no event system.
- B. Same as A, but Collection layer emits progress callbacks/events that
     the CLI layer subscribes to (needed for the incremental-progress
     terminal output from `refined-mockups`).
- X. Other (please specify)

[Answer]: B

**Clarification (contradiction resolved before answering):** Option A as
originally worded ("no internal message bus, no event system") would leave
the Collection layer with no way to satisfy `refined-mockups`' already-
confirmed Must-Have incremental-progress AC (US1). B does not introduce a
message bus or distributed event system — it is still a plain in-process
function call; the only addition is an `onProgress` callback parameter on
the Collection layer's collect function (e.g.
`collectRuns(repo, { onProgress })`), which the CLI layer passes in to
drive the overwriting progress line.

## Q3. Storage layer interface shape (repository pattern per DDD)

`team-practices.md` names `saveWorkflowRun`/`queryRunsByRepo`-style methods
explicitly. Should the Storage layer be:

- A. A single `WorkflowRunRepository` interface/class with methods like
     `saveRuns(runs)`, `findExistingRunIds(repo)`, `queryRunsByRepo(repo)` —
     one aggregate root (WorkflowRun), one repository.
- B. Two separate repositories: one for run metadata, one for
     per-job/per-step timing detail, reflecting that a run has nested
     job/step data.
- X. Other (please specify)

[Answer]: A

## Q4. Incremental collection / dedup strategy (FR1.5, FR2.2)

How should "only fetch runs not already present" be implemented at the
component-interaction level?

- A. Collection layer asks Storage layer for the set of already-collected
     run IDs for the repo BEFORE calling the GitHub API, then only requests/
     stores runs not in that set (minimizes API calls, but requires an
     upfront ID-listing query).
- B. Collection layer always fetches all pages from GitHub, then Storage
     layer's save operation upserts (INSERT ... ON CONFLICT DO NOTHING) per
     run — simpler component interaction, but doesn't reduce GitHub API
     calls, which conflicts with wanting to fetch "only runs not already
     present" (FR1.5's own wording implies a fetch-time filter is expected,
     not just a storage-time dedup) — flagging as likely wrong.
- X. Other (please specify)

[Answer]: A

## Q5. Error handling / exit code contract ownership

`team-practices.md` and `requirements.md` (NFR3) both call for distinct exit
codes (usage / API / storage / report-generation). Where should this
mapping live?

- A. A single shared `ExitCode` enum + error-mapping utility in the CLI
     layer, which every component's errors flow through (each layer throws
     typed errors — e.g. `AuthError`, `StorageError` — and only the CLI
     layer maps types to exit codes).
- B. Each layer directly calls `process.exit(code)` itself when it hits an
     error — no shared mapping utility.
- X. Other (please specify)

[Answer]: X — use the `neverthrow` library: each layer returns a
`Result<T, E>` (typed error union, e.g. `AuthError | StorageError | ...`)
instead of throwing; the CLI layer is the sole place that unwraps the
`Result` (via `.match()`/`.isErr()`) and maps the `Err` variant to an
`ExitCode`. Same ownership/centralization intent as option A, but using
Result-type propagation instead of thrown exceptions.

## Q6. Retry/backoff component ownership (US2, NFR3)

Where should the retry-with-exponential-backoff logic for 429/transient
errors live?

- A. Inside the Collection layer only (wraps its own `@octokit` calls) —
     Storage and Reporting layers have no retry logic since they don't call
     external APIs.
- B. A separate shared `RetryPolicy` utility usable by any layer, even
     though only Collection layer currently needs it.
- X. Other (please specify)

[Answer]: A

## Q7. Architectural style confirmation

Given the layer-mirrored structure already affirmed and Architecture
Patterns' decision framework ("start with a modular monolith unless proven
otherwise"):

- A. Modular monolith: a single deployable CLI binary/package with the
     internal Collection/Storage/Reporting/CLI module boundaries enforced
     by TypeScript module structure and import discipline (no runtime
     process boundary between them).
- X. Other (please specify)

[Answer]: A

## Q8. AWS / cloud infrastructure scope for this stage

Confirming: since NFR5 and `team-practices.md`'s Deployment section fix
this as a local-only CLI tool with no server component and no
distribution/publish pipeline, should `aidlc-aws-platform-agent`'s
contribution to this stage be:

- A. None — explicitly note "no cloud infrastructure applies" in the
     design artifacts rather than inventing AWS service mappings for a
     tool that has no cloud component.
- X. Other (please specify — e.g. if there IS a future cloud-hosting plan
     this stage should account for)

[Answer]: A

## Consolidated Summary Confirmation

prompt: "Does this all look correct before I generate the artifact?"
header: Confirm
multiSelect: false
options:
  - label: Looks correct
    description: Generate the artifact from these answers
  - label: Request changes
    description: Revise one or more answers before generation

[Answer]: Looks correct
