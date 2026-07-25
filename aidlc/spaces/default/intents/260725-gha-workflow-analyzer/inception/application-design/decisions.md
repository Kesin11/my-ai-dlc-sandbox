# Architecture Decision Records — GitHub Actions Workflow Run Analyzer CLI

> Source: `application-design-questions.md`, `components.md`. Consumes
> `inception/requirements-analysis/requirements.md`,
> `inception/practices-discovery/team-practices.md`. Format per
> `.claude/knowledge/aidlc-architect-agent/adr-template.md`.

## ADR-001: Modular monolith architecture, no internal service boundary

### Status
Accepted

### Date
2026-07-25

### Context
`team-practices.md` fixes a layer-mirrored source structure (Collection /
Storage / Reporting / CLI) but does not fix whether those layers run as
one process or several. This is a single-developer-facing CLI tool with no
independent-scaling or independent-deployment requirement (NFR1: small
scale; C2: manual invocation only; NFR5: local-only, no server).

### Decision
Single deployable package; all four components run in one process,
communicating via direct in-process function calls.

### Consequences
**Positive:** Simplest possible deployment (a single npm-installed CLI
binary); trivial debugging (one stack, no distributed tracing needed);
refactoring across layer boundaries stays cheap.
**Negative:** No component can scale or deploy independently — but this is
irrelevant at this project's scale (NFR1).
**Neutral:** Layer boundaries are enforced only by TypeScript import
discipline, not a runtime boundary — team discipline (or a later lint rule)
is required to keep them from eroding.

### Alternatives Considered
- **Microservices:** Rejected — no team-autonomy or independent-scaling
  driver exists; would add distributed-system complexity (network
  failures, deployment pipelines per service) with zero benefit for a
  single local CLI tool.
- **Serverless:** Rejected — this tool has no event-driven trigger and
  must run as a local, on-demand CLI invocation (C2), not a hosted
  function.

**Reversibility:** Easy to reverse later (Architecture Patterns' migration
path: "Modular Monolith → Microservices: extract one module at a time") if
a future intent adds a hosted/multi-user mode — currently explicitly Out
of Scope.

### References
- `.claude/knowledge/aidlc-architect-agent/architecture-patterns.md` (Decision Framework, Migration Paths)
- `aidlc/spaces/default/memory/team.md` (Way of Working — trunk-based, single-package CLI, no multi-service topology)

---

## ADR-002: Result-type error propagation via `neverthrow`

### Status
Accepted

### Date
2026-07-25

### Context
`team-practices.md` and NFR3 require a small, predictable set of exit
codes (usage / API / storage / report-generation) at the CLI boundary, and
require that no unhandled exception reach the user as a raw stack trace.

### Decision
Every component method returns `Result<T, E>` (via the `neverthrow`
library) instead of throwing. `CliRunner` is the sole place that unwraps a
`Result` and maps its `Err` variant to an `ExitCode`.

### Consequences
**Positive:** Errors are part of each method's type signature — a caller
cannot forget to handle a `CollectError` the way they could forget a
`try/catch`. Centralizes the exit-code mapping in exactly one place
(`CliRunner`), satisfying NFR3's "distinct exit code per failure category"
requirement structurally rather than by convention alone.
**Negative:** Every component author must learn/use the `Result` API
consistently; a component that throws instead of returning `Err` would
silently break the centralization this ADR relies on.
**Neutral:** Adds one small runtime dependency (`neverthrow`) beyond the
stack `team-practices.md` already fixed.

### Alternatives Considered
- **Thrown typed exceptions, caught only at CliRunner:** Description: each
  layer throws `AuthError`/`StorageError`/etc.; `CliRunner` wraps its
  dispatch in one `try/catch`. Pros: no new dependency, idiomatic
  JS/TS. Cons: nothing in the type system forces every call site to
  consider the error path; a forgotten `try/catch` at a new call site
  would let a raw exception escape to the terminal, which the phase's
  Error Handling guardrail ("silent failures are not acceptable") and
  NFR3 both warn against.
- **Each layer calls `process.exit(code)` directly:** Description: no
  shared mapping utility; every component knows its own exit code. Pros:
  no indirection. Cons: exit-code assignment is scattered across every
  component instead of living in one auditable place; a future new error
  case in, say, `Reporter` would require that component to know CLI-wide
  exit-code conventions it otherwise has no reason to know.

**Reversibility:** Moderate — swapping to a different Result-type library
or to exceptions later would require touching every component's method
signatures, but the boundary (only `CliRunner` maps to `ExitCode`) is
preserved either way.

### References
- `inception/practices-discovery/team-practices.md` (Error Handling at integration boundaries)
- `inception/requirements-analysis/requirements.md` (NFR3)

---

## ADR-003: Single `WorkflowRunRepository`, not split by aggregate depth

### Status
Accepted

### Date
2026-07-25

### Context
A workflow run has nested job/step timing data (FR1.4). `team-practices.md`
names `saveWorkflowRun`/`queryRunsByRepo`-style methods without specifying
whether job/step data gets its own repository.

### Decision
One `WorkflowRunRepository`, treating `WorkflowRun` (with nested
`JobTiming`/`StepTiming`) as a single aggregate root (DDD terms, per
`ddd-patterns.md`) with one repository.

### Consequences
**Positive:** Every query in this system is run-level (FR3.1's aggregates
are all computed per-run or across runs, never queried at the job/step
level independently) — one repository matches the actual access pattern
exactly.
**Negative:** If a future requirement needs independent job/step queries
(e.g. "slowest step across all runs"), this repository's interface would
need a new method rather than there being a pre-existing one.
**Neutral:** None.

