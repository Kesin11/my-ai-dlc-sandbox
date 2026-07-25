# Components — GitHub Actions Workflow Run Analyzer CLI

> Source: `application-design-questions.md` (8 questions, answered and
> confirmed via "Looks correct"). Consumes
> `inception/requirements-analysis/requirements.md`,
> `inception/user-stories/stories.md`,
> `inception/practices-discovery/team-practices.md`. Formalizes
> `team-practices.md`'s already-affirmed layer-mirrored source structure
> (Collection / Storage / Reporting / CLI) into concrete components.

Architectural style: **modular monolith** (Q7 = A) — a single deployable
CLI package with module boundaries enforced by TypeScript import discipline,
no runtime process boundary between components (per Architecture Patterns'
decision framework: "start with a modular monolith unless proven
otherwise" — this project has one developer-facing binary and no
independent-scaling or independent-deployment need).

No cloud/AWS infrastructure applies to this component set (Q8 = A) — this
is a local-only CLI tool per NFR5 and `team-practices.md`'s Deployment
section; `aidlc-aws-platform-agent` has no service-mapping contribution to
make here.

## Component: CliRunner

**Purpose:** Single CLI entry point (Q1 = A — no further split into
per-command components). Parses arguments via `commander`, dispatches to
the Collector or Reporter, and is the sole place that unwraps a `Result`
and maps its `Err` variant to a process exit code (Q5).

**Responsibilities:**
- Argument parsing and validation (repo owner/repo, required per FR4.1) —
  fails with the usage-error exit code before any Collector/Reporter call
  if arguments are missing/malformed (US5 AC4).
- Dispatches exactly one operation per invocation: `collect` or `report`
  (FR4.2, US5 AC2) — no combined/interactive mode.
- Subscribes to the Collector's `onProgress` callback and renders the
  single overwriting terminal progress line (per `refined-mockups`'
  `CollectResultLine` component, Q2 = B).
- Unwraps the `Result<T, E>` returned by the Collector/Reporter and maps
  the `Err` variant to one of the exit codes named in `team-practices.md`'s
  error-mapping convention (usage / API / storage / report-generation)
  (Q5, NFR3).
- Never logs or echoes the `GITHUB_TOKEN` value in any error path (US6
  AC2).

**Interface (public API surface):** see `component-methods.md`.

**Boundary:** Owns nothing persistent. Does not talk to GitHub or DuckDB
directly — always through Collector/Reporter.

## Component: Collector

