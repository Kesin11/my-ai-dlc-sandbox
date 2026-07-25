**Collaborator:** aidlc-quality-agent

## Contribution

Reviewed `personas.md`, `stories.md`, and `user-stories-questions.md` against
`requirements-analysis/requirements.md` and the affirmed
`practices-discovery/team-practices.md` (Minimal test strategy, 3-tier test
boundary: mocked GitHub API / real embedded DuckDB / normalized snapshot
reports). Focus: are the Given/When/Then acceptance criteria concrete and
verifiable as written, do they map cleanly onto the 3-tier boundary, and is
any needed edge-case AC missing.

### Story-by-story testability assessment

**US1 — Collect workflow run data**
- AC1 (fetch + persist all six fields) and AC2 (incremental, no
  duplicate/overwrite) are concrete and map directly to the mocked-HTTP /
  real-DuckDB boundary — both verifiable with a fixed fixture and a row-count
  assertion.
- AC3 ("fails fast with a clear auth error message") is testable on the
  *fail-fast* behavior and the *category* (auth error), but "clear" is not a
  verifiable predicate. Recommend the test asserts on exit code/error
  category (per US5's exit-code convention) and existence of a
  human-readable string, not on exact wording — otherwise this AC invites a
  brittle string-match test.
- **Missing edge case**: no AC covers pagination. NFR1 explicitly targets
  "hundreds to a few thousand workflow runs," which for the GitHub Actions
  runs API means multiple pages per collection. A collector that only
  handles a single page would still pass every current AC. Recommend adding
  an AC such as: "Given a repository with more workflow runs than fit in one
  API page, when I run collect, then all pages are fetched and all runs are
  persisted" — this is cheaply testable at the HTTP-mock boundary (`nock`
  returning a `Link`/paginated sequence) and is a natural Nyquist "one test
  per requirement" candidate for FR1.1.

**US2 — Resilient collection under API/network hiccups**
- AC1 (retry up to 3x, exponential backoff, then fail) and AC2
  (401/403/404 fail immediately, no retry) are both concrete and
  independently testable via HTTP-mock fault injection, consistent with the
  team's mocked-API tier.
- **Missing edge case**: AC1 only describes the *eventual-failure* path
  (retries exhausted). There is no AC for the *eventual-success* path — a
  transient error on attempt 1 followed by a success on attempt 2, where
  collection should complete normally rather than being flagged as
  degraded. Since "retry" without a recovery-path test could pass with an
  implementation that retries but then discards/mishandles the eventually-
  successful response, recommend adding: "Given a transient error on the
  first attempt followed by a successful response on retry, when collection
  completes, then the run data from the successful attempt is persisted
  normally."

**US3 — View an HTML report of CI health**
- AC1 (HTML summarizing the four metrics), AC2 (no API call during report
  generation, testable with network mocked-to-fail), and AC3 (empty-store
  message) are all concrete and verifiable, and AC2 in particular is a good
  example of an observable, non-implementation-coupled AC.
- The INVEST note references "snapshot tests with normalized
  non-deterministic content" but no AC states this as a requirement of the
  *output itself*. **Missing edge case**: no AC addresses tie-breaking /
  ordering determinism (e.g. two runs with identical duration or timestamp)
  or the single-run / all-cancelled-runs case (denominator-zero risk in a
  success-rate calculation). Recommend adding an AC covering deterministic
  ordering (needed for snapshot stability per the team's own 3-tier
  strategy) and a boundary case for repositories with too little data to
  compute a rate (e.g. zero completed runs, or all-cancelled).

**US4 — Export a machine-readable JSON report**
- AC1 (JSON with same metrics as HTML) and AC2 (one format's failure does
  not silently skip the other) are testable, but AC1's "same underlying
  metrics" is not concrete enough to write a stable snapshot/schema test
  against — two implementations could legally produce differently-shaped
  JSON and both satisfy this AC. This is a testability gap worth flagging
  now even though exact schema is properly an Application/Functional Design
  concern: recommend the AC be tightened at minimum to name the top-level
  fields expected (duration trend series, success/failure counts, re-run
  counts, trigger-type breakdown) so QA has a concrete snapshot fixture to
  write against rather than inventing one.

