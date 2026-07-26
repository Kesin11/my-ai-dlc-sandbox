# Performance Requirements — Unit: cli-analyzer

> Source: `nfr-requirements-questions.md` Q2 (= A). Consumes
> `inception/requirements-analysis/requirements.md` (NFR1),
> `construction/cli-analyzer/functional-design/business-logic-model.md`.

## Position: No hard performance target

Per Q2, this stage sets no quantitative latency/throughput target for
`collect` or `report`. Rationale: `requirements.md`'s NFR1 already scopes
this tool to hundreds-to-a-few-thousand runs for individual/small-team
use, invoked manually and on-demand (C2) — not a running service under
load. Correctness and completeness (pagination completeness, BR3;
transactional writes, BR5) matter more than speed at this scale.

This is a deliberate deferral, not an oversight: if a real performance
problem is observed in practice (e.g. `report` becomes noticeably slow
against a multi-thousand-run store), it becomes a concrete, measured
requirement at that point rather than a speculative target set now
without data.

## What IS fixed (from upstream, restated for traceability)

- NFR1 (`requirements.md`): scale target is hundreds to a few thousand
  workflow runs per repository.
- BR3 (`business-rules.md`): pagination must complete fully — no silent
  early stop, regardless of how long that takes.
- BR13 (`business-rules.md`): the per-workflow-name duration-trend
  aggregate (`DailyDurationPoint[]`) is computed over full history with
  no rolling window (Q1 of `functional-design-questions.md`) — this is a
  correctness/scope choice, not a performance one, and is unaffected by
  this stage's "no hard target" position.

## No benchmark suite required at this depth

Consistent with the workshop scope's Minimal test strategy — no
dedicated performance/load test is added by this stage. `build-and-test`
verifies functional correctness, not throughput.
