# NFR Design — Questions (Unit: cli-analyzer)

> Scope: workshop (Standard depth). Consumes
> `construction/cli-analyzer/nfr-requirements/{performance,security,
> scalability,reliability}-requirements.md`, `tech-stack-decisions.md`,
> `construction/cli-analyzer/functional-design/business-logic-model.md`.
> Most NFR Requirements decisions were "not applicable"/"no hard target"
> for this local single-user CLI tool (Q2/Q3/Q4/Q5 = A in
> `nfr-requirements-questions.md`) — this stage's questions focus on
> where a concrete *design* pattern is still needed (retry/backoff
> implementation shape, credential handling implementation, component/
> failure-domain mapping) rather than re-litigating those "not
> applicable" positions.

## Q1 — Retry/backoff implementation pattern

`reliability-requirements.md` fixed the retry constants (500ms/2x/8s
cap, 4 total attempts). What implementation pattern realizes this?

- A. A small synchronous helper function inside `Collector` (e.g.
  `withRetry(fn, {baseDelayMs, multiplier, capMs, maxRetries})`) that
  wraps each GitHub API page-fetch call — no circuit breaker, no bulkhead
  (over-engineering for a single-user CLI with no concurrent load).
- B. A circuit-breaker pattern (open/half-open/closed states) around the
  GitHub API client.
- X. Other (please specify)

[Answer]: A

## Q2 — Security design: credential handling implementation

`security-requirements.md` fixed "env var only, never logged." What's the
concrete implementation pattern to guarantee "never logged"?

- A. `Collector` reads `process.env.GITHUB_TOKEN` once at the start of
  `collectRuns` into a local variable never passed to any logging/error-
  formatting function; all `CollectError` variants are constructed from
  fixed message templates that never interpolate the token value or any
  raw API request/response body that might echo it back.
- B. Additionally redact any token-shaped substring from all output via a
  regex-based scrubber, as defense-in-depth beyond "never pass it to
  logging."
- X. Other (please specify)

[Answer]: A

## Q3 — Failure domain / blast radius mapping

`logical-components.md` bridges to Infrastructure Design with a
component-level failure-domain view. Given the modular-monolith,
single-process architecture (no cloud infra, per `application-design/
services.md`), what's the failure domain granularity?

- A. Single failure domain — the whole CLI process is one blast radius;
  if any component throws unhandled, the whole process exits. There are
  no independently-failing sub-processes, containers, or services to
  isolate (matches the "no AWS/cloud infrastructure" finding).
- B. Per-component failure domains within the process (e.g. a Collector
  failure shouldn't crash an in-progress Reporter call) — not applicable
  here since `CliRunner` only ever calls one of Collector/Reporter per
  invocation (FR4.2), never both concurrently.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

**Prompt:** Does this all look correct before I generate the artifacts?

- Looks correct — Generate the artifact from these answers
- Request changes — Revise one or more answers before generation

[Answer]: Looks correct
