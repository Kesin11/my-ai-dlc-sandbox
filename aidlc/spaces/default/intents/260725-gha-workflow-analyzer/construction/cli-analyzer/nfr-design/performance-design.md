# Performance Design — Unit: cli-analyzer

> Source: `nfr-design-questions.md`. Consumes
> `nfr-requirements/performance-requirements.md`,
> `functional-design/business-logic-model.md`.

## Position: No dedicated performance design

`performance-requirements.md` fixed no hard latency/throughput target
(Q2 = A there). Consistent with that, this stage introduces no caching
layer, connection pooling, async batching, or CDN/lazy-loading pattern —
none of those apply to a local, on-demand, single-invocation CLI process
with no server component.

## What already exists (restated for traceability, not new design)

- **Pagination (BR3):** `Collector` already processes GitHub API pages
  sequentially via `await`, per `business-logic-model.md`'s Workflow 1 —
  no parallel-page-fetch optimization is introduced, since NFR1's scale
  (hundreds to a few thousand runs) does not warrant the added complexity
  of concurrent pagination against a single rate-limited API.
- **Aggregate computation (business-logic-model.md's Workflow 2, steps
  3a–3d):** the four report aggregates are computed once per `report`
  invocation directly over the `WorkflowRun[]` array returned by
  `queryRunsByRepo` — no incremental/streaming aggregation, since the
  full dataset already fits comfortably in memory at NFR1's scale.
- **DuckDB:** used as an embedded, file-backed engine (no client-server
  round trip) — this is itself a performance-favorable choice traceable
  to `practices-discovery`/`team.md`'s original stack decision, restated
  (not re-decided) in `nfr-requirements/tech-stack-decisions.md`; not a
  new decision here.

## Explicitly deferred

If real performance problems are observed in practice (e.g. `report`
becomes slow against tens of thousands of runs), a future
requirements-analysis pass should set a concrete target before any
caching/indexing/streaming design is introduced — this stage does not
speculate about that design now.
