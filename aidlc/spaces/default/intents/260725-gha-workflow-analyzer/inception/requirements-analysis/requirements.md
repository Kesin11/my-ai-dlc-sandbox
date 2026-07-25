# Requirements — GitHub Actions Workflow Run Analyzer CLI

> Source: `intent-birth` project description +
> `practices-discovery/team-practices.md` +
> `requirements-analysis-questions.md` (8 questions, all answered and
> confirmed via "Looks correct"). Scope: workshop (Standard depth, Minimal
> test strategy).

## Intent Analysis

The user wants a command-line tool that helps a development team understand
their own CI/CD health on GitHub Actions: how long workflows take, how often
they fail or need re-runs, and how usage breaks down by trigger type. The
underlying goal is diagnostic — surfacing bottlenecks and failure trends the
team can act on — not building a hosted dashboard product. The tool stores
collected data in DuckDB so repeated manual runs accumulate history locally,
and produces both a human-readable HTML report and a machine-readable JSON
report from that accumulated data.

## Functional Requirements

### FR1 — Data Collection
- FR1.1: The CLI MUST collect GitHub Actions workflow run data for a single,
  user-specified repository (owner/repo) per invocation.
- FR1.2: The CLI MUST authenticate to the GitHub API using a Personal Access
  Token supplied via an environment variable (e.g. `GITHUB_TOKEN`), per the
  Mandated credential-handling rule in `discovered-rules.md` — never
  hardcoded.
- FR1.3: The CLI MUST be invoked manually by the user (on-demand); no
  scheduled/cron execution is required for this scope.
- FR1.4: For each workflow run, the CLI MUST collect: overall run duration,
  per-job duration, per-step duration, run conclusion (success/failure/
  cancelled), re-run count, and trigger event type (push, pull_request,
  schedule, etc.).
- FR1.5: On each invocation, the CLI MUST fetch only workflow runs not
  already present in the local DuckDB store (incremental collection) —
  already-collected runs are skipped, not re-fetched or overwritten.

