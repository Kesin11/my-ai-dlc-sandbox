# Unit of Work Dependency — GitHub Actions Workflow Run Analyzer CLI

> Source: `unit-of-work.md`, `units-generation-questions.md`. Consumes
> `inception/application-design/component-dependency.md`.

## Dependency DAG between Units

There is exactly **one** Unit of Work (`cli-analyzer`, per Q1/Q3's
resolved decision). A DAG over a single node has no edges — this is not a
gap in the analysis; it is the correct, cycle-free (trivially) topology
for this scope. There are no cross-Unit integration points, since there
is no second Unit to integrate with.

```yaml
units:
  - name: cli-analyzer
    kind: service
    depends_on: []
```

## Integration points

None at the Unit level. `component-dependency.md`'s dependency matrix
(CliRunner → Collector/Reporter → WorkflowRunRepository → DuckDB) remains
fully valid as the **internal** component contract inside the
`cli-analyzer` Unit; it is not restated here since Units Generation
documents inter-Unit topology, and there is only one Unit.

## Parallel development opportunities

None at the Unit level — a single Unit has no sibling Unit to parallelize
against. (Internal component-level parallelism — e.g. `Collector` and
`Reporter` can be implemented in either order or concurrently once
`WorkflowRunRepository` exists, since neither depends on the other per
`component-dependency.md` — is an implementation-sequencing detail inside
the one Unit, not a Delivery Planning input; see `unit-of-work.md`'s
Implementation notes.)

## Build order

Out of scope for this artifact per this stage's NOTE: 2.7 describes
topology only and must not recommend an implementation order or identify
a critical path. With a single Unit and no dependency edges, there is no
inter-Unit ordering constraint for Delivery Planning (2.8) to resolve.
How many Bolts the single `cli-analyzer` Unit is sliced into, and in what
order, is entirely Delivery Planning's economic-sequencing call — this
artifact takes no position on Bolt count or on whether the walking
skeleton covers the whole Unit or only part of it.