### Alternatives Considered
- **Separate run-metadata and job/step-detail repositories:** Description:
  two repository classes. Pros: mirrors the nested data shape more
  literally. Cons: no query in `requirements.md`/`stories.md` ever needs
  job/step data independently of its parent run — this would be a split
  with no corresponding access pattern, i.e. speculative structure (per
  the architect persona's "design for change, not for reuse" principle —
  and per "premature abstraction is as harmful as premature
  optimization").

**Reversibility:** Easy — DDD aggregates can be split later if a genuine
job/step-level query emerges (Design Heuristics: "start with larger
aggregates and split when you encounter contention or performance
issues").

### References
- `.claude/knowledge/aidlc-architect-agent/ddd-patterns.md` (Aggregates, Design Heuristics)
- `inception/requirements-analysis/requirements.md` (FR3.1)

---

## ADR-004: Incremental collection via pre-fetch ID check

### Status
Accepted

### Date
2026-07-25

### Context
FR1.5 requires fetching "only runs not already present," which is stronger
than a storage-time dedup — it implies avoiding redundant GitHub API calls,
not just redundant DuckDB writes (relevant given NFR1's scale target and
GitHub's own rate limits, US2).

### Decision
`Collector` calls `WorkflowRunRepository.findExistingRunIds(repo)` before
paginating the GitHub API, and skips already-present run IDs at fetch time.

### Consequences
**Positive:** Directly satisfies FR1.5's literal wording; reduces GitHub
API call volume on repeat invocations, which also reduces exposure to
rate-limiting (US2).
**Negative:** Requires an upfront query before any fetching begins — a
small latency cost on every `collect` invocation, even one that turns out
to add zero new runs.
**Neutral:** None.

### Alternatives Considered
- **Fetch-all + storage-time upsert:** Description: always fetch every
  page from GitHub, then `INSERT ... ON CONFLICT DO NOTHING` at save time.
  Pros: simpler `Collector`↔`Storage` interaction (no upfront query).
  Cons: does not reduce GitHub API calls at all, which conflicts with
  FR1.5's own wording ("fetch only workflow runs not already present") and
  with NFR1's scale target — for a repo with thousands of historical runs,
  refetching everything on every invocation is exactly the redundant-call
  pattern FR1.5 exists to prevent.

**Reversibility:** Easy — swapping to upsert-based dedup later only
touches `Collector` and `WorkflowRunRepository.saveRuns`'s internals, not
any public interface.

### References
- `inception/requirements-analysis/requirements.md` (FR1.5, FR2.2)
- `inception/user-stories/stories.md` (US1 AC2, US1 AC4, US2)

---

## ADR-005: Progress reporting via an `onProgress` callback parameter

### Status
Accepted

### Date
2026-07-25

### Context
`refined-mockups` already confirmed (as a Must-Have US1 AC) that `collect`
must show incremental progress during multi-page collection. This stage's
question flow initially proposed "no internal message bus, no event
system" as one option, which would have made that AC unimplementable — the
contradiction was surfaced and resolved during this stage's Q2 (see
`application-design-questions.md`).

### Decision
`Collector.collectRuns()` accepts an `onProgress` callback parameter,
invoked after each page is processed; `CliRunner` passes in the function
that renders the overwriting terminal progress line.

### Consequences
**Positive:** Satisfies the confirmed US1 incremental-progress AC without
introducing any message bus, event emitter, or pub/sub system — still a
plain, synchronous, in-process function call (consistent with ADR-001's
no-internal-service-boundary decision).
**Negative:** `Collector`'s method signature is slightly more complex than
a bare `(repo) => Result<...>` call.
**Neutral:** None.

### Alternatives Considered
- **No progress-reporting mechanism at all:** Description: `Collector`
  returns only a final `Result`. Pros: simplest possible signature. Cons:
  directly contradicts `refined-mockups`' already-confirmed Must-Have AC;
  rejected as soon as the contradiction was identified.

**Reversibility:** Easy — this is a single optional parameter; removing or
changing its shape does not ripple beyond `Collector` and `CliRunner`.

### References
- `inception/refined-mockups/mockups.md` (Screen/Surface 1 — collect happy path)
- `inception/refined-mockups/interaction-spec.md` (CollectResultLine component)
- `inception/user-stories/stories.md` (US1)

---

## ADR-006: Retry/backoff logic scoped to the Collector only

### Status
Accepted

### Date
2026-07-25

### Context
US2 and NFR3 require retry-with-exponential-backoff on GitHub API
429/transient failures. `Reporter` and `WorkflowRunRepository` never call
an external network API (FR2.3, FR3.3), so they have no failure mode this
logic would apply to.

### Decision
Retry/backoff logic lives entirely inside `Collector`, wrapping its
`@octokit` calls. No shared, general-purpose `RetryPolicy` utility is
introduced.

### Consequences
**Positive:** No speculative shared abstraction for a capability exactly
one component needs today (architect persona's "design for change, not for
reuse" principle).
**Negative:** If a future component gains its own external-call failure
mode (e.g. a future notification integration), retry logic would need to
be extracted into a shared utility at that time rather than reused as-is.
**Neutral:** None.

### Alternatives Considered
- **Separate shared `RetryPolicy` utility:** Description: extract retry/
  backoff into its own module usable by any component. Pros: ready for
  future reuse. Cons: premature abstraction — no second consumer exists
  today, and the shape a second consumer would need is unknown; this is
  the "premature abstraction is as harmful as premature optimization"
  anti-pattern the architect persona explicitly warns against.

**Reversibility:** Easy — extracting `Collector`'s retry logic into a
shared utility later, if a second consumer emerges, is a pure refactor
with no interface change visible outside `Collector`.

### References
- `inception/user-stories/stories.md` (US2)
- `inception/requirements-analysis/requirements.md` (NFR3)
