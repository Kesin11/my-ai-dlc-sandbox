# CD Config — GitHub Actions Workflow Run Analyzer CLI

> Source: `deployment-pipeline-questions.md` (Q1 = A, Q2 = A). Consumes
> `construction/ci-pipeline/{ci-config,quality-gates}.md`.
> `deployment-architecture.md`/`cicd-pipeline.md` are absent — the
> `infrastructure-design` stage self-skipped this intent
> (`application-design/services.md` Q8 = A: no cloud/AWS infrastructure
> applies to this local-only CLI), so there is no deployment target for
> a CD pipeline to act against.

## Decision: no CD pipeline configured (Q1 = A)

This tool has no deployed environment — it is a local-only CLI
(`team.md`'s Deployment section: "not considering distribution for
now... install instructions live in the README (clone + build + run
locally)"). `ci-pipeline/ci-config.md` already recorded the matching
upstream decision (no CI pipeline either, for the same reason). There is
nothing for a continuous-deployment pipeline to deploy: no server, no
hosted environment, no package registry publish step at this stage.

No `cd-config.md` beyond this decision record is produced — there is no
pipeline configuration to author.

## Recorded intent for a future distribution pipeline (Q2 = A)

If distribution is ever added (npm publish, GitHub Releases, or similar
— a future human decision, not implied by anything in this intent), the
same quality-gate floor already fixed in `ci-pipeline/quality-gates.md`
(build + typecheck + lint + unit tests, all required, no exceptions)
applies as the prerequisite before any publish step runs. This is
recorded now so that future decision doesn't have to re-derive the gate
policy from scratch — it only needs to decide the publish/release
mechanics themselves.
