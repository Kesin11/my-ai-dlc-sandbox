# Risk and Sequencing Rationale — GitHub Actions Workflow Run Analyzer CLI

> Source: `delivery-planning-questions.md` Q1–Q3, Q6. Consumes
> `unit-of-work-dependency.md` (single Unit, zero edges — no topological
> constraint to violate or honor), `unit-of-work.md`.

## Heuristic

**Walking-skeleton-first, then value-first** (Q2 = B), layered on top of
`team.md`'s mandatory walking-skeleton-first opening (Cockburn). This is
not WSJF scoring — with only 3 Bolts inside a single Unit and no
competing backlog items to weigh against each other, a numeric scoring
model adds ceremony without changing the outcome. The two post-skeleton
Bolts are ordered by a direct value/risk argument instead (Reinertsen's
underlying logic, applied qualitatively).

## Why walking-skeleton-first (Bolt 1)

Fixed by `team.md` — non-negotiable for this project. The skeleton
proves the three external integration boundaries (GitHub API, DuckDB,
report output) compose correctly before any Bolt invests in hardening or
polishing any one of them. If the skeleton reveals an architectural
surprise (e.g., DuckDB's Node binding behaves unexpectedly under the
chosen write pattern), it is far cheaper to discover that before Bolts 2
and 3 build on top of the same integration seams.

## Why value-first over risk-first for Bolts 2–3 (Q2 = B)

`unit-of-work-dependency.md`'s single-Unit DAG has zero edges — there is
no topological ordering constraint between "collection hardening" and
"full reporting" as internal slices of the one Unit (both extend
different components — `Collector` vs. `Reporter` — that the skeleton
already wired together). Since topology is silent, this is purely an
economic call:

- **Reporting (Bolt 3) is the user-facing deliverable.** `requirements.md`
  and `stories.md` frame the HTML dashboard as the primary way a user
  consumes this tool's output; JSON is a secondary machine-readable
  format. Shipping full reporting earlier would surface a demoable,
  stakeholder-visible artifact sooner.
- **Collection hardening (Bolt 2) is invisible until it fails.**
  Pagination, retry/backoff, and incremental filtering only matter once
  the tool is run against a real, larger repo — the failure mode is
  "collect breaks on repo #2," not "collect never worked."

**Contradiction resolution (Q7, resume review):** Q1=A fixed the literal
Bolt order as (1) collection hardening, (2) full reporting, while
Q2=B's "value-first" heuristic read literally would put reporting
before hardening. Q7 confirmed Q1's literal order stands: **Bolt 2 =
collection hardening, Bolt 3 = full reporting**. Q2's value-first
framing is honored instead in *how Bolt 3 is described and demoed* —
its confidence hypothesis and expected demo emphasize the user-visible
dashboard as the priority payoff of finishing the sequence — rather than
by re-ordering the two Bolts. `bolt-plan.md`'s numbering (1 = Skeleton,
2 = Collection Hardening, 3 = Full Reporting) reflects this resolved
order with no remaining ambiguity.

## Why strictly sequential, not parallel (Q3, corrected to A)

All three Bolts extend the same single Unit's codebase in place: Bolt 2
extends `Collector`/`CliRunner` as wired in Bolt 1; Bolt 3 extends
`Reporter` as wired in Bolt 1. Running them in parallel worktrees would
mean two concurrent branches editing overlapping integration points
(`CliRunner`'s dispatch, the DuckDB schema) with no contract boundary
between them — a merge-conflict risk with no corresponding benefit, since
there is only one AI-only mob (`aidlc-developer-agent`, per Q5) and no
second workstream to parallelize against. `unit-of-work.md`'s "Relative
complexity estimate: L, not XL... modular-monolith style keeps internal
complexity linear" finding supports treating this as one continuous
build, not a parallel-branch structure.

## Way of Working override (Q6)

`org.md`/`team.md` default Construction worktrees to base/merge branch
`main`. This intent overrides that default: every Bolt branch bases off
and squash-merges into **`aidlc_v2`**, per the human's explicit
instruction during this stage's resume review. This is recorded as a
project-level correction (see the §13 learnings ritual below) rather than
silently applied, since it contradicts an affirmed `team.md` default and
the contradiction must be visible in the durable record, not just in
`bolt-plan.md`.

## Key risk items (earliest-tackled)

1. **Integration-boundary composition risk** (GitHub API + DuckDB +
   report round-trip) — tackled in Bolt 1, the walking skeleton, per
   `team.md`.
2. **Pagination/rate-limit correctness** — tackled in Bolt 2; deferred
   past the skeleton because the skeleton's single-page fetch doesn't
   exercise it, but before Bolt 3 because reporting depends on trustworthy
   collected data at scale, not just the empty/small case.
3. **Empty-store and dual-format-output edge cases** — tackled in Bolt 3
   directly, as part of full reporting's Definition of Done.
