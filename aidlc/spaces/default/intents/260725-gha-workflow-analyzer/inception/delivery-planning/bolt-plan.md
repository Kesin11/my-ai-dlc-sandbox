# Bolt Plan — GitHub Actions Workflow Run Analyzer CLI

> Source: `delivery-planning-questions.md` (6 questions, answered and
> confirmed). Consumes `inception/requirements-analysis/requirements.md`,
> `inception/user-stories/stories.md`, `inception/application-design/
> components.md`, `inception/units-generation/unit-of-work.md`,
> `inception/units-generation/unit-of-work-dependency.md`,
> `inception/practices-discovery/team-practices.md`.

This project has a single Unit of Work (`cli-analyzer`, zero inter-Unit
dependency edges — see `unit-of-work-dependency.md`). Delivery Planning's
job here is purely economic Bolt-slicing *within* that one Unit — how many
Bolts, in what order, each a thin vertical slice that extends the same
codebase. Per `team.md`'s Walking Skeleton section (`skeleton: on`), the
first Bolt is a gated walking skeleton; per Q1/Q2/Q3, the remaining work
is sliced into two further sequential Bolts.

**Way of Working override (Q6):** every Bolt branch in this intent bases
off and squash-merges into **`aidlc_v2`**, not `main` — an explicit
project-level correction to `org.md`/`team.md`'s default trunk.

## Bolt Sequence

### Bolt 1 — Walking Skeleton (gated, mandatory human approval)

**Unit(s) of Work:** `cli-analyzer` (partial — thinnest end-to-end slice)

**Walking skeleton:** Yes. Per `team.md`, exercises all three external
integration boundaries end-to-end in one thin slice:
**GitHub API fetch → DuckDB store → minimal report output**.

**Scope:**
- `Collector`: fetch one page of workflow runs from the GitHub Actions
  API for a single repo, using `GITHUB_TOKEN` from the environment
  (FR1.1, FR1.2, NFR2, US6). No retry/backoff/pagination yet — that is
  Bolt 2.
- `WorkflowRunRepository`: persist fetched runs to a local DuckDB file
  (FR2.1). Transactional write for the batch.
