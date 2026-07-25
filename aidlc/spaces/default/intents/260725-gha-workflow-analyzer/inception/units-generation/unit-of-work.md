# Unit of Work — GitHub Actions Workflow Run Analyzer CLI

> Source: `units-generation-questions.md` (6 questions, answered and confirmed
> via "これで正しい" / plan approved via "Approve Plan"). Consumes
> `inception/application-design/{components,component-methods,services,
> component-dependency,decisions}.md`, `inception/requirements-analysis/
> requirements.md`, `inception/user-stories/stories.md`.

## Decomposition rationale

Q1/Q3 resolved a contradiction: this workshop-scope, single-developer CLI
tool has no independent-deployment or independent-scaling driver (per
`decisions.md` ADR-001's modular-monolith decision), so Units Generation
does not split the four `application-design` components
(CliRunner, Collector, Reporter, WorkflowRunRepository) into separate
Units of Work. All four remain internal component boundaries inside
**one** Unit. Coarse granularity (Q2) is a deliberate fit for this scope —
introducing multiple Units here would create inter-Unit coordination
ceremony (contracts, independent build/test/deploy) with no corresponding
need, since nothing in `requirements.md`/`stories.md` asks for independent
component delivery.

## Unit: cli-analyzer

**Description:** The complete GitHub Actions Workflow Run Analyzer CLI —
a single npm-installable command-line tool that collects workflow run
data from the GitHub Actions API, persists it to a local DuckDB file, and
generates HTML/JSON reports from that data.

**Boundaries:** Owns the entire application. Internally organized along
the four component boundaries already fixed in `application-design`
(CliRunner, Collector, Reporter, WorkflowRunRepository) — those remain
real module boundaries enforced by TypeScript import discipline (per
`team-practices.md`'s layer-mirrored source structure), but they are not
separate Units of Work for Construction/Delivery Planning purposes.

**Responsibilities (what this Unit owns and delivers):**
- CLI argument parsing and command dispatch (`collect` / `report`) — FR4.1, FR4.2
- GitHub Actions API collection with pagination, retry/backoff, and
  incremental (already-collected-run) filtering — FR1.1–FR1.5, NFR3
- Local DuckDB persistence with transactional writes — FR2.1–FR2.3
- HTML report generation (`chart.js` dashboard) — FR3.1, FR3.3, FR3.4
- JSON report generation — FR3.2, FR3.3
- Credential handling via `GITHUB_TOKEN` environment variable, never
  logged — FR1.2, NFR2, US6

**Deployment model:** Standalone — a single npm-installed CLI binary
(Q5 = A). Not shared or embedded; no other Unit exists to share or embed
with at this scope.

**Relative complexity estimate:** L — covers all four components, GitHub
API integration with retry logic, DuckDB storage, and dual-format report
generation. Not XL: no distributed system, no multi-repo/multi-user
complexity (per `requirements.md`'s Out of Scope), and the modular-
monolith style keeps internal complexity linear rather than combinatorial.

**Unit kind:** `service` (Q6 = A) — a deployed executable (the CLI
binary itself). Carries the full Construction design-artifact matrix
(functional-design, nfr-requirements, nfr-design); `infrastructure-design`
is expected to report itself out-of-scope/skipped at Construction time
per `services.md`'s "no AWS or other cloud service" finding (Q8 = A in
`application-design`), since this is a local-only CLI with no cloud
infrastructure to design.

**Implementation notes and constraints:**
- Internal build order (non-binding on Delivery Planning's economic
  sequencing, per this stage's NOTE that 2.7 describes topology only):
  `WorkflowRunRepository` (storage) first, since both `Collector` and
  `Reporter` depend on it → then `Collector` and `Reporter` (independent
  of each other, so implementable in either order or concurrently within
  the Unit) → then `CliRunner` last, since it depends on both and is the
  integration point (Q3, resolved).
- All inter-component contracts are exactly the method signatures already
  fixed in `component-methods.md` (Q4 = A) — no new contract surface
  introduced here (`collectRuns`, `generateReports`, `findExistingRunIds`,
  `saveRuns`, `queryRunsByRepo`).
- Error propagation uses the `neverthrow` `Result<T, E>` pattern
  end-to-end (ADR-002; `aidlc/spaces/default/memory/project.md`'s Code
  Style entry) — every internal boundary returns a `Result`; only
  `CliRunner.run()` unwraps to a process `ExitCode`.
- `GITHUB_TOKEN` is read once by `Collector` and never passed through the
  CLI argument surface or persisted (US6).

## Review

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: READY**

Iteration 1 returned NOT-READY: `unit-of-work-dependency.md`'s "Build
order" section cited this stage's own NOTE that 2.7 "does NOT pick a
single recommended build order or identify a critical path," then
immediately violated it by asserting Delivery Planning's decision
"reduces to confirming this is the walking skeleton / first (and only)
Bolt's scope" — a Bolt-count claim, not a topology statement, that
contradicted `team.md`'s Walking Skeleton section (which expects a
ladder prompt deciding how the plural "remaining Bolts" run). Also,
`unit-of-work-story-map.md` silently blended two disagreeing upstream
signals about US3's dependency (its own `Dependencies: US1` field vs.
`stories.md`'s summary diagram drawing US3 as a sibling of US1 off US5)
without surfacing the discrepancy.

Fixed by rewriting the Build order section to state only that a single
Unit with zero edges has no inter-Unit ordering constraint, leaving Bolt
count and slicing entirely to Delivery Planning. `unit-of-work-story-map.md`
now explicitly names the `stories.md` US3-dependency inconsistency,
states this stage follows the diagram's reading (US3 depends on US5, not
US1) since US3's acceptance criteria only require previously-collected
data to already exist — a data-availability precondition, not a
build-order dependency — and justifies the choice.

Iteration 2 independently re-verified both fixes against the actual
artifact text and `stories.md`'s source lines (not just the fix
descriptions), re-scanned both edited files for any residual Bolt-count/
critical-path language (none found) and for regressions elsewhere (none
found), and confirmed the fenced YAML edge block, all FR/NFR/US
references, and the `kind: service` justification remain schema-valid and
accurate. No follow-up required before Delivery Planning.
