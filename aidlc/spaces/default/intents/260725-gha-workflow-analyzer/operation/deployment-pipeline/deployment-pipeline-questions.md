# Deployment Pipeline Questions — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/ci-pipeline/{ci-config,quality-gates}.md`.
> `deployment-architecture.md`/`cicd-pipeline.md` are absent by design —
> `infrastructure-design` (3.4) self-skipped this intent
> (`application-design/services.md` Q8 = A: "no AWS or other cloud
> service"). No deployed environment exists to build a CD pipeline
> against.

## Q1: Is a CD (continuous-deployment) pipeline needed for this project?

A) No — this is a local-only CLI tool with no server component, no
   hosted environment, and no distribution/publish pipeline
   (`team.md`'s Deployment section, reaffirmed in
   `ci-pipeline/ci-config.md`'s Q1 decision). There is nothing to
   "deploy" beyond a user cloning and building the repo locally.
B) Yes — set up a CD pipeline to publish releases (npm, GitHub
   Releases, or similar)
C) Yes — set up a CD pipeline to deploy to a hosted environment

[Answer]: A) No — no deployed environment exists for this local-only CLI;
distribution is explicitly deferred per `team.md`'s Deployment section

## Q2: If a distribution pipeline is ever added later, what shape should it take?

A) A future publish workflow, if ever added, should follow the same
   quality-gate floor already fixed in `ci-pipeline/quality-gates.md`
   (build + typecheck + lint + tests, all required) before any publish
   step — recorded now so a future distribution decision doesn't have
   to re-derive the gate policy
B) No opinion recorded — leave entirely open for a future stage

[Answer]: A) Record the quality-gate floor as the future publish
prerequisite; no other CD shape decided now
