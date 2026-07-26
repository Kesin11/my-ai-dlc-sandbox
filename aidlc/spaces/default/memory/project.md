# Project-Level Rules

> Project-specific specialisation and corrections. Loaded after `org.md` and
> `team.md` as strict-additive guidance; contradictions with broader policy
> are rejected. Populated by practices-discovery and the self-learning loop.
>
> Use sparingly: most teams don't need a project layer. Reach for it
> only when this specific project needs stable, durable guidance beyond the
> team practice (for example, package-specific release checks or an additional
> regression suite for a legacy component).

## Way of Working

<!-- Project-specific specialisation. Example: -->
<!-- This monorepo requires package-scoped branch names and a package owner -->
<!-- review in addition to the team's normal merge policy. -->

- For this intent, Bolt branches base off and squash-merge into `aidlc_v2`, not `main` — an explicit human override of org.md/team.md's default trunk. (learned 2026-07-25) <!-- cid:delivery-planning:c1 -->
- When a requirement/rule uses "N attempts" and another uses "retried N times" for the same retry mechanism, read "N times" as the precise source and "N attempts" as counting retries only (total attempts = 1 initial + N retries) — state the resolution explicitly in the artifact rather than assuming silently. (learned 2026-07-26) <!-- cid:nfr-requirements:c1 -->
## Walking Skeleton

<!-- Project-specific specialisation. Example: -->
<!-- The walking skeleton must exercise the legacy service adapter as well -->
<!-- as the new service boundary. -->

## Testing Posture

<!-- Project-specific specialisation. -->

- A code-generation reviewer must independently read the actual generated source and re-run the type-checker/test suite rather than trusting the code-summary's claims verbatim — a happy-path test that never exercises a multi-row/multi-run grouping case can pass green while the underlying business rule it claims to satisfy (e.g. BR13's mean-over-shared-date-and-workflowName aggregate) is silently broken by a per-row-unique synthetic key. (learned 2026-07-26) <!-- cid:code-generation:code-generation-cli-analyzer-reviewer-independence -->
## Deployment

<!-- Project-specific specialisation. -->

## Code Style

<!-- Project-specific specialisation. -->

- Error propagation across component boundaries uses the neverthrow Result<T, E> pattern — every layer returns a Result instead of throwing; only the CLI entry-point layer unwraps a Result and maps its Err variant to a process ExitCode. (learned 2026-07-25) <!-- cid:application-design:c3 -->
- Construction design stages (functional-design, nfr-requirements, etc.) may extend a fixed application-design type (e.g. WorkflowRun, CollectError) with a type-shape-only addition (new field, new union variant) when a genuine gap surfaces, without changing any existing method signature — document the extension and its rationale in the consuming artifact. (learned 2026-07-25) <!-- cid:functional-design:c1 -->
- Construction design stages may add a new CLI flag to an already-fixed command's argument surface (e.g. CliRunner.run(argv)) without it counting as a signature change, as long as the flag is optional and the method's own signature is unchanged — document the addition and its rationale in the consuming artifact. (learned 2026-07-26) <!-- cid:nfr-requirements:c2 -->
- For single-caller, sequential-invocation CLI tools (no fleet of concurrent callers), prefer a simple synchronous retry-with-backoff helper over a circuit-breaker pattern — circuit breakers protect a shared dependency from many concurrent callers, a benefit that doesn't apply to a one-caller-at-a-time local tool. (learned 2026-07-26) <!-- cid:nfr-design:c1 -->
- biome.json's files.include must use explicit directory-scoped globs (e.g. src/**/*.ts, tests/**/*.ts, and named root config files) rather than a bare *.json pattern — Biome matches an unanchored *.json at any depth, which can sweep in framework-managed JSON outside the application code (e.g. the aidlc/ workspace record tree) and break `npm run lint` on files never intended as lint targets. (learned 2026-07-26) <!-- cid:build-and-test:build-and-test-biome-include-scope -->
## Tech Stack

<!-- Technology choices locked for this project. -->

## Decided

<!-- Decisions made in earlier stages that should not be re-asked. -->
<!-- Format: DECIDED: [decision] (Stage [slug], [date]) -->

## Scope Overrides

<!-- Custom scope rules for this project. -->

## Forbidden

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: NEVER [behavior] (affirmed [date]) -->
<!-- Example: NEVER throw exceptions across service layer boundaries (affirmed 2026-05-17) -->

- **NEVER** hardcode, commit, or log in plaintext (including in error (affirmed 2026-07-25)
messages or stack traces the CLI prints) a real or real-looking GitHub (affirmed 2026-07-25)
token/PAT — in source, config files, `.env` files, or test fixtures. (affirmed 2026-07-25)
Test fixtures and example configs must use obviously-fake placeholder (affirmed 2026-07-25)
tokens (e.g. `ghp_xxx_fake`). (affirmed 2026-07-25)
- **NEVER** disable or skip secret-scanning or dependency-alert features (affirmed 2026-07-25)
on the repository once enabled, without documented rationale. (affirmed 2026-07-25)
## Mandated

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: ALWAYS [behavior] (affirmed [date]) -->
<!-- Example: ALWAYS use Result<T,E> for fallible operations in service layer (affirmed 2026-05-17) -->

- **ALWAYS** obtain the GitHub token/PAT this tool needs to call the (affirmed 2026-07-25)
GitHub Actions API from an environment variable (e.g. (affirmed 2026-07-25)
`GITHUB_TOKEN`/`GH_TOKEN`) or an existing local credential helper (e.g. (affirmed 2026-07-25)
`gh auth`) — never from a hardcoded value in source, config files, or (affirmed 2026-07-25)
committed fixtures. (affirmed 2026-07-25)
- **ALWAYS** run dependency vulnerability scanning for the project's (affirmed 2026-07-25)
package ecosystem. For this project's npm/TypeScript ecosystem, that (affirmed 2026-07-25)
means Dependabot alerts enabled on the repository as the low-overhead (affirmed 2026-07-25)
default (an `npm audit`-style CI step is an acceptable equivalent/ (affirmed 2026-07-25)
supplement, but Dependabot alerts is the baseline). (affirmed 2026-07-25)
## Corrections

<!-- Project-specific corrections from human feedback. -->
<!-- Format: NEVER/ALWAYS [behavior] (learned [date]) -->