**US5 — Simple, predictable CLI interface**
- AC1 and AC2 (argument acceptance, command isolation) are concrete.
- AC3 (distinct exit code per failure category) is testable in the sense
  that categories can be asserted as distinct, even before exact numeric
  codes are fixed.
- **Missing edge case**: no AC covers the CLI's own usage-error path
  directly (e.g. missing/malformed repository argument, unknown command).
  AC3 mentions "usage" as one of four categories but there is no
  Given/When/Then that actually exercises it — every current AC exercises
  the happy path of argument acceptance, not the rejection path. Recommend
  adding: "Given the CLI is invoked without a required repository argument
  (or with an unrecognized command), when it runs, then it exits with the
  usage-error exit code and a message indicating correct usage, without
  attempting any API or storage operation."

**US6 — Trustworthy credential handling**
- Both ACs (env-var-only sourcing, log redaction) are concrete and
  independently verifiable — a static-scan test plus a runtime log-capture
  test. No gaps identified here.

### Alignment with Minimal test strategy / 3-tier boundary

The stories map cleanly onto the three declared tiers: US1/US2 to the
mocked-HTTP collector tier, US3/US4 to the snapshot-tested report tier, and
the store tier (real embedded DuckDB) is implicitly exercised by US1's AC2
(incremental persistence) without a dedicated story of its own, which is
appropriate at the Minimal/Nyquist depth (one test per requirement plus a
happy-path floor, not a dedicated story per layer).

One cross-document consistency note, not a story defect: `team-practices.md`
states the Minimal test strategy is "unit tests only" (Testing Posture
section) while its own Walking Skeleton section mandates an end-to-end smoke
test spanning all three integration boundaries for Bolt 1. This is not a
contradiction to fix in `stories.md` — the skeleton test is a one-off
scaffolding artifact, not part of the ongoing per-story test floor — but the
build-and-test stage should not read "unit tests only" as excluding that
already-affirmed skeleton test.

## Positions

AGREE: US1, US2, US3, US5's exit-code framing, and US6 are all built on
Given/When/Then criteria that are concrete enough to become executable test
cases without further interpretation, and each maps to exactly one of the
affirmed 3-tier test boundaries — no changes needed to the underlying story
structure or MoSCoW priorities.

OBJECT: US1 is missing a pagination-handling acceptance criterion — as
written, a collector that only fetches the first page of results would
satisfy every current AC despite NFR1's "hundreds to a few thousand runs"
scale target. Add an explicit multi-page AC before this story is considered
test-ready.

OBJECT: US2 covers only the exhausted-retries failure path, not the
retry-then-succeed recovery path. Without an AC for eventual success after a
transient failure, an implementation that retries correctly but mishandles
the eventually-successful response would pass all current acceptance
criteria. Add a recovery-path AC.

OBJECT: US5 asserts a "usage" exit-code category exists but has no
Given/When/Then that actually exercises a usage error (missing/malformed
argument, unknown command). Add a dedicated AC for this path so the
category isn't tested by inference only.

OBJECT: US3 has no acceptance criterion for output determinism (tie-
breaking/ordering) or for the zero/near-zero-data boundary case (e.g. all
runs cancelled, success-rate denominator risk), despite the story's own
INVEST note depending on "normalized non-deterministic content" for
snapshot stability. Add at least one boundary-case AC here.

OBJECT: US4's "same underlying metrics" phrasing in AC1 is not concrete
enough to anchor a stable JSON snapshot/schema test — recommend naming the
expected top-level fields explicitly (even if exact schema is finalized
later in Application/Functional Design) so a QA fixture can be written
without guessing.
