# Security Design — Unit: cli-analyzer

> Source: `nfr-design-questions.md` Q2 (= A). Consumes
> `nfr-requirements/security-requirements.md`,
> `functional-design/business-rules.md` (BR4).

## Credential handling implementation (Q2 = A)

Concrete pattern realizing `security-requirements.md`'s "env var only,
never logged" requirement:

1. `Collector.collectRuns` reads `process.env.GITHUB_TOKEN` (or
   `GH_TOKEN` as fallback) exactly once, at the start of the method call,
   into a local variable scoped to that call.
2. That local variable is passed only to the `@octokit` client
   constructor (the one place `Collector` is allowed to use it, per
   `components.md`'s "only component that imports `@octokit`" boundary)
   — never to `onProgress`, never interpolated into any string passed to
   `console.log`/`console.error`, never included in any `CollectError`
   variant's message field.
3. Every `CollectError` variant (`AuthError`, `RetryExhaustedError`,
   `UsageError`, `StorageError` — the last per `domain-entities.md`'s
   extension) is constructed from a fixed message template that names the
   failure category (e.g. `"Authentication failed: check GITHUB_TOKEN is
   set and has required scopes"`) — never the raw HTTP response body or
   request headers, which could otherwise echo the token back verbatim
   in some GitHub API error responses.
4. No defense-in-depth output scrubber is added (Q2 declined option B) —
   deemed unnecessary complexity given step 3 already structurally
   prevents the token from ever reaching a message template's
   interpolation, rather than relying on a runtime regex catch-all after
   the fact.

## What this design does NOT add

- No encryption-at-rest for the DuckDB file (no requirement for it;
  `security-requirements.md` Q3 = A declined additional file-permission
  requirements).
- No input validation beyond `commander`'s own argument parsing and
  `CliRunner`'s existing usage-error fail-fast path (BR15) — there is no
  additional untrusted-input surface (no HTTP endpoint, no user-supplied
  file parsing beyond the CLI's own owner/repo string).
- No CSRF/XSS protection — not applicable; the HTML report is a static,
  locally-generated file with no server, no cookies, no user sessions.
- No audit logging system — out of scope per `security-requirements.md`
  and this project's local-only deployment model.

## Compliance controls (restated)

- Dependency vulnerability scanning (Dependabot alerts) — wired at
  `ci-pipeline`, not designed here.
- Test fixtures use only obviously-fake placeholder tokens
  (`ghp_xxx_fake`) per `project.md`'s Forbidden section — a code-
  generation/testing convention, not a runtime design element.
