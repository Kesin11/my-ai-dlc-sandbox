# Reliability Requirements — Unit: cli-analyzer

> Source: `nfr-requirements-questions.md` Q1, Q5, Q6. Consumes
> `inception/requirements-analysis/requirements.md` (NFR3),
> `construction/cli-analyzer/functional-design/business-rules.md`
> (BR2, BR5, BR17).

## Retry/backoff constants (Q1 = A — resolves NFR3's deferred item)

`requirements.md`'s NFR3 fixed the retry count (3) and the fail-fast set
(401/403/404, no retry) but explicitly deferred the exact backoff shape.
This stage fixes it:

- **Base delay:** 500ms
- **Multiplier:** 2x per attempt
- **Cap:** 8s
- **Sequence:** attempt 1 fails → wait 500ms → attempt 2 fails → wait 1s
  → attempt 3 fails → wait 2s → attempt 4 (final, per NFR3's "retried up
  to 3 times" — read as 1 initial call + 3 retries = 4 total attempts;
  BR2's parallel phrasing, "up to 3 attempts with exponential backoff,"
  is explicitly resolved the same way here, since BR2 ties itself to
  NFR3 parenthetically and NFR3's "retried … 3 times" is the more precise
  source — this document fixes the total-attempt count at 4, not 3) → if
  still failing, return `Err(RetryExhaustedError)` per
  `component-methods.md`'s `CollectError` union.
- Applies only to 429/transient network errors (BR2) — 401/403/404 never
  reach this backoff sequence at all (fail fast, no retry, no wait).
- **Cap note:** the stated 8s cap does not bind at this fixed 3-retry
  count — the three actual delays (500ms, 1s, 2s) never reach it. The cap
  is a forward-looking bound only, carried in case NFR3's retry count is
  ever revised upward; a fault-injection test at the current retry count
  should assert the three concrete delays (500ms/1s/2s) and the total
  attempt count (4), not the cap, since the cap is not exercised by this
  specification as written.

This closes the gap the requirements review (`requirements.md`'s Review
section) flagged: "the exact retry/backoff constants above are a
starting bound... later NFR Requirements/NFR Design stages may refine
them" — the base delay and multiplier are now concrete and directly
testable; the cap is fixed as a value but is currently inert (see the
Cap note above), which this document states explicitly rather than
implying all three constants are equally load-bearing today.

## Availability / SLO (Q5 = A — no SLO)

No availability SLO is set. There is no running service to have uptime
against — reliability for this local CLI tool is fully expressed by:
- NFR3 / the retry constants above (transient-failure resilience)
- BR5 (`business-rules.md`): transactional writes — no partial-page
  persistence
- BR17 (`business-rules.md`): explicit `StorageError` propagation on
  `findExistingRunIds`/`saveRuns` failure, rather than a silent hang or
  crash

No new data-durability requirement (e.g. surviving a mid-write process
kill) is added beyond BR5's existing transactional guarantee — DuckDB's
transaction mechanism is trusted to provide this at the storage-engine
level; this stage does not impose an additional application-level
durability requirement on top of it.

## Observability (Q6 = B — add `--verbose`/`--debug` flag)

Unlike Q5, this stage DOES add one new requirement: a `--verbose`/
`--debug` CLI flag for troubleshooting collection issues (retry
attempts, page-by-page progress detail beyond the standard `onProgress`
summary line). This extends `CliRunner`'s argument surface
(`application-design/component-methods.md`'s `run(argv: string[])`
signature is unchanged — this is a new optional flag within the existing
`argv` parsing, not a signature change, the same type-shape-only
extension pattern used in `functional-design`'s `WorkflowRun`/
`CollectError` extensions).

**Requirement:** When `--verbose` or `--debug` is passed, the CLI prints
additional diagnostic output during `collect` (each retry attempt with
its wait duration; each page's raw run count before dedup filtering) to
stderr, so it does not interfere with any stdout-piped output. Default
(flag absent) behavior is unchanged from `functional-design`'s existing
`onProgress` line.

## Review

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: READY**

Iteration-2 re-check of the three prior findings, verified against
current file text and cross-referenced sources (`business-rules.md`
BR2, `requirements.md` NFR3, `application-design/services.md`):

1. **CONFIRMED (iteration 1) — now resolved.** The new "Cap note"
   (lines 28-34) states the 8s cap cannot bind at the fixed 3-retry
   count and is arithmetically verified here: base 500ms doubling
   3 times gives delays 500ms/1s/2s (next would be 4s, still under
   8s) — the cap is genuinely never reached, matching the note's
   claim. The note also correctly redirects fault-injection tests to
   assert the three concrete delays and the 4-attempt total instead of
   the inert cap. This is a substantive fix, not just added words: the
   document no longer implies all three constants (base, multiplier,
   cap) are equally load-bearing/testable today.
2. **PLAUSIBLE (iteration 1) — now resolved.** The document states
   explicitly (lines 17-25) that BR2's "up to 3 attempts" and NFR3's
   "retried up to 3 times" are read as the same 3-*retry* count,
   yielding 4 total attempts (1 initial + 3 retries), and gives the
   reasoning (BR2 ties itself to NFR3 parenthetically; NFR3 is treated
   as the more precise source). Checked against `business-rules.md`
   BR2 ("up to 3 attempts... NFR3's testable bound") and `requirements.md`
   NFR3 ("retried up to 3 times") directly — both sources are
   consistent with a 3-retry reading, so the resolution is sound and,
   more importantly, is now a stated decision rather than a silent
   assumption.
3. **Non-blocking (iteration 1) — resolved.** `scalability-requirements.md`
   now distinguishes its own Q4 decision from `services.md`'s position,
   and the added text ("`services.md` does not declare this permanently
   out of scope — it explicitly points the question forward...") matches
   `services.md`'s actual wording ("if this ever matters it belongs in a
   later NFR Requirements/NFR Design pass, not invented here"). Accurate
   citation.

No new issues found in `performance-requirements.md`, `security-requirements.md`,
or `tech-stack-decisions.md` on this pass; their cross-references to
`reliability-requirements.md`'s constants (500ms/2x/8s/3 retries) and to
`business-rules.md`/`requirements.md` remain consistent with the text
reviewed here.
