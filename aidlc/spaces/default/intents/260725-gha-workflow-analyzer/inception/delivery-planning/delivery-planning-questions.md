# Delivery Planning — Questions

> Scope: workshop (Standard depth, Minimal test strategy). Single Unit of
> Work (`cli-analyzer`, per `units-generation/unit-of-work.md`) with zero
> inter-Unit dependency edges. `team.md`'s Walking Skeleton section already
> affirms the first Bolt is a gated walking skeleton exercising
> **GitHub API fetch → DuckDB store → minimal report output**; this stage
> does not re-ask whether to run a skeleton, only how to slice the rest of
> the single Unit into Bolts around it.

## Strategic Questions (one answer per project)

### Q1 — Bolt granularity within the single Unit

Since there is only one Unit of Work, Bolts are thin vertical slices
through it rather than Unit bundles. How should the remaining (post-
skeleton) work be sliced?

- A. Two more Bolts: (1) collection hardening — retry/backoff, pagination,
  incremental filtering; (2) full reporting — complete HTML dashboard +
  JSON + empty-store handling. *(Recommended — mirrors the two remaining
  risk clusters: API robustness and report completeness.)*
- B. One more Bolt bundling both collection-hardening and full-reporting
  together after the skeleton.
- C. Three more Bolts: split reporting into HTML and JSON separately.
- D. A different split (please specify).
- X. Other (please specify)

[Answer]: A

### Q2 — Sequencing heuristic

Which heuristic orders the Bolts?

- A. Walking-skeleton-first, then risk-first (collection robustness before
  full reporting, since API/data correctness is the higher-risk area and
  reporting depends on the data collection being trustworthy).
- B. Walking-skeleton-first, then value-first (full reporting next, since
  the HTML dashboard is the most user-visible deliverable).
- C. WSJF-style scoring (specify weightings on risk/value/job-size).
- D. Strict topological order only (defer to the DAG with no economic
  re-ordering).
- X. Other (please specify)

[Answer]: B — with a resume-review clarification: this selects the
*value-first framing* for how Bolt 3 (reporting) is described and demoed
(its confidence hypothesis and demo emphasize user-visible value), not a
re-ordering of Q1's fixed Bolt slices. Q1's answer A already fixes the
literal order as (1) collection hardening, (2) full reporting — confirmed
unchanged (see contradiction resolution below).

### Q3 — Parallel vs. sequential Bolts

Can Bolts run in parallel through Construction, or is this pipeline
strictly sequential?

- A. Strictly sequential — one Unit, one Bolt at a time; each Bolt builds
  directly on the previous Bolt's code (Collector/Repository/Reporter
  evolve incrementally in place). *(Recommended — matches the single-
  developer, single-Unit, modular-monolith shape; no independent
  workstreams exist to parallelize.)*
- B. Parallel — later Bolts can start before earlier ones finish.
- X. Other (please specify)

[Answer]: A — Corrected from an initial "B" mis-selection during resume
review: this project's 3 Bolts extend the same single-Unit codebase in
place (Bolt 2 builds directly on Bolt 1's code, Bolt 3 on Bolt 2's), so
strict sequential execution is confirmed to avoid merge conflicts.

### Q4 — External dependencies / gated items

Are there external dependencies (APIs, data availability, approvals,
external-team hand-offs) that gate any Bolt?

- A. None beyond the GitHub Actions API itself, which every Bolt already
  depends on directly (not a scheduling gate — it's available on demand,
  not owned by another team, and has no lead time). `external-dependency-
  map.md` will be lightweight/empty.
- B. Yes — GitHub API rate limits should be tracked as a soft external
  constraint on collection-heavy Bolts.
- C. Yes — something else (please specify: owner, lead time, which Bolt it
  blocks, mitigation).
- X. Other (please specify)

[Answer]: A

### Q5 — Mob / team assignment

`ideation/team-formation` did not run for this workshop-scope intent (no
`team-formation` artifact on disk). Per this stage's fallback rule, should
all Bolts default to `aidlc-developer-agent` (AI-only, no human team
formed)?

- A. Yes — all Bolts executed by `aidlc-developer-agent`.
- B. No — a human team should co-own one or more Bolts (please specify
  which Bolt(s) and who).
- X. Other (please specify)

[Answer]: A

## Per-Bolt Questions

Answered once per Bolt in the plan (Bolt 1 = walking skeleton is fixed by
`team.md`; Bolts 2–3 follow Q1/Q2 above). Recorded directly in
`bolt-plan.md` rather than re-listed here, since Q1–Q4 above already
determine every per-Bolt field (bundled Units, DoD, confidence hypothesis,
mob) for this single-Unit project — there is no per-Bolt branching left
to ask about at Standard depth. If you'd like to override any individual
Bolt's Definition of Done or confidence hypothesis, answer as "Other"
above or note it in Q1/Q2's [Answer] tag.

## Consolidated Summary Confirmation

**Prompt:** Does this all look correct before I generate the artifact?

- Looks correct — Generate the artifact from these answers
- Request changes — Revise one or more answers before generation

[Answer]: Request changes — "mainへのマージはしないでください。aidlc_v2をベースのブランチとして、
派生ブランチを作成するならここから切って作業してほしい" (Do not merge to
`main`. Use `aidlc_v2` as the base branch — any derived/Bolt branches should
branch from `aidlc_v2`, not `main`.)

### Q6 — Way of Working override: base/merge branch

`org.md`/`team.md`'s Way of Working section defaults Construction worktrees
to base branch `main`, merge target `main`. The human has explicitly
overridden this for this intent:

- **Base branch:** `aidlc_v2` (not `main`)
- **Merge target:** `aidlc_v2` (not `main`)
- Bolt branches still squash-merge into the merge target, one commit per
  Bolt named by the Bolt slug, per the unmodified part of `team.md`'s Way
  of Working section.

[Answer]: A — Confirmed: base branch = `aidlc_v2`, merge target = `aidlc_v2`
for every Bolt branch in this intent's Construction phase. This
project-level override is recorded in `bolt-plan.md` /
`risk-and-sequencing-rationale.md` and surfaced at the §13 learnings ritual
as a candidate correction to `project.md`'s Way of Working section (default
`org.md`/`team.md` guidance is `main`; this repo's actual trunk for this
initiative is `aidlc_v2`).

### Q7 — Contradiction resolution: Bolt order (Q1 vs. Q2)

Q1=A fixed the literal Bolt order as (1) collection hardening,
(2) full reporting. Q2=B's "value-first" heuristic, read literally,
would put reporting before hardening — a contradiction surfaced during
resume review.

- A. Bolt 2 = collection hardening, Bolt 3 = full reporting (honor Q1's
  literal order; Q2's value-first framing applies only to how Bolt 3 is
  described/demoed, not to re-ordering).
- B. Bolt 2 = full reporting, Bolt 3 = collection hardening (honor Q2's
  value-first heuristic literally; re-order relative to Q1).
- X. Other (please specify)

[Answer]: A — Bolt 2 = collection hardening, Bolt 3 = full reporting.
Confirmed via resume-review clarification.

## Consolidated Summary Confirmation (re-confirmed)

**Prompt:** With the branch-base correction (Bolt branches off `aidlc_v2`,
squash-merge into `aidlc_v2`, not `main`) applied, does everything else look
correct before generating the artifacts?

- Looks correct — Generate the artifact from these answers
- Request changes — Revise further before generation

[Answer]: Looks correct — Generate the artifact from these answers
