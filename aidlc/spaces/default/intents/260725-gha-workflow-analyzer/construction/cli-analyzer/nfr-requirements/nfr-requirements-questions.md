# NFR Requirements — Questions (Unit: cli-analyzer)

> Scope: workshop (Standard depth). Consumes
> `construction/cli-analyzer/functional-design/{business-logic-model,
> business-rules}.md`, `inception/requirements-analysis/requirements.md`.
> `requirements.md`'s NFR1–NFR5 already establish the coarse targets; this
> stage's job is to quantify the items explicitly deferred there — chiefly
> NFR3's retry/backoff constants — and to confirm scalability/reliability/
> tech-stack positions for a local single-user CLI tool.

## Q1 — Retry/backoff constants (deferred from NFR3)

`requirements.md`'s NFR3 fixes retry count (3) and the fail-fast set
(401/403/404) but explicitly defers the backoff delay/multiplier/cap to
this stage. What are the concrete values?

- A. Base delay 500ms, multiplier 2x, cap 8s (500ms → 1s → 2s → 4s,
  capped at 8s) — a conventional exponential-backoff shape for a
  low-volume local CLI tool.
- B. Base delay 1s, multiplier 2x, cap 30s.
- C. Fixed delay (no exponential growth) — e.g. flat 2s between retries.
- D. A different set of values (please specify).
- X. Other (please specify)

[Answer]: A

## Q2 — Performance targets (NFR1)

`requirements.md`'s NFR1 sets scale (hundreds to a few thousand runs) but
no latency/throughput target. Does this stage fix a concrete performance
budget?

- A. No hard target — correctness and completeness matter more than speed
  for a manual, on-demand local tool at this scale; performance is
  addressed only if it becomes a real problem later (no premature
  optimization).
- B. Set a soft target: `collect` completes within N seconds for 1,000
  runs; `report` renders within N seconds. (please specify N)
- X. Other (please specify)

[Answer]: A

## Q3 — Security requirements beyond NFR2

`requirements.md`'s NFR2 already mandates env-var-only credentials and
dependency-vulnerability scanning. Beyond that, does this CLI need any
additional security requirement (e.g. DuckDB file permissions, output
file permissions)?

- A. No additional requirements — the DuckDB file and report outputs are
  plain local files with default OS permissions; this tool has no
  additional access-control surface to design (single local user, no
  network listener, no multi-tenant data).
- B. Yes — the DuckDB file and/or report outputs should have restricted
  file permissions (e.g. `0600`) since they may contain repository names
  and CI metadata the user considers sensitive.
- X. Other (please specify)

[Answer]: A

## Q4 — Scalability posture

Given NFR1's small-scale target, does scalability need a dedicated
requirement beyond "not applicable"?

- A. Not applicable — single local process, single DuckDB file, no
  concurrent users, no horizontal/vertical scaling dimension exists for
  this tool at this scope (matches `services.md`'s "Scaling: Not
  applicable" finding).
- B. A specific data-growth requirement should be set (e.g. tool must
  remain responsive up to N runs stored).
- X. Other (please specify)

[Answer]: A

## Q5 — Reliability / availability targets

Does this local CLI tool need an availability SLO, or is "process exits
successfully or fails with a clear error" sufficient?

- A. No SLO — there is no running service to have uptime; reliability is
  fully expressed by NFR3's existing retry/fail-fast rules and BR5/BR17's
  transactional/error-propagation guarantees. No new reliability
  requirement beyond what's already fixed.
- B. Add a data-durability requirement: DuckDB file must never be left in
  a corrupted state even on process kill mid-write (beyond the
  transactional guarantee already in BR5).
- X. Other (please specify)

[Answer]: A

## Q6 — Observability requirements

`requirements.md` has no explicit observability NFR. Does this stage add
one (e.g. structured logging, verbose/debug flag)?

- A. No new observability requirement — the `onProgress` terminal output
  (already fixed in application-design/functional-design) plus clear
  error messages (NFR3) are sufficient for a workshop-scope local tool;
  no structured logging or telemetry needed.
- B. Add a `--verbose`/`--debug` CLI flag requirement for troubleshooting
  collection issues.
- X. Other (please specify)

[Answer]: B — Add a `--verbose`/`--debug` CLI flag requirement.

## Q7 — Tech stack decisions: anything beyond practices-discovery's fixed stack?

`team-practices.md`/`practices-discovery` already fixed: TypeScript/
Node.js, `@octokit`, a DuckDB Node binding, `commander`, `chart.js`,
Biome (lint/format). Does `tech-stack-decisions.md` need to add anything
(e.g. a specific DuckDB Node binding package, a retry/backoff library, or
"none — implement backoff manually")?

- A. No new stack decisions — document the already-fixed stack with
  rationale; retry/backoff (Q1) is implemented directly (a small manual
  helper), no new dependency needed for it.
- B. Add a specific retry/backoff library dependency (please name one).
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Prompt:** Does this all look correct before I generate the artifacts?

- Looks correct — Generate the artifact from these answers
- Request changes — Revise one or more answers before generation

[Answer]: Looks correct