**Purpose:** Collection layer (isolates all `@octokit` usage per
`team-practices.md`'s Code Style — "nothing outside this layer imports the
API client directly"). Fetches GitHub Actions workflow run data and hands
it to Storage for persistence.

**Responsibilities:**
- Authenticates to the GitHub API using the token from `GITHUB_TOKEN`
  (FR1.2, US6 AC1) — never accepts a token via CLI argument or config file.
- Asks Storage for the set of already-collected run IDs for the target
  repo BEFORE paginating GitHub (Q4 = A), then only requests/persists runs
  not already present (FR1.5, US1 AC2) — including the correct behavior
  when that set is empty (first-ever collection, US1 AC4).
- Paginates through all available GitHub API pages rather than stopping at
  the first page (US1 AC5, NFR1's scale target).
- Invokes an `onProgress` callback after each page is processed, reporting
  a running count and page number (Q2 = B; satisfies US1's incremental-
  progress AC without introducing an event bus).
- Retries up to 3 times with exponential backoff on 429/transient network
  errors; fails immediately (no retry) on 401/403/404 (Q6 = A; US2 AC1/AC2,
  NFR3). Retry/backoff logic is scoped to this component only — Storage and
  Reporter have no retry logic since they make no external API calls.
- Collects, per run: overall duration, per-job duration, per-step
  duration, conclusion, re-run count, trigger type (FR1.4).
- Returns a `Result<CollectSummary, CollectError>` (Q5) rather than
  throwing; `CollectError` is a typed union covering auth failure,
  exhausted retries, and non-transient API errors.

**Boundary:** The only component that imports `@octokit`. Talks to Storage
via the `WorkflowRunRepository` interface, never writes to DuckDB directly.

## Component: Reporter

**Purpose:** Reporting layer (depends only on Storage's query interface,
never on Collector — per `team-practices.md`: "reports can be regenerated
from already-collected data without re-hitting the GitHub API"). Generates
the HTML and JSON reports.

**Responsibilities:**
- Reads already-collected data from Storage only — makes no GitHub API
  call during report generation (FR2.3, FR3.3).
- If the store has zero rows for the target repo, returns an
  `EmptyStoreError` (via `Result`) rather than generating a report (FR3.5,
  US3 AC3) — `CliRunner` renders this as the "run collect first" message.
- Generates the HTML report using `chart.js`: dashboard-grid layout (2x2
  metric grid + runs table), matching `refined-mockups`' `ReportDashboard`
  and `RunsTable` components exactly (Q1 in `refined-mockups-questions.md`
  = D).
- Generates the JSON report as a pretty-printed file with `runs` /
  `summary` / `generatedAt` top-level fields (US4 AC3, Q7 of
  `refined-mockups-questions.md` = A).
- Generates both formats independently — a write failure in one format
  does not silently skip the other (FR3.3/NFR3, US4 AC2). Returned as a
  `ReportOutcome` carrying one independent `Result` per format (see
  `component-methods.md`), since a single top-level `Result<T,E>` cannot
  express a partial HTML-succeeded/JSON-failed outcome.
- Handles the zero-success/all-cancelled boundary case without dividing by
  zero (US3's zero-data-boundary AC).
- Normalizes any non-deterministic content (row ordering; `generatedAt` is
  the only intentionally-variable field) so repeated runs against the same
  data are otherwise byte-identical (US3 AC4, per `team-practices.md`'s
  snapshot-test strategy).

**Boundary:** Never imports `@octokit`. Talks to Storage via the same
`WorkflowRunRepository` interface Collector uses.

## Component: WorkflowRunRepository (Storage layer)

**Purpose:** Storage layer — isolates all SQL and DuckDB connection
handling behind a repository-style interface (per `team-practices.md`:
"exposes a repository-style interface ... rather than leaking raw SQL or
connection objects").

**Responsibilities:**
- Persists collected workflow runs (including nested per-job/per-step
  timing data) to a local DuckDB file (FR2.1).
- Provides a stable identity per run (GitHub's run ID) to support
  incremental collection (FR2.2).
- Exposes `findExistingRunIds` (used by Collector for Q4's pre-fetch dedup
  check) and `queryRunsByRepo` (used by Reporter).
- Wraps multi-row writes in a transaction (per `team-practices.md`'s
  DuckDB error-handling guidance) and surfaces disk-full/permission/
  schema-mismatch errors distinctly from ordinary constraint violations,
  as a `Result<T, StorageError>` (Q5) rather than throwing.

**Boundary:** The only component that imports the DuckDB Node binding or
writes SQL. A single `WorkflowRunRepository` (Q3 = A) — not split into
separate run/job-step repositories, since every query in this system is
run-level (FR3.1's aggregates) and a run's nested job/step data has no
independent query path that would justify a second repository.

## Review

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: READY**

Iteration 1 returned NOT-READY: `component-methods.md`'s
`Reporter.generateReports()` referenced a non-existent "Reviewer note" and
its flat `ReportError` union couldn't express a partial HTML-succeeded/
JSON-failed outcome, since a single `Result<T,E>` is binary success/
failure — this would have left US4 AC2's "the other format's generation is
not silently skipped" requirement unimplementable as specified. Also, all
six ADRs in `decisions.md` were missing the adr-template's mandated `Date`
and `References` sections.

Fixed by replacing the flat return type with `Result<ReportOutcome,
EmptyStoreError | UsageError>`, where `ReportOutcome` carries one
independent `Result` per output format — the outer `Result` only covers
the two abort-before-any-write cases. `CliRunner.handleReport` now
inspects both formats' results independently. Added `Date` and
`References` sections to all six ADRs.

Iteration 2 re-verified the fix is referenced consistently across
`component-methods.md` and this file with no stale `ReportError`/
`ReportSummary` references remaining, confirmed `component-dependency.md`
needed no change (it was already format-agnostic about the report flow),
and confirmed all six ADRs now carry well-formed `Date`/`References`
sections. No invented scope was found beyond `requirements.md`/
`stories.md`, the dependency graph is acyclic and consistent with the
prose, and the `onProgress` progress-reporting fix (ADR-005) was verified
consistent against `refined-mockups`' `CollectResultLine` component. No
follow-up required before Units Generation.
