# Logical Components — Unit: cli-analyzer

> Source: `nfr-design-questions.md` Q3 (= A). Consumes
> `nfr-requirements/{scalability,reliability}-requirements.md`,
> `functional-design/business-logic-model.md`. Bridges this stage to
> Infrastructure Design.

## Failure domain: single (Q3 = A)

The entire `cli-analyzer` CLI process is one failure domain — one blast
radius. If any component (`CliRunner`, `Collector`, `Reporter`,
`WorkflowRunRepository`) throws an unhandled exception, the whole process
exits; there is no independently-failing sub-process, container, or
service to isolate, matching `services.md`'s "no AWS or other cloud
service" finding and the modular-monolith architectural style
(`application-design/components.md`).

Per-component failure domains within the process were considered and
declined (Q3 option B): `CliRunner` dispatches to exactly one of
`Collector`/`Reporter` per invocation (FR4.2) — they are never active
concurrently within a single process run, so there is no scenario where
isolating one component's failure from the other's in-flight work would
matter.

## Component inventory (restated from application-design, unchanged)

| Component | Role | Failure mode | Blast radius |
|---|---|---|---|
| `CliRunner` | Entry point, dispatch, exit-code mapping | Argument parse failure | Whole process (exits before dispatch, BR15) |
| `Collector` | GitHub API collection | Auth/retry-exhausted/storage error | Whole process (propagates `CollectError` up to `CliRunner`) |
| `Reporter` | Report generation | Empty-store/write error | Whole process (propagates `Result` up to `CliRunner`) |
| `WorkflowRunRepository` | DuckDB storage | Storage error (disk full, lock, schema mismatch) | Whole process (propagates `StorageError` up) |

## Shared resource identification

- **DuckDB file:** the one shared, persistent resource. Both `Collector`
  (write path) and `Reporter` (read path) depend on it via
  `WorkflowRunRepository`, but never concurrently within one process
  invocation (only one of `collect`/`report` runs per invocation, FR4.2).
- **`GITHUB_TOKEN` environment variable:** read only by `Collector`; not
  a shared *resource* in the infrastructure sense, but the one shared
  secret across the process's lifetime (`security-design.md`).
- No other shared resource (no cache, no message queue, no shared
  network service) exists at this scope.

## Bridge to Infrastructure Design

Since there is no cloud/AWS infrastructure for this local CLI tool
(`application-design/components.md`'s Q8 = A finding, `services.md`'s
"Cloud/infrastructure services: None" section), Infrastructure Design is
expected to report itself out-of-scope/skipped for this Unit — consistent
with `unit-of-work.md`'s own note that "`infrastructure-design` is
expected to report itself out-of-scope/skipped at Construction time."
This logical-components view exists primarily for traceability
completeness (this stage's fixed `produces` list) rather than because
Infrastructure Design will act on it.
