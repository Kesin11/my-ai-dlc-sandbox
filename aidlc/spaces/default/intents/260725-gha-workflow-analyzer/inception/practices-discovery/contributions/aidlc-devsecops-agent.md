**Collaborator:** aidlc-devsecops-agent

## Contribution

This is a greenfield, workshop-scope, single-package CLI tool that calls the
GitHub Actions API (requiring a GitHub token/PAT), persists data in an
embedded DuckDB file, and renders local HTML/JSON reports. There is no
running service, no environment tiers, and (per the lead's evidence) no
tech stack decision yet. Security posture should be lightweight and
proportionate to workshop scope, but three items are non-negotiable
regardless of scope: secret handling, dependency scanning, and basic
static analysis/lint-as-gate. Below is content intended to integrate into
`team-practices.md` (Code Style / Deployment) and `discovered-rules.md`
(Mandated / Forbidden).

### For `team-practices.md` § Code Style (addition)

- **Secret handling (non-negotiable, independent of chosen language)**:
  the GitHub token/PAT this tool needs to call the GitHub Actions API
  must be supplied via environment variable (e.g. `GITHUB_TOKEN` /
  `GH_TOKEN`) or the local `gh` CLI's existing credential resolution —
  never hardcoded in source, config files, or committed fixtures. Test
  fixtures and example configs must use obviously-fake placeholder tokens
  (e.g. `ghp_xxx_fake`), never real-looking values.
- **Secret scanning in CI**: add a lightweight secret-scan step to CI
  (e.g. `gitleaks` or GitHub's own push-protection/secret-scanning if the
  repo is on GitHub) before merge. This is cheap to add and appropriate
  even at workshop scope — a leaked PAT has real blast radius (repo/org
  read access) and the cost of the check is a few seconds in CI.
- **Dependency vulnerability scanning**: whatever package ecosystem is
  chosen (npm/PyPI/Go modules per the lead's open tech-stack question),
  enable the ecosystem's free built-in check in CI or via GitHub:
  - npm/TypeScript → `npm audit` (or Dependabot alerts, since evidence
    shows npm-ish leftovers like `@octokit`/`commander`/`chart.js` in
    `dist/`/`node_modules`, suggesting Node/TS is the likely target).
  - Python → `pip-audit`.
  - Go → `govulncheck`.
  Dependabot (GitHub-native, zero-config once enabled on the repo) is the
  lowest-overhead option and fits workshop scope better than standing up
  Snyk/Inspector for a single-package CLI.
- **Lint/format as a CI gate**: consistent with org.md's default (linter
  failure blocks the PR), this should include not just style rules but
  basic security-relevant lint rules where the ecosystem supports them
  cheaply (e.g. ESLint `no-eval`, `security/detect-child-process` plugin
  if Node; `bandit` if Python) — opt-in low-cost, not a mandate to adopt a
  heavyweight SAST product at this scope.

### For `team-practices.md` § Deployment (addition to the lead's proposal)

- Agree with the lead's reframing of "deployment" as publish/release
  rather than environment promotion. Add: whatever CI publishes a
  package/binary on tag push must not embed the GitHub token used for
  publishing (npm/PyPI registry token, GitHub Release token) anywhere but
  CI's own secret store (GitHub Actions Secrets or equivalent) — same
  never-hardcode principle applies to publish-time credentials as to the
  runtime GitHub Actions API token.

### For `discovered-rules.md` § Mandated (candidates)

- The GitHub token/PAT used to call the GitHub Actions API MUST be read
  from an environment variable (or an existing local credential helper
  such as `gh auth`) and MUST NOT be hardcoded, committed, or logged in
  plaintext (including in error messages/stack traces the CLI prints).
- Dependency vulnerability scanning MUST be enabled for the chosen
  package ecosystem before the project ships (Dependabot alerts at
  minimum, or an equivalent `audit`-style CI step).

### For `discovered-rules.md` § Forbidden (candidates)

- Do not commit real or real-looking GitHub tokens/PATs in source, config
  files, `.env` files, or test fixtures.
- Do not disable or skip secret-scanning / dependency-alert features on
  the repository once enabled, without documented rationale.

### What is deliberately NOT recommended at this scope

Given workshop scope and Minimal test-strategy framing, full DAST,
penetration testing, IaC scanning (no cloud infra exists — this is a
local CLI + local DuckDB file), and heavyweight SAST platforms
(CodeGuru/SonarQube) would be overengineering. A CI-native secret scan +
dependency-alert + lint gate covers the actual attack surface (a token
with API scope, third-party package supply chain, and code correctness)
at proportionate cost. This should be revisited if the project later
grows a server component, accepts untrusted user input beyond CLI
args/config, or handles multiple users' tokens.

## Positions

- AGREE: The lead's "greenfield, no reverse-engineerable practices"
  finding is correct and appropriately conservative — evidence in
  `dist/`/`node_modules` is correctly excluded as stale/unrelated.
- AGREE: Deferring Code Style specifics until the tech-stack decision
  lands is the right call; my dependency-scanning tool suggestions above
  are conditional on that same open decision and should be reconciled
  together once the stack is picked.
- AGREE: The Deployment reframe (publish/release vs. staging/production)
  is sound for a CLI tool with no running service.
- OBJECT: `discovered-rules.md` currently has no Mandated entries at all;
  leaving secret handling and dependency-scanning entirely to "interview
  discretion" risks it being dropped for a workshop-scope project where
  no one is forced to think about it. I recommend the two Mandated
  candidates above be carried into the interview as a strong
  recommendation rather than left fully open, since a leaked GitHub PAT
  is a concrete, foreseeable risk specific to this project's core
  function (calling the GitHub Actions API), not a generic best-practice
  aspiration.
