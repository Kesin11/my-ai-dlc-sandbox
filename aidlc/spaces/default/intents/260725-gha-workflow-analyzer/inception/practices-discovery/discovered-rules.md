# Discovered Rules

> **STATUS: AFFIRMED.** Both rules below were proposed by the
> devsecops-agent contribution and adopted by the human at the interview
> step (Q7: "A, B" — both selected). They apply to this intent
> (GitHub Actions workflow run collector/analyzer, TypeScript/Node.js CLI)
> and are non-negotiable regardless of workshop scope.

## Mandated

- **ALWAYS** obtain the GitHub token/PAT this tool needs to call the
  GitHub Actions API from an environment variable (e.g.
  `GITHUB_TOKEN`/`GH_TOKEN`) or an existing local credential helper (e.g.
  `gh auth`) — never from a hardcoded value in source, config files, or
  committed fixtures.
- **ALWAYS** run dependency vulnerability scanning for the project's
  package ecosystem. For this project's npm/TypeScript ecosystem, that
  means Dependabot alerts enabled on the repository as the low-overhead
  default (an `npm audit`-style CI step is an acceptable equivalent/
  supplement, but Dependabot alerts is the baseline).

## Forbidden

- **NEVER** hardcode, commit, or log in plaintext (including in error
  messages or stack traces the CLI prints) a real or real-looking GitHub
  token/PAT — in source, config files, `.env` files, or test fixtures.
  Test fixtures and example configs must use obviously-fake placeholder
  tokens (e.g. `ghp_xxx_fake`).
- **NEVER** disable or skip secret-scanning or dependency-alert features
  on the repository once enabled, without documented rationale.
