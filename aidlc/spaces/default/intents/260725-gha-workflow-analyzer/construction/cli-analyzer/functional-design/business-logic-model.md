# Business Logic Model — Unit: cli-analyzer

> Source: `functional-design-questions.md`. Consumes `domain-entities.md`,
> `business-rules.md`, `application-design/{component-methods,components}.md`,
> `inception/units-generation/unit-of-work.md` (both workflows below
> follow its fixed internal build order — `WorkflowRunRepository` calls
> are the first thing each workflow depends on).

## Workflow 1: Collection (`collect` command)

```
CliRunner.run(argv)
  → parse argv (commander); validate --repo (BR15)
    ├─ invalid → ExitCode.Usage, STOP
    └─ valid → handleCollect(repo)
         → Collector.collectRuns(repo, { onProgress })
             1. WorkflowRunRepository.findExistingRunIds(repo)  → existingIds: Set<number>
                 err? → return Err(StorageError), STOP (BR17 — aborts before
                        any page is fetched; no dedup state was ever built)
             2. loop: fetch next GitHub API page
                 a. for each run in page:
                      if run.id ∈ existingIds → skip (BR1)
                      else → append to newRuns[], extract workflowName (domain-entities.md)
                 b. onProgress({ page, runningCount: newRuns.length })
                 c. on 429/transient error → retry (≤3, exp. backoff, BR2)
                 d. on 401/403/404 → return Err(AuthError), STOP (BR2, no retry)
                 e. continue until GitHub reports no further pages (BR3)
             3. WorkflowRunRepository.saveRuns(newRuns)  — single transaction (BR5)
                 err? → return Err(StorageError), STOP (BR17 — the fetched
                        page's `newRuns` is discarded, never partially
                        persisted, per BR5's transactional guarantee)
             4. return Ok({ runCount: newRuns.length, dbPath })
         → on Ok: print "Collected N runs. Wrote to <dbPath>"
         → on Err: map CollectError variant → ExitCode (BR2/BR15's usage
           case is pre-empted before this point; here it's Auth / Retry-
           Exhausted / Storage error codes — CollectError's four variants
           per domain-entities.md's extension, BR17)
```

**Decision points:**
- Retryable vs. fail-fast classification (BR2) is the only branch inside
  the page-fetch loop that can abort collection early without persisting
  a partial page (BR5 ensures the abort never leaves a half-written page).
- The `existingIds` set is computed once, before the first page fetch —
  not re-queried per page — since no other process writes to this
  repo's data concurrently (single-user, single-invocation lifecycle,
  per `services.md`).

## Workflow 2: Reporting (`report` command)

```
CliRunner.run(argv)
  → parse argv; validate --repo (BR15)
    ├─ invalid → ExitCode.Usage, STOP
    └─ valid → handleReport(repo)
         → Reporter.generateReports(repo)
             1. WorkflowRunRepository.queryRunsByRepo(repo) → runs: WorkflowRun[]
             2. if runs.length === 0 → return Err(EmptyStoreError)  (BR7), STOP
                (the other fixed variant, UsageError, is pre-empted by
                CliRunner's own argument validation at BR15 before
                handleReport is ever called — generateReports itself never
                originates a UsageError)
             3. compute aggregates (all four, independent of each other):
                 a. DailyDurationPoint[] — group runs by (date, workflowName),
                    mean(durationMs) per group (BR13, Q1=D)
                 b. ConclusionBreakdown — count success/failure/cancelled,
                    divide each by runs.length; BR8's 0%-not-N/A rule
                    applies per bucket (BR10, Q2=A)
                 c. ReRunFrequency — count(reRunCount > 0) / runs.length
                    (BR11, Q3=A — single definition only)
                 d. TriggerBreakdown — count runs per fixed trigger bucket,
                    unmatched values collapse to `other` (BR12, Q4=A)
             4. independently attempt:
                 a. writeHtmlReport(aggregates) → Result<{path}, HtmlWriteError>
                 b. writeJsonReport(runs, aggregates) → Result<{path}, JsonWriteError>
             5. return Ok({ html: <result from 4a>, json: <result from 4b> })
         → CliRunner inspects outcome.html and outcome.json independently (BR9):
             - print path or error message for each
             - ExitCode = ReportError if either is Err, else Success (BR16)
```

**Decision points:**
- Step 2's empty-store check happens before step 3's aggregate
  computation — no aggregate is ever computed against zero rows (BR7
  fully pre-empts BR8's zero-bucket case; BR8 only applies within a
  non-empty report).
- Steps 3a–3d are independent, pure computations over the same `runs`
  array — no ordering dependency between them, and a bug in one
  aggregate's computation cannot corrupt another's (each reads
  `WorkflowRun[]` read-only).
- Step 4's two writes are independent I/O operations; neither is skipped
  based on the other's outcome (BR9).

## Edge Cases (explicitly modeled)

