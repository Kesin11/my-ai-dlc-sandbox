# Team Practices

> **STATUS: AFFIRMED.** Finalized at the human interview step for this
> intent (GitHub Actions workflow run collector/analyzer — TypeScript/
> Node.js CLI, DuckDB storage, HTML/JSON reports; workshop scope, Standard
> depth, Minimal test strategy, `skeleton: on`). Supersedes the earlier
> draft; content below reflects the human's final decisions plus the
> quality/developer/devsecops contributions folded in where the human
> adopted them.

## Way of Working

We adopt `org.md`'s default as-is: **trunk-based development**. All work
merges to `main` via short-lived feature branches, typically resolved
within 1-2 days. No long-lived branches.

For Construction worktrees: base branch `main`, merge target `main`.
Bolt branches **squash-merge** into `main` — one commit per Bolt, named
by the Bolt slug, with full commit history preserved on the source branch
until the worktree is discarded.

This is a single-package CLI tool with no multi-service topology, so no
additional environment-branch complexity applies.

## Walking Skeleton

**ON.** The first Bolt runs as a walking skeleton, gated, with mandatory
human approval before subsequent Bolts run — per the scope file's
`skeleton: on` declaration and the human's confirmation (Q3).

The skeleton exercises all three external integration boundaries
end-to-end in one thin slice:

**GitHub API fetch → DuckDB store → minimal report output**, verified by
an end-to-end smoke test covering the full path. This is deliberately the
first test file in the repository and sets the pattern later Bolts
follow (per the quality-agent contribution, Q3/Q4 confirmation).

After Bolt 1 ships, the orchestrator fires the ladder prompt to decide
how remaining Bolts run (continue autonomously vs. gate every Bolt); that
choice is recorded separately in `aidlc-state.md`.

## Testing Posture

**Minimal test strategy** (Nyquist model: ~1 test per requirement plus a
happy-path floor per component; unit tests only), consistent with
workshop scope and `org.md`'s `poc`/`refactor`/`workshop` branch: the
existing test suite must remain green, with **no 80%-line-coverage floor**
— that threshold applies only to the `mvp`/`enterprise`/`feature`/`infra`
branch and does not carry over here. Because this project is greenfield,
"remains green" starts vacuously satisfied; no coverage percentage is
enforced at this scope, and no later stage should infer the 80% floor by
association with the org default.

**Three-tier test boundary strategy**, matching the project's three
external integration points (folded in from the quality-agent and
developer-agent contributions):

1. **GitHub Actions API (collection layer)** — mocked. Use HTTP-mock/
   VCR-style mocking at the HTTP boundary (e.g. `nock`/MSW for
   TypeScript), not hand-rolled stubs of the `@octokit` client, so tests
   also catch request-shape regressions. No live API calls in tests, no
   live-token dependency in CI.
2. **DuckDB (storage layer)** — tested against a real embedded database
   (integration-style), not mocked. DuckDB is fast to instantiate
   in-memory or against a temp file; mocking the query layer would mostly
   test the mock rather than the SQL.
3. **Report generation (reporting layer)** — snapshot/golden-file tests
   that explicitly absorb non-determinism: timestamps, row ordering, and
   any non-deterministic iteration order must be normalized, or the
   report generator must accept an injectable clock/sort order, so
   snapshots don't flake.

Tests mirror the source layer structure (`tests/collector/`,
`tests/store/`, `tests/report/`), matching `src/collector/`, `src/store/`,
`src/report/`, `src/cli/` (per the developer-agent contribution's layer
proposal).

**CI still runs a lightweight quality gate even without a coverage
threshold** — see § below; "no new test floor" is not read as "no CI."

## Deployment

**Not considering distribution for now.** Local/internal use only:
install instructions live in the README (clone + build + run locally); no
`npm publish`, no GitHub Releases, no package-registry publication at
this stage (human decision, Q5 — overrides the earlier draft's
publish/release proposal). Revisit distribution as a separate decision
if/when the project needs external users.

Because there is no running service and no publish/release pipeline yet,
`org.md`'s staging/production environment-tier default does not apply.
The credential-handling principle below still applies to any future CI
secrets (e.g. a publish token), should distribution be added later.

## Code Style

**Language/stack: TypeScript / Node.js** — `@octokit` (GitHub API
client), a DuckDB Node binding (embedded storage), `commander` (CLI
argument parsing), and `chart.js` (HTML report rendering).

**Linter + formatter: Biome** (not ESLint + Prettier) for both lint and
format, run in CI and blocking on failure per `org.md`'s default policy
("linter failure blocks the PR").

Naming conventions: `camelCase` for variables/functions, `PascalCase` for
classes/types/interfaces, `SCREAMING_SNAKE_CASE` for constants; file
names `kebab-case.ts`.

**Layer-mirrored source structure** (folded in from the developer-agent
contribution), matching the three external integration points:

```
src/
  collector/   (GitHub API client + data shaping)
  store/       (DuckDB schema, migrations, queries)
  report/      (HTML/JSON generators, templates)
  cli/         (command parsing, orchestration)
tests/
  collector/
  store/
  report/
```

- **Collection layer**: isolates all `@octokit`/HTTP-client usage;
  nothing outside this layer imports the API client directly.
- **Storage layer**: isolates SQL and connection handling; exposes a
  repository-style interface (e.g. `saveWorkflowRun`, `queryRunsByRepo`)
  rather than leaking raw SQL or connection objects.
- **Reporting layer**: depends only on the storage layer's query
  interface, never on the collection layer directly, so reports can be
  regenerated from already-collected data without re-hitting the GitHub
  API.

**Error handling at integration boundaries** (per `phases/construction.md`
and the developer-agent contribution):

- **GitHub Actions API calls**: handle rate-limiting (429 /
  `X-RateLimit-Remaining`) and transient network failures with
  retry/backoff (recoverable); auth failures (401/403) and not-found
  (404) fail fast with a clear message. Never let an unhandled API
  exception propagate as a raw stack trace to CLI output.
- **DuckDB writes**: wrap multi-row writes in a transaction where
  consistency matters; handle disk-full/permission/schema-mismatch errors
  distinctly from ordinary constraint violations, with actionable error
  messages (e.g. "DuckDB file locked by another process").
- **File I/O for reports**: handle output-path-not-writable and
  disk-full explicitly; a failure writing one report format (HTML or
  JSON) must not silently discard the other.
- A single error-mapping convention at the CLI boundary (small set of
  exit codes: usage error, API error, storage error, report-generation
  error) keeps failure modes predictable for scripting/CI use — relevant
  since this tool is expected to run inside GitHub Actions itself.

**Credential handling (non-negotiable, see also `discovered-rules.md`)**:
the GitHub token/PAT this tool needs must come from an environment
variable (e.g. `GITHUB_TOKEN`/`GH_TOKEN`) or an existing credential
helper such as `gh auth` — never hardcoded in source, config, or
committed fixtures. Test fixtures use obviously-fake placeholder tokens
(e.g. `ghp_xxx_fake`).

## CI Quality Gate

Lightweight gate, appropriate to workshop scope (human decision, Q8):
**lint (Biome) + build + tests-green + secret scan** (gitleaks or GitHub
push protection). No coverage-percentage threshold. Explicitly **no
DAST, no SAST, no penetration-testing tooling** — proportionate to a
local CLI + local DuckDB file with no server component; revisit only if
the project later grows a server component, accepts untrusted input
beyond CLI args/config, or handles multiple users' tokens.

**Dependency vulnerability scanning** is enabled as part of this gate
(Dependabot alerts for the npm ecosystem — see `discovered-rules.md` §
Mandated).
