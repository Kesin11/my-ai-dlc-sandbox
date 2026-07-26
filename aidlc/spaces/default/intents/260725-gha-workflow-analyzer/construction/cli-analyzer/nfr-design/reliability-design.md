# Reliability Design — Unit: cli-analyzer

> Source: `nfr-design-questions.md` Q1 (= A). Consumes
> `nfr-requirements/reliability-requirements.md`,
> `functional-design/business-rules.md` (BR2, BR5, BR17).

## Retry policy implementation (Q1 = A)

`reliability-requirements.md` fixed the retry constants (500ms base, 2x
multiplier, 8s cap — inert at the current 3-retry count per its Cap
note — 4 total attempts). This design realizes them as a small,
synchronous helper inside `Collector`, not a circuit-breaker:

```ts
async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { baseDelayMs: number; multiplier: number; capMs: number; maxRetries: number }
): Promise<T> {
  let attempt = 0
  while (true) {
    try {
      return await fn()
    } catch (err) {
      if (!isRetryable(err) || attempt >= opts.maxRetries) throw err
      const delay = Math.min(opts.baseDelayMs * opts.multiplier ** attempt, opts.capMs)
      await sleep(delay)
      attempt++
    }
  }
}
```

Called as `withRetry(() => octokit.request(...), { baseDelayMs: 500,
multiplier: 2, capMs: 8000, maxRetries: 3 })` per each page-fetch call
inside `Collector.collectRuns`. `isRetryable(err)` classifies 429/
transient-network errors as retryable and 401/403/404 as not (BR2) —
the non-retryable path throws immediately on the first attempt, matching
BR2's "fail fast, no retry" rule.

**No circuit breaker (Q1 declined option B):** a circuit breaker's
open/half-open/closed state machine exists to protect a system from
repeatedly calling a struggling *shared* dependency across many
concurrent callers. This tool has exactly one caller (the single CLI
invocation) making sequential calls to one API — there is no fleet of
callers to protect the API from, and no benefit to tracking failure-rate
state across calls within a single short-lived process invocation that
either succeeds or exits.

## Health checks

Not applicable — there is no long-running process to health-check
(`services.md`'s Lifecycle: start, run one command, exit).

## Failover / replication

Not applicable — single local DuckDB file, no distributed storage, no
replica to fail over to. `requirements.md`'s Out-of-Scope section already
excludes multi-repository/shared-database scenarios.

## Storage failure handling (design realization of BR17)

`WorkflowRunRepository.findExistingRunIds`/`saveRuns` failures propagate
as `Result<_, StorageError>` (per `component-methods.md`, unchanged) and
are surfaced by `Collector` as `CollectError`'s `StorageError` variant
(BR17, `domain-entities.md`'s extension) — no retry is attempted for
storage failures (retry scope is API-call-only per BR2); `CliRunner`
maps this directly to the storage-error exit code (`project.md`'s
error-mapping convention) with a message naming the failure category
(e.g. "database file locked or inaccessible") without leaking internal
DuckDB error internals verbatim, consistent with `security-design.md`'s
fixed-message-template pattern.

## Backup strategy

Not applicable at this scope — no automated backup of the local DuckDB
file is designed; the file is user-owned and under the user's own
backup/version-control discipline, consistent with this being a local
developer tool rather than a service with data-durability SLAs.

## Review

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: READY**

Adversarial re-derivation of the `withRetry` loop (lines 15–30) against
`reliability-requirements.md`'s fixed constants (500ms base, 2x
multiplier, 8s cap, 3 retries = 4 total attempts):

- **Attempt count traced by hand, no off-by-one found.** With
  `maxRetries: 3` and `attempt` starting at 0: call 1 (`attempt=0`)
  fails → `0 >= 3` is false → delay computed, `attempt` becomes 1. Call
  2 (`attempt=1`) fails → `1 >= 3` false → `attempt` becomes 2. Call 3
  (`attempt=2`) fails → `2 >= 3` false → `attempt` becomes 3. Call 4
  (`attempt=3`) fails → `3 >= 3` is true → rethrows. That is exactly 4
  total `fn()` calls (1 initial + 3 retries) and exactly 3 delays,
  matching `reliability-requirements.md`'s fixed count precisely — the
  guard condition does not off-by-one in either direction.
- **Delay sequence verified.** `Math.min(baseDelayMs * multiplier **
  attempt, capMs)` evaluated at the three retry points (`attempt` = 0,
  1, 2 respectively, since `attempt` is incremented only after the delay
  is computed) gives 500×2⁰=500ms, 500×2¹=1000ms, 500×2²=2000ms — matching
  the 500ms/1s/2s sequence `reliability-requirements.md` specifies, and
  all three stay under the 8s cap as that document's own "Cap note"
  states.
- **Non-retryable path.** `!isRetryable(err)` short-circuits the `||`
  before the attempt-count check, so a 401/403/404 on the very first
  call throws immediately with zero delay — matches BR2's "fail fast, no
  retry" and the prose directly above the code sample.

Cross-referenced the `StorageError` claim: `domain-entities.md`'s
`CollectError` union (`AuthError | RetryExhaustedError | UsageError |
StorageError`) does define `StorageError` as the fourth variant, and
this document's "Storage failure handling" section, `security-design.md`
(line 22), and `logical-components.md`'s component table all cite it
consistently — no dangling reference.

Internal consistency check: `logical-components.md`'s "single failure
domain" position (Q3 = A — the whole process is one blast radius, no
per-component isolation) agrees with this document's treatment of both
storage failures (propagate to `CliRunner` via `CollectError`'s
`StorageError` variant, mapped to a storage-error exit code) and API
failures (propagate via `AuthError`/`RetryExhaustedError` after
`withRetry` exhausts or fails fast) — both failure classes exit the
same single process through the same `CliRunner` boundary, with no
component-local recovery attempted anywhere in either document.

**Two non-blocking observations, not grounds for NOT-READY:**

1. `performance-design.md` attributes the DuckDB embedded-engine choice
   to "`tech-stack-decisions.md`'s (application-design) level" — but the
   `tech-stack-decisions.md` in this unit's record tree is itself an
   `nfr-requirements`-stage artifact (it opens "Source:
   `nfr-requirements-questions.md` Q7"), and the DuckDB choice it
   restates traces further back to `practices-discovery`/`team.md`, not
   to an `application-design` artifact. The parenthetical mislabels
   which stage/layer actually fixed the decision. Traceability nit only;
   the substantive claim (no new performance design needed) is
   unaffected.
2. `nfr-design-questions.md` Q1's proposed helper signature names the
   retry-count option `maxAttempts`; the code sample and its call site
   in this document use `maxRetries` instead. Cosmetic naming drift
   between the approved question text and the realized code — the
   semantics (3 retries, 4 total attempts) are identical either way, so
   this does not change behavior, but a developer diffing the Q&A
   against the design could reasonably ask which name is authoritative.

No invented scope beyond the three approved answers (Q1/Q2/Q3 all = A)
was found across the five artifacts: no circuit breaker, no output
scrubber, and no per-component failure isolation were introduced, all
consistent with the declined options B in each question.