| Case | Handling |
|------|----------|
| First-ever `collect` for a repo (empty `existingIds`) | All fetched runs are new; no run skipped (domain-entities.md's WorkflowRun invariants hold from row 1) |
| `collect` re-run with nothing new on GitHub | `newRuns` ends up empty; `saveRuns([])` is a no-op transaction; `runCount: 0` printed — not an error |
| A run with zero jobs (failed before any job started) | `jobs: []` is valid (domain-entities.md); duration aggregates use `durationMs` (run-level), not job-level, so this does not break BR13 |
| All runs `cancelled`, none `success`/`failure` | BR7 does not trigger (rows exist); BR8 renders `successPct: 0%`, `failurePct: 0%`, `cancelledPct: 100%` — no divide-by-zero, since the denominator is `runs.length > 0` |
| A repo with only one distinct `workflowName` | `DailyDurationPoint[]` has exactly one series — BR13's per-workflow grouping degenerates gracefully to a single-series chart, not a special case |
| GitHub returns a run whose event type isn't `push`/`pull_request`/`schedule` (e.g. `workflow_dispatch`) | Classified as `other` per BR12/Q4=A — no crash, no new bucket invented |

## Revision Notes (addressing iteration-1 NOT-READY)

Per `aidlc-architecture-reviewer-agent`'s iteration-1 verdict, the
following fixes were applied:

1. Extended `CollectError` with a `StorageError` variant
   (`domain-entities.md`), added BR17 (`business-rules.md`) covering a
   `findExistingRunIds`/`saveRuns` failure during `collect`, and modeled
   both `Err` branches explicitly in Workflow 1's diagram above,
   replacing the incorrect "Storage error codes" phrase (there is no such
   fixed variant — `CollectError` is now Auth/RetryExhausted/Usage/
   Storage, four variants, per the extension).
2. Added explicit references to `unit-of-work.md` (internal build order)
   and `unit-of-work-story-map.md` (US implementation order) in this
   file's and `business-rules.md`'s header blocks and `domain-entities.md`'s
   header, plus a one-sentence Workflow 2 note on `Reporter`'s
   pre-empted `UsageError` variant (non-blocking observation).

## Review

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: READY**

Iteration 1 returned NOT-READY on two findings: (1) Workflow 1's diagram
asserted a non-existent "Storage" `CollectError` variant and never
modeled the `Err` branches of `findExistingRunIds`/`saveRuns`
(`Result<_, StorageError>` per `component-methods.md` lines 103/109); (2)
neither `unit-of-work.md` nor `unit-of-work-story-map.md` was referenced
anywhere despite both being declared consumed inputs for this stage.

Both fixes were re-verified against the actual current text of all three
artifacts and against the cited upstream sources, not just the revision
notes:

1. **`CollectError` extension — RESOLVED, no new conflict found.**
   `domain-entities.md`'s "CollectError (extended)" section correctly
   quotes `component-methods.md`'s fixed union (`AuthError |
   RetryExhaustedError | UsageError`, confirmed at the cited lines) and
   adds `StorageError` as a fourth member without touching
   `collectRuns`'s signature (`Promise<Result<CollectSummary,
   CollectError>>` unchanged) — a pure type-shape widening, matching how
   the `workflowName` extension (Q1) was already handled. BR17
   (`business-rules.md`) states both failure points explicitly and is
   internally consistent with BR2 (storage failures are never retried —
   BR2's retry scope is API-call-only) and BR5 (a `saveRuns` failure
   discards the in-memory page rather than partially persisting it,
   which is what BR5's transactional guarantee requires). Workflow 1's
   diagram now shows an explicit `err? → return Err(StorageError), STOP`
   branch after both `findExistingRunIds` and `saveRuns`, each annotated
   with the matching BR17 rationale (no dedup state built vs. fetched
   page discarded), and the trailing prose correctly enumerates
   `CollectError`'s four variants instead of the old "Storage error
   codes" phrase. Traced end to end: parse → dispatch → both new `Err`
   branches → exit-code mapping — no gap remains in the happy path or
   either new error path.
2. **Missing `unit-of-work.md`/`unit-of-work-story-map.md` references —
   RESOLVED with substantive content, not bare citations.**
   `business-logic-model.md`'s and `domain-entities.md`'s headers now
   state the internal build order (`WorkflowRunRepository` →
   `Collector`/`Reporter` → `CliRunner`) — this was checked against
   `unit-of-work.md`'s "Implementation notes and constraints" section
   and matches it exactly, including that `WorkflowRun` is owned by
   `WorkflowRunRepository` and read-only elsewhere. `business-rules.md`'s
   header states the US implementation order (US5 → US1 → US2, and
   US3 → US4, with US6 as a cross-cutting constraint on US1) — checked
   against `unit-of-work-story-map.md`'s "Story implementation order"
   section and matches it exactly, including that document's own flagged
   US3-dependency discrepancy resolution. Both files are now referenced
   with content a developer would actually use (ordering constraints),
   closing the original gap.

**New-issue scan (post-fix):** No new inconsistency found. The
`StorageError` addition does not collide with `Reporter`'s separate
`EmptyStoreError | UsageError` union (a different method's error type,
untouched). The non-blocking Workflow 2 note on `Reporter`'s pre-empted
`UsageError` variant is accurate against `component-methods.md`'s fixed
`generateReports` signature. `services.md`'s communication-contracts
table still shows the pre-fix `ReportSummary`/`ReportError` shape for
`Reporter` (superseded by `components.md`'s own iteration-2 fix), but
that staleness lives in an already-`READY` inception artifact outside
this stage's `consumes:` set and is not something this stage's artifacts
assert incorrectly — not a blocker here. No regression found elsewhere
in `domain-entities.md`, `business-rules.md`, or
`business-logic-model.md`'s unedited sections (edge-case table, decision
points, aggregation types all remain mutually consistent).

No follow-up required before NFR Requirements.
