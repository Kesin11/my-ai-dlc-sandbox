# Personas

> Draft (Round 0, lead: aidlc-product-agent). Source: `user-stories-questions.md`
> Q1 = single persona confirmed.

## Primary Persona: CI Maintainer ("Kai")

- **Role**: Software engineer / team member responsible for keeping a
  repository's GitHub Actions CI healthy. Both runs the CLI (collection) and
  reads its output (reports) — a single actor per the interview decision.
- **Goals**:
  - Understand whether CI is getting slower or flakier over time.
  - Identify which jobs/steps are the biggest time sinks.
  - Spot workflows with high failure or re-run rates worth investigating.
  - Get this picture without standing up any hosted infrastructure.
- **Pain Points**:
  - GitHub's own UI shows individual run history but no aggregated
    trend view across many runs.
  - No local, persistent record of run history — closing the browser tab
    loses the picture.
  - Doesn't want to set up a database server or dashboard just to see
    trends for one repository.
- **Context**: Runs the tool manually from a local machine or CI-adjacent
  environment (per Q3 of requirements-analysis, manual invocation only).
  Has (or can create) a GitHub PAT with read access to Actions data for the
  target repository. Comfortable with a CLI — this is a developer-facing
  tool, not an end-user product.
- **Priority**: Single persona for this scope — no secondary persona is
  defined (Q1 confirmed one persona covers both "runs the CLI" and "reads
  the report").
- **Usage cadence** (folded in from design-agent contribution): Kai runs
  `collect` periodically (e.g. weekly, or before a retro) from the same
  local machine used to view the generated report — there is no separate
  "viewer" environment or handoff to another person for this scope.
