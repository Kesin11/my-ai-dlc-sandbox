# CI Config — GitHub Actions Workflow Run Analyzer CLI

> Source: `ci-pipeline-questions.md` (4 questions, answered). Consumes
> `construction/cli-analyzer/code-generation/code-summary.md`,
> `construction/build-and-test/{build-and-test-summary,build-test-results}.md`.

## Decision: no CI pipeline configured at this stage (Q1 = D)

The human explicitly chose "No CI for now — build/test locally only."
No `.github/workflows/` file is created in this stage. This is
consistent with `team.md`'s Deployment section (no distribution/publish
pipeline at this stage) — the project has not yet reached the point
where an always-on CI runner is needed, and the four quality checks
(`build-instructions.md`/`unit-test-instructions.md`) already run clean
locally, gate-checked at each Construction stage's approval (per
`org.md`'s Deployment section note that even a single-trunk project
gates releases without necessarily requiring a CI service from day one).

This decision is revisitable: if/when CI is added, `Q2`–`Q4`'s answers
below are already recorded as this project's intended CI shape, so
standing the pipeline up later is a configuration exercise, not a new
design decision.

## Recorded intent for a future CI pipeline (Q2–Q4)

- **CI tool (if/when added):** GitHub Actions — the repo is already
  hosted on GitHub, no new external service needed, and it is a natural
  fit for a tool whose own subject matter is GitHub Actions data.
- **Trigger branch (Q2 = A):** `aidlc_v2` — this intent's recorded
  base/merge-target override (`project.md`'s Way of Working section),
  which supersedes `org.md`'s `main`-trunk default specifically for this
  intent's Construction worktrees. Whoever wires up CI should point its
  trigger at `aidlc_v2` (or `main`, if/when this intent's work has
  already merged there) rather than assuming the org-wide default.
- **Artifact repositories (Q4 = A):** none. No `npm publish`, no GitHub
  Releases, no registry credentials to provision — consistent with
  `team.md`'s Deployment section. If a future CI pipeline is added, its
  only artifact is its own pass/fail status; no packaging/publish step
  is in scope.

## What this means in practice today

Until a CI pipeline exists, the four quality gates in `quality-gates.md`
are run manually before merging any change, and were already run and
verified during the `build-and-test` stage (`build-test-results.md`:
build clean, typecheck clean, lint clean, 24/24 tests passing). This
stage's job was to record the CI *decision* (including "not yet") and
the gate set a future pipeline should enforce — not to invent a workflow
file no one asked to run yet.