### FR2 — Data Storage
- FR2.1: Collected data MUST be persisted to a local DuckDB database file.
- FR2.2: The storage schema MUST support incremental append (FR1.5) with a
  stable identity per workflow run (e.g. GitHub's run ID) to detect
  already-collected runs.
- FR2.3: Report generation (FR3.1, FR3.2) MUST succeed by reading only from
  the DuckDB store — no GitHub API call may occur during report generation
  (this is the observable, testable form of the storage/reporting layer
  separation; the internal repository-interface shape is an Application
  Design concern, not a requirement).

### FR3 — Report Generation
- FR3.1: The CLI MUST generate an HTML report summarizing: run duration
  trends, success/failure rate, re-run frequency, and a breakdown by trigger
  type.
- FR3.2: The CLI MUST generate a JSON report containing the same underlying
  data in a machine-readable form, suitable for further processing outside
  the tool.
- FR3.3: Both report formats MUST be generated from already-collected DuckDB
  data — report generation must not require a fresh GitHub API call.
- FR3.4: Report generation MUST be usable by the development team without
  requiring a running server — output is static local files.
- FR3.5: If `report` is run before any data has been collected for the
  target repository (empty DuckDB store), the CLI MUST exit with a clear,
  non-crashing message instructing the user to run `collect` first, rather
  than producing an empty or malformed report.

### FR4 — CLI Interface
- FR4.1: The CLI MUST accept the target repository (owner/repo) as an
  argument or option.
- FR4.2: The CLI MUST provide distinct commands or flags for "collect" and
  "report" operations (exact command shape is an Application Design
  decision, not fixed here).

## Non-Functional Requirements

- NFR1 (Scale): The tool targets a small-scale usage profile — hundreds to a
  few thousand workflow runs for a single repository, individual or
  small-team use. No specific latency or throughput target is required at
  this depth; if performance issues emerge they are addressed in a later
  stage (NFR Requirements), not here.
- NFR2 (Security): GitHub credentials MUST be sourced from environment
  variables only (Mandated, per `discovered-rules.md`). Dependency
  vulnerability scanning MUST be enabled (Mandated). No hardcoded secrets
  anywhere in source, config, or test fixtures.
- NFR3 (Reliability): Per `team-practices.md`'s error-handling guidance —
  GitHub API rate-limiting (HTTP 429) and transient network failures MUST
  be retried up to 3 times with exponential backoff before failing; auth
  failures (401/403) and not-found (404) MUST fail fast (no retry) with a
  clear message; DuckDB write failures MUST NOT silently corrupt state
  (surface an actionable error); a failure generating one report format
  MUST NOT silently discard the other (both are attempted independently).
  The exact retry/backoff constants above are a starting bound for this
  requirement's testability — later NFR Requirements/NFR Design stages may
  refine them, per C5.
- NFR4 (Testability): Consistent with the affirmed Minimal test strategy —
  GitHub API interactions are tested via HTTP-level mocking (no live API
  calls in CI); DuckDB storage is tested against a real embedded database;
  report generation is tested via snapshot tests that normalize
  non-deterministic content (timestamps, ordering).
- NFR5 (Portability): The tool runs as a local CLI with no server component
  and no distribution/publish pipeline at this stage (per
  practices-discovery's Deployment decision, its interview Q5 — not this
  stage's own Q5, which covers GitHub auth) — install via clone + build +
  run locally, documented in README.

## Constraints

- C1: Single repository only — no organization-wide or multi-repository
  collection in this scope (Q1).
- C2: Manual invocation only — no scheduled/cron collection in this scope
  (Q3).
- C3: Language/stack is fixed by `practices-discovery`: TypeScript/Node.js
  with `@octokit`, a DuckDB Node binding, `commander`, and `chart.js`.
- C4: No distribution/publish pipeline — local/internal use only for now
  (Q5 of practices-discovery interview / Deployment section of
  `team-practices.md`).
- C5: Workshop scope caps this stage's depth at Standard with a Minimal test
  strategy — comprehensive edge-case and NFR analysis is deferred to later
  Inception/Construction stages (NFR Requirements, NFR Design).

## Assumptions

- A1: The user running the CLI has (or can obtain) a GitHub PAT with
  sufficient scope to read Actions workflow run data for the target
  repository. *(Rationale: no alternate auth path is in scope per Q5.)*
- A2: "Incremental" (FR1.5) is sufficient for the team's needs — there is no
  requirement to detect or backfill changes to a workflow run's data after
  it was first collected (e.g. a re-run that changes an already-stored
  run's conclusion). *(Flagged as an Open Question below — worth
  confirming before Functional Design.)*
- A3: A single DuckDB file per repository (or per tool invocation directory)
  is an acceptable storage model; no requirement for a shared/remote
  database was raised.

## Out of Scope

- Web server or hosted dashboard — only static local HTML/JSON output files
  (Q8).
- Support for CI systems other than GitHub Actions (CircleCI, Jenkins, etc.)
  (Q8).
- Multi-user authentication or authorization/permission management (Q8).
- Multi-repository or organization-wide collection (deferred; Q1 selected
  single-repo only for this scope).
- Scheduled/automatic collection (deferred; Q3 selected manual-only).
- Package publication / distribution (deferred per practices-discovery
  Deployment decision).

## Open Questions

- OQ1: If a workflow run's data changes after initial collection (e.g. a
  manual re-run of an existing run updates its conclusion or duration),
  should the incremental collector (FR1.5) detect and update the stored
  record, or is "collect once, never revisit" acceptable? Assumption A2
  currently takes the latter position; confirm before Application Design
  if this matters for the target team's workflow.
- OQ2: Is a single DuckDB file sufficient, or should the tool support
  pointing at a specific DB file path (e.g. for keeping multiple
  repositories' data separate on disk)? Likely resolved naturally in
  Application Design / Functional Design given FR4.1.

## Revision Notes (addressing first review cycle)

Per `aidlc-product-lead-agent`'s NOT-READY verdict (iteration 1), the
following fixes were applied:

1. FR2.3 rewritten from an internal-architecture constraint into an
   observable, testable requirement (no GitHub API call during report
   generation).
2. NFR3 given a concrete, testable bound (retry up to 3 times with
   exponential backoff; explicit no-retry for auth/not-found).
3. NFR5's citation corrected to unambiguously point to
   practices-discovery's Q5 (Deployment), not this stage's own Q5
   (GitHub auth).
4. FR3.5 added to cover the empty-database first-run report scenario.

## Review

**Reviewer:** aidlc-product-lead-agent

**Verdict: READY**

All four iteration-1 fixes were checked against the actual requirement
text (not just the revision notes) and against source documents
(`practices-discovery-questions.md`, `requirements-analysis-questions.md`).

1. **FR2.3 (was: untestable architecture statement) — RESOLVED.** The
   rewritten text ("Report generation … MUST succeed by reading only
   from the DuckDB store — no GitHub API call may occur during report
   generation") is observable: QA can run `report` with network access
   blocked/mocked-to-fail and assert it still succeeds. The
   implementation-detail caveat ("internal repository-interface shape
   is an Application Design concern") is correctly pushed out of the
   requirement itself.
2. **NFR3 (was: vague reliability language) — RESOLVED, with a caveat.**
   Retry count (3), the fail-fast set (401/403/404, no retry), and the
   two "must not silently fail" clauses (DuckDB write, per-format
   report generation) are all concrete and independently testable.
   However, "exponential backoff" itself still has no numeric bound
   (no base delay, multiplier, or cap) — only the retry *count* is
   concrete. The requirement text acknowledges this directly ("the
   exact retry/backoff constants above are a starting bound … later
   NFR Requirements/NFR Design stages may refine them, per C5"), so
   this is a deliberately scoped deferral, not a gap — acceptable for
   a workshop-scope Standard-depth stage. Not a blocker, but flag for
   the NFR Requirements stage: it must pick actual delay values before
   Construction, or QA cannot write a real timing assertion.
3. **NFR5 citation — RESOLVED and verified correct.** Cross-checked
   against `practices-discovery-questions.md`: Q5 there is Deployment
   ("配布方法"), answered C ("ローカル/社内利用のみ"). Cross-checked
   against this stage's own `requirements-analysis-questions.md`: its
   Q5 is GitHub auth ("認証・GitHub APIアクセス"). The disambiguating
   citation ("practices-discovery's … Q5 (Deployment), not this
   stage's own Q5, which covers GitHub auth") is accurate on both
   ends.
4. **FR3.5 (empty-DB first-run scenario) — RESOLVED.** Testable:
   run `report` with no prior `collect`, assert a clean non-zero-ish
   exit with a specific instructional message and no malformed/empty
   report file written. Consistent with FR3.3/FR3.4 and doesn't
   contradict any other FR.

**New-issue scan (post-edit):** No renumbering collisions — FR1.1–1.5,
FR2.1–2.3, FR3.1–3.5, FR4.1–4.2 are all unique and sequential. No new
contradictions between the edited requirements and the unedited
Constraints/Assumptions/Out-of-Scope/Open-Questions sections. One minor,
non-blocking observation: FR2.3 and FR3.3 now both assert "no GitHub
API call during report generation" from slightly different angles
(storage-layer framing vs. report-format framing) — harmless
redundancy, not a contradiction, no action required before Application
Design.

No blocking findings remain. Engineering can proceed to Application
Design without follow-up questions on these four points.
