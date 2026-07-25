# Units Generation — Questions

> Consumes `inception/application-design/{components,component-methods,services,component-dependency,decisions}.md`,
> `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`.
> Scope: workshop (Standard depth). Target range: ~5-8 questions.

## Q1. Unit boundary strategy

`application-design` already fixed four components in a modular monolith
(CliRunner, Collector, Reporter, WorkflowRunRepository) with an acyclic
dependency graph. Should Units Generation map units 1:1 to these
components, or group some together?

- A. One unit per component (4 units: cli, collector, reporter, storage) — mirrors the already-approved boundaries exactly, maximizes independent buildability
- B. Group Collector + WorkflowRunRepository into one "data" unit, keep CliRunner and Reporter separate (3 units)
- C. Group everything into a single "core" unit (1 unit) — simplest for a workshop-scope solo build
- X. Other (please specify)

[Answer]: C

## Q2. Unit granularity preference

- A. Coarse-grained — fewer, larger units; less cross-unit coordination overhead (fits a workshop-scope solo/small build)
- B. Fine-grained — more, smaller units; each independently testable/shippable in isolation
- X. Other (please specify)

[Answer]: A

## Q3. Dependency ordering preference

`component-dependency.md` shows a strict tree: CliRunner → {Collector, Reporter} → WorkflowRunRepository → DuckDB.

- A. Strict topological order only — build storage first, then collector/reporter, then CLI wiring last
- B. Allow parallelism between independent units — e.g. Collector and Reporter can be built in parallel once WorkflowRunRepository exists
- X. Other (please specify)

[Answer]: N/A — resolved via contradiction check: Q1=C (single core unit) stands. There is only one unit, so unit-level parallelism does not apply. The topological order from `component-dependency.md` (storage → collector/reporter → cli) applies as internal implementation-order guidance within the one unit, not as an inter-unit constraint.

## Q4. Integration points / contracts between units

- A. Contracts are exactly the method signatures already fixed in `component-methods.md` (`collectRuns`, `generateReports`, `findExistingRunIds`, `saveRuns`, `queryRunsByRepo`) — no new contract surface to define here
- B. Define additional contract details (e.g. versioned schemas) beyond what `component-methods.md` already specifies
- X. Other (please specify)

[Answer]: A

## Q5. Deployment model per unit

- A. All units ship in a single npm package deploy (matches `decisions.md` ADR-001's single-deployable modular monolith) — no unit is independently deployed
- B. Some units (e.g. Storage) are packaged as a separately versioned internal library
- X. Other (please specify)

[Answer]: A

## Q6. Unit kind tagging

Each unit gets a `kind` (`service | spec | ui | packaging | library`) that
drives which Construction design artifacts it needs.

- A. All four units are `kind: service` (or the CLI-wrapping unit as the sole executable, others as internal modules within it) — since this is one deployable, no unit needs the full NFR/infra design matrix beyond what a single CLI package needs
- B. Tag WorkflowRunRepository as `kind: library` (reusable internal module, no standalone runtime) and the rest as `service`
- X. Other (please specify)

[Answer]: A — single unit tagged `kind: service` (a deployable CLI package), per the resolved Q1/Q3 decision that this is one unit, not four.

## Consolidated Summary Confirmation

prompt: "Does this all look correct before I generate the artifact?"
options: Looks correct / Request changes

[Answer]: Looks correct
