# CI Pipeline Questions — GitHub Actions Workflow Run Analyzer CLI

> Consumes `construction/cli-analyzer/code-generation/code-summary.md`,
> `construction/build-and-test/{build-and-test-summary,build-test-results}.md`.
> No `.github/workflows/` exists yet in this repo — greenfield CI setup.

## Q1: CI tool

A) GitHub Actions — the repo is hosted on GitHub already, no new
   external CI account/service needed, and it's a natural fit for a tool
   whose own subject matter *is* GitHub Actions data
B) CodeBuild/CodePipeline (AWS-native)
C) Jenkins
D) No CI for now — build/test locally only

[Answer]: D) No CI for now — build/test locally only

## Q2: Branch strategy the pipeline should trigger on

A) Follow `project.md`'s recorded override for this intent: PR/push
   triggers against `aidlc_v2` (this intent's base/merge branch), not
   `main` — `org.md`'s trunk-based default is superseded here per the
   explicit human override already on record
B) Trigger against `main` only (ignore the intent-level branch override)
C) Trigger against both `aidlc_v2` and `main`

[Answer]: A) Follow `project.md`'s recorded override — `aidlc_v2` (recorded
now for when CI is set up; no CI runs yet per Q1)

## Q3: Quality gates required before merge

A) Build (`tsc`) + typecheck (`tsc --noEmit`) + lint (`biome check`) +
   unit tests (`vitest run`) — all four already pass locally per
   `build-test-results.md`; wire them as one required CI job, blocking
   on any failure (per `org.md`'s "linter failure blocks the PR" and
   this project's Minimal test-strategy floor)
B) Same as A, plus a coverage-percentage gate
C) Tests only (skip lint/typecheck as separate gates)

[Answer]: A) Build + typecheck + lint + unit tests — all four already pass
locally per `build-test-results.md`; recorded as the required set for
whenever CI is wired up, and as the manual pre-push checklist until then

## Q4: Artifact repositories

A) None — no package publish/distribution at this stage
   (`team.md`'s Deployment section: local/internal use only, no
   `npm publish`, no GitHub Releases); the CI job's only artifact is its
   pass/fail status
B) Publish a build artifact (e.g. `dist/` tarball) as a GitHub Actions
   workflow artifact, without publishing to a registry
C) Publish to npm registry

[Answer]: A) None — no publish/distribution at this stage
(`team.md`'s Deployment section)
