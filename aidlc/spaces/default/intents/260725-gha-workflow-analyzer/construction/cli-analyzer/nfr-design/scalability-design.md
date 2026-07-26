# Scalability Design — Unit: cli-analyzer

> Source: `nfr-design-questions.md`. Consumes
> `nfr-requirements/scalability-requirements.md`.

## Position: No scalability design

`scalability-requirements.md` fixed "not applicable" (Q4 = A there,
scoped explicitly as this stage's own decision on a question `services.md`
forwarded here). Consistent with that closed decision, this stage
introduces no horizontal-scaling architecture, no load balancer, no data
partitioning/sharding strategy, and no queue-based decoupling — none of
these have a referent in a single-process, single-user, on-demand CLI
tool with no concurrent-invocation design.

## No auto-scaling rules

Not applicable — there is no compute layer to scale. Each `collect`/
`report` invocation is a single OS process that starts, runs, and exits
(per `services.md`'s Lifecycle section).

## No capacity thresholds set

`scalability-requirements.md` declined to add a data-growth
responsiveness requirement beyond NFR1's existing scale ceiling (hundreds
to a few thousand runs); this design stage correspondingly sets no
capacity threshold or growth trigger, since there is no such requirement
to design against.
