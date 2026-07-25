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

## Walking Skeleton

<!-- Project-specific specialisation. Example: -->
<!-- The walking skeleton must exercise the legacy service adapter as well -->
<!-- as the new service boundary. -->

## Testing Posture

<!-- Project-specific specialisation. -->

## Deployment

<!-- Project-specific specialisation. -->

## Code Style

<!-- Project-specific specialisation. -->

- Error propagation across component boundaries uses the neverthrow Result<T, E> pattern — every layer returns a Result instead of throwing; only the CLI entry-point layer unwraps a Result and maps its Err variant to a process ExitCode. (learned 2026-07-25) <!-- cid:application-design:c3 -->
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