- `Reporter`: generate a minimal report (JSON is acceptable as the
  skeleton's "minimal report output" — full HTML dashboard is Bolt 3)
  proving data can be read back out of DuckDB and rendered (FR3.2 partial).
- `CliRunner`: wire the two commands (`collect`, `report`) end-to-end
  for this minimal path (FR4.1, FR4.2 partial).
- Internal build order per `unit-of-work.md`: `WorkflowRunRepository`
  first, then `Collector`/`Reporter`, then `CliRunner` last as the
  integration point.

**Definition of Done:**
- `npm run collect` fetches one page of real workflow-run data via the
  GitHub API and writes it to a local DuckDB file.
- `npm run report` reads that DuckDB file and emits a JSON report to
  stdout or a file.
- One end-to-end smoke test exercises the full path (per `team.md`:
  "deliberately the first test file in the repository").
- `neverthrow` `Result<T, E>` propagation is used at every internal
  boundary from this Bolt onward (ADR-002, `project.md`).

**Confidence hypothesis:** The three external integration boundaries
(GitHub API, DuckDB, report output) can be wired together in a single
process without an architectural surprise — if this works, the remaining
two Bolts are additive hardening/expansion, not redesign.

**Expected demo:** Run `collect` against a real (or fixture) repo, then
`report`, and show the JSON output reflecting the persisted run data.

**Mob:** `aidlc-developer-agent` (AI-only — no `team-formation` artifact
exists for this workshop-scope intent; Q5 = A).

**Gate:** Always gated (walking-skeleton gate, per `stage-protocol.md`
§Construction Bolt gates) — human approval mandatory regardless of any
subsequent autonomy-mode choice.

---

### Bolt 2 — Collection Hardening

**Unit(s) of Work:** `cli-analyzer` (continued — same codebase, extends
Bolt 1's `Collector`/`CliRunner` in place)

**Walking skeleton:** No.

**Scope:**
- `Collector`: full pagination across all workflow runs (FR1.1), retry/
  backoff on rate-limiting and transient network failures (FR1.5, NFR3),
  fail-fast with a clear message on auth failures (401/403) and not-found
  (404) per `team.md`'s error-handling convention.
- `WorkflowRunRepository`: incremental collection — filter out
  already-collected run IDs before persisting (FR1.3 area,
  `findExistingRunIds` per `component-methods.md`), so re-running
  `collect` is idempotent and only fetches new runs (FR1.4).
- CLI-boundary error mapping: `CliRunner` maps collection failures to the
  small set of exit codes from `project.md`'s error-mapping convention
  (usage / API / storage / report-generation error).

**Definition of Done:**
- `collect` run against a repo with more workflow runs than one API page
  successfully paginates through all of them.
- A simulated rate-limit (429) response triggers backoff-and-retry rather
  than a failure.
- Running `collect` twice in a row does not duplicate rows in DuckDB.
- Auth failures produce a clear, non-stack-trace CLI error message.

**Confidence hypothesis:** The collection layer holds up under the two
realistic failure modes it will actually hit in the wild — multi-page
result sets and GitHub's rate limiting — without manual intervention or
data duplication.

**Expected demo:** `collect` against a repo with 100+ historical runs,
paginating fully; re-running `collect` immediately after shows 0 new
rows written.

**Mob:** `aidlc-developer-agent` (AI-only, per Q5).

**Gate:** Per `Construction Autonomy Mode` (set at the ladder prompt after
Bolt 1's gate approves) — see `risk-and-sequencing-rationale.md` for the
rationale on why this Bolt runs second.

---

### Bolt 3 — Full Reporting

**Unit(s) of Work:** `cli-analyzer` (continued — extends Bolt 1's
`Reporter` in place; no changes to `Collector`/`Repository`)

**Walking skeleton:** No.

**Scope:**
- `Reporter`: full HTML dashboard using `chart.js` (FR3.1, FR3.4),
  completing the JSON report format begun in Bolt 1 to its full schema
  (FR3.2), and handling the empty-store case (no runs collected yet)
  distinctly rather than crashing or emitting a misleading empty chart
  (FR3.3).
- File I/O error handling for report output: output-path-not-writable
  and disk-full handled explicitly; a failure writing one format (HTML or
  JSON) must not silently discard the other (per `project.md`'s error-
  handling convention).
- Golden-file/snapshot tests for the report generator, with timestamps
  and row ordering normalized so snapshots don't flake (per `team.md`'s
  three-tier test-boundary strategy, tier 3).

**Definition of Done:**
- `report` produces both an HTML dashboard (with at least one `chart.js`
  chart) and a JSON report from the same DuckDB data.
- Running `report` against an empty DuckDB file produces a clear
  "no data collected yet" state in both formats, not a crash or blank
  chart.
- Snapshot tests pass deterministically across repeated runs.

**Confidence hypothesis:** The dual-format reporting layer — the most
user-visible deliverable (US-facing HTML dashboard) — is complete and
correct against real collected data, and degrades gracefully on the
empty-store edge case that a first-time user will actually hit.

**Expected demo:** Open the generated HTML dashboard in a browser showing
a workflow-run chart from real collected data; show the empty-store case
rendering a friendly message instead of an error.

**Mob:** `aidlc-developer-agent` (AI-only, per Q5).

**Gate:** Per `Construction Autonomy Mode` — same as Bolt 2. This is the
final Bolt; Construction completes after its gate approves.

---

## Summary Table

| Bolt | Slice | Walking Skeleton | Gate |
|------|-------|-------------------|------|
| 1 | GitHub fetch → DuckDB store → minimal (JSON) report | Yes | Always (mandatory) |
| 2 | Collection hardening (pagination, retry/backoff, incremental filter) | No | Per autonomy mode |
| 3 | Full reporting (HTML dashboard + complete JSON + empty-store handling) | No | Per autonomy mode |

Total: 3 Bolts, all within the single `cli-analyzer` Unit of Work,
strictly sequential (Q3 corrected to A during resume review — each Bolt
extends the previous Bolt's code in place; no parallel Construction
workstreams).
