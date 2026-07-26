# Security Requirements — Unit: cli-analyzer

> Source: `nfr-requirements-questions.md` Q3 (= A). Consumes
> `inception/requirements-analysis/requirements.md` (NFR2),
> `construction/cli-analyzer/functional-design/business-rules.md` (BR4).

## Fixed requirements (restated from upstream, unchanged by this stage)

- **Credential handling (NFR2, Mandated in `project.md`):** `GITHUB_TOKEN`/
  `GH_TOKEN` sourced from an environment variable only — never hardcoded,
  never accepted via CLI argument or config file (per `component-methods.md`'s
  `Collector` contract). Never appears in any `CollectError` message, log
  line, or terminal output (BR4, US6 AC2).
- **Dependency vulnerability scanning (NFR2, Mandated in `project.md`):**
  Dependabot alerts enabled on the repository (baseline); an `npm audit`-
  style CI step is an acceptable supplement. Wired at `ci-pipeline`, not
  this stage.
- **Test fixtures (Forbidden in `project.md`):** obviously-fake placeholder
  tokens only (e.g. `ghp_xxx_fake`) — never a real-looking token in any
  fixture, test, or example config.

## No additional requirement beyond NFR2 (Q3 = A)

This tool has no additional access-control surface to design: single
local user, no network listener, no multi-tenant data, no session/auth
model beyond the one GitHub PAT already covered by NFR2. The DuckDB file
and generated HTML/JSON reports are plain local files under default OS
permissions — this stage does not impose a specific file-permission mode
(e.g. `0600`), since no requirement or story asked for protecting this
tool's local output from other local users on the same machine.

## Threat considerations (informational, not a new requirement)

- **Token exfiltration via error message:** closed by BR4/US6 AC2 —
  already a fixed business rule, not newly introduced here.
- **Malicious/compromised GitHub API response:** out of scope — this tool
  trusts the GitHub Actions API's response data (a first-party API this
  tool's own user is authenticated against); no additional input-
  sanitization requirement beyond what `@octokit`'s typed client already
  provides.
- **DuckDB file tampering by another local process:** out of scope per
  Q3 = A — no multi-tenant/shared-file threat model applies to a
  single-user local tool.
