# User Stories

> Draft (Round 0, lead: aidlc-product-agent). Breakdown: feature-based
> (Q2 = B). Source: `requirements-analysis/requirements.md`,
> `personas.md`. All stories are for the single "CI Maintainer" persona.

## US1 — Collect workflow run data (Must Have)

**As a** CI Maintainer,
**I want** to run a CLI command that fetches GitHub Actions workflow run
data for my repository and stores it locally,
**so that** I build up a history I can analyze later without re-querying
GitHub every time.

**Acceptance Criteria:**
- Given a valid `GITHUB_TOKEN` environment variable and a target
  owner/repo, when I run the collect command, then workflow run data
  (duration, per-job/per-step duration, conclusion, re-run count, trigger
  type) for that repository is fetched and persisted to the local DuckDB
  store (traces to FR1.1–FR1.4).
- Given the store already has some runs collected, when I run collect
  again, then only runs not already present are fetched and added — no
  duplicate or overwritten rows (traces to FR1.5, FR2.2).
- Given an invalid or missing token, when I run collect, then the command
  fails fast with a clear auth error message (traces to NFR3).
- Given this is the first collection ever for this repository (empty
  DuckDB store), when I run collect, then all available runs are fetched
  and stored without requiring any special first-run flag (folded in from
  developer-agent contribution — makes the empty-store case explicit
  rather than implicit).
- Given the repository has more workflow runs than fit in a single GitHub
  API page, when I run collect, then the CLI paginates through all
  available pages rather than silently stopping at the first page
  (folded in from quality-agent contribution — closes a gap against
  NFR1's "hundreds to a few thousand runs" scale target).
- Given a collection run is in progress, when it processes multiple pages
  of data, then the CLI prints incremental progress (e.g. a running count
  of runs collected) rather than appearing to hang (folded in from
  design-agent contribution).
- Given collection completes, when the command finishes, then the CLI
  prints the path to the DuckDB file it wrote to (folded in from
  design-agent contribution — closes an output-discoverability gap).

**Priority:** Must Have
**Dependencies:** US5 (requires the CLI command surface to exist)
**INVEST notes:** Independently testable via a mocked GitHub API (per
`team-practices.md`'s 3-tier test strategy); small enough to implement and
verify as one vertical slice from CLI arg to DuckDB row.

---

## US2 — Resilient collection under API/network hiccups (Should Have)

**As a** CI Maintainer,
**I want** transient GitHub API failures during collection to be retried
automatically,
**so that** a flaky network or a brief rate-limit doesn't force me to
re-run the whole collection by hand.

**Acceptance Criteria:**
- Given a rate-limit (429) or transient network error during collection,
  when the CLI encounters it, then it retries up to 3 times with
  exponential backoff before failing (traces to NFR3).
- Given a non-transient error (401/403/404), when the CLI encounters it,
  then it fails immediately without retrying, with a clear message
  (traces to NFR3).
- Given a rate-limit or transient error occurs but a subsequent retry
  succeeds, when collection continues, then the run completes normally
  with no partial/corrupted data from the failed attempt (folded in from
  quality-agent contribution — covers the retry-then-succeed path, not
  just retries-exhausted).

**Priority:** Should Have
**Dependencies:** US1
**INVEST notes:** Small, independently testable via HTTP-mock fault
injection; separable from the happy-path collection story.

---

## US3 — View an HTML report of CI health (Must Have)

**As a** CI Maintainer,
**I want** to generate a human-readable HTML report from the data I've
already collected,
**so that** I can visually spot duration trends, failure rates, and
trigger-type breakdowns without querying DuckDB by hand.

**Acceptance Criteria:**
- Given previously-collected data exists in the DuckDB store, when I run
  the report command, then an HTML file is generated summarizing run
  duration trends, success/failure rate, re-run frequency, and a
  trigger-type breakdown (traces to FR3.1).
- Given the report command runs, when it executes, then no GitHub API
  call is made — the report is built entirely from already-stored data
  (traces to FR2.3, FR3.3).
- Given no data has been collected yet for this repository, when I run
  the report command, then I get a clear message telling me to run
  collect first, not an empty or broken report (traces to FR3.5).
- Given the same collected data is used to generate a report twice, when
  I diff the two outputs, then they are byte-identical except for an
  explicitly-injectable timestamp field — row ordering and any other
  iteration-dependent content is deterministic (folded in from
  quality-agent contribution — anchors the snapshot-test strategy named
  in NFR4/team-practices.md).
- Given all collected runs for the report period are cancelled (no
  successes or failures), when the report is generated, then it renders
  a valid report showing 0% success/failure rather than dividing by zero
  or erroring (folded in from quality-agent contribution — zero/near-zero
  data boundary case).
- Given the report finishes generating, when the command exits, then it
  prints the output file path(s) it wrote (folded in from design-agent
  contribution — same output-discoverability gap as US1).

**Priority:** Must Have
**Dependencies:** US1
**INVEST notes:** Testable via snapshot tests with normalized
non-deterministic content (per `team-practices.md`); independently
valuable even before US4 (JSON) exists.

---

## US4 — Export a machine-readable JSON report (Should Have)

**As a** CI Maintainer,
**I want** a JSON export of the same collected data,
**so that** I can feed it into another tool or script (e.g. a custom
dashboard, a spreadsheet, an alerting rule) without re-implementing the
GitHub API integration myself.

**Acceptance Criteria:**
- Given previously-collected data exists, when I run the report command
  (or an equivalent flag), then a JSON file is generated containing the
  same underlying metrics as the HTML report (traces to FR3.2).
- Given both HTML and JSON generation are requested, when one format
  fails to write (e.g. disk full), then the other format's generation is
  not silently skipped as a result (traces to NFR3).
- Given the JSON report is generated, when I inspect it, then it contains
  explicitly-named top-level fields — at minimum `runs` (per-run records
  with duration/conclusion/trigger/re-run-count), `summary`
  (aggregate success/failure rate, average duration), and
  `generatedAt` (folded in from quality-agent contribution — replaces the
  vague "same underlying metrics" phrasing with a stable, testable shape).

**Priority:** Should Have
**Dependencies:** US3 (shares the same underlying report data model)
**INVEST notes:** Small, additive on top of US3's data assembly; testable
independently via its own snapshot fixture.

---

## US5 — Simple, predictable CLI interface (Must Have)

**As a** CI Maintainer,
**I want** clear, separate commands for collecting data and generating
reports, with predictable exit codes,
**so that** I can script the tool reliably (e.g. in a Makefile or a
personal shell alias) and understand failures without reading source
code.

**Acceptance Criteria:**
- Given the CLI is invoked, when I specify the target repository, then
  it is accepted as an argument or option (traces to FR4.1).
- Given I want to only collect or only report, when I invoke the
  respective command, then only that operation runs (traces to FR4.2).
- Given a failure occurs, when the CLI exits, then it uses a distinct
  exit code per failure category (usage / API / storage / report
  generation), so scripted callers can branch on it (traces to
  `team-practices.md`'s CLI exit-code convention).
- Given a required argument (e.g. target repository) is missing or
  malformed, when I invoke the CLI, then it exits with the usage-error
  exit code and a message describing the correct invocation, without
  attempting any API call or DuckDB access (folded in from quality-agent
  contribution — exercises the previously-untested "usage" exit-code
  category).

**Priority:** Must Have
**Dependencies:** None (foundational — US1 and US3 depend on this
existing; folded in from developer-agent contribution, correcting the
original "alongside US1" phrasing which understated that US1/US3 require
US5's command surface to exist first)
**INVEST notes:** Testable via CLI-argument unit tests; independent of the
underlying collection/report logic.

---

## US6 — Trustworthy credential handling (Must Have)

**As a** CI Maintainer,
**I want** confidence that my GitHub token is never persisted, logged, or
committed anywhere by this tool,
**so that** I can safely use my personal/org PAT without creating a
security incident.

**Acceptance Criteria:**
- Given the tool needs a GitHub token, when it looks for one, then it
  reads it only from an environment variable — never from a config file,
  CLI argument, or hardcoded value (traces to FR1.2, NFR2, and the
  Mandated rule in `discovered-rules.md`).
- Given the tool logs its own activity (errors, verbose output), when a
  token would appear in that output, then it is redacted or never
  logged.

**Priority:** Must Have
**Dependencies:** Cross-cutting requirement applied to US1's implementation
(not a sequencing dependency — corrected per developer-agent contribution,
which flagged the original "Dependencies: None (cross-cutting...)" phrasing
as self-contradictory and liable to mislead Delivery Planning's Bolt
sequencing)
**INVEST notes:** Testable via a static check (no hardcoded token
patterns) plus a runtime test asserting redaction in log output; small
and independent of the collection logic itself.

## Story Dependency Summary

```
US5 (CLI interface) ──┬── US1 (collect) ──┬── US2 (resilient collection)
                       └── US3 (HTML report) ── US4 (JSON report)
US6 (credential handling) — cross-cutting constraint applied to US1's implementation
```

## MoSCoW Summary

| Priority | Stories |
|----------|---------|
| Must Have | US1, US3, US5, US6 |
| Should Have | US2, US4 |
| Could Have | (none identified at this depth) |
| Won't Have | (none — see requirements.md Out of Scope for excluded scenarios entirely) |

*(The formal MVP boundary is decided at Delivery Planning; these
priorities inform, not replace, that decision.)*

## Carried-Forward Note (non-blocking)

design-agent flagged that the HTML report's information architecture
(section order, hierarchy, single-page vs. multi-section layout) is not
yet specified anywhere. This is intentionally left to Refined Mockups
rather than resolved here — noted so that stage doesn't have to
rediscover the gap.

## Review

**Reviewer:** aidlc-product-lead-agent

**Verdict: READY**

Adversarial pass against `requirements.md`, `personas.md`,
`user-stories-questions.md`, `user-stories-assessment.md`, and all three
`contributions/*.md` files. I set out to find invented scope, untestable
acceptance criteria, broken INVEST compliance, a wrong dependency graph,
or contributions that were only cosmetically acknowledged. Findings below;
none rise to blocking.

### Traceability (checked, no invented scope)

Every FR/NFR maps to at least one story and no story introduces a
capability requirements.md doesn't ask for:
- FR1.1–1.5 → US1 (AC1, AC2, AC4, AC5); FR2.2 → US1 AC2; FR2.3/FR3.3 →
  US3 AC2; FR3.1 → US3 AC1; FR3.2 → US4 AC1; FR3.5 → US3 AC3; FR4.1 →
  US5 AC1; FR4.2 → US5 AC2; NFR2/FR1.2 → US6 AC1; NFR3 → US1 AC3, US2
  AC1/AC2; the exit-code convention US5 AC3 cites is real —
  `team-practices.md`'s "CI Quality Gate"-adjacent Error Handling section
  names the same four categories (usage/API/storage/report-generation).
- Cross-checked every `Out of Scope` line in `requirements.md` (hosted
  dashboard, non-GitHub CI systems, multi-user auth, multi-repo,
  scheduled collection, package publication) against all six stories —
  none is smuggled back in. No story requires a server, a second CI
  provider, multiple repos, cron, or a publish step.
- NFR1 (scale) is the one requirement that would have gone untested
  without the mob round: US1's original draft had no pagination AC,
  meaning a single-page-only collector would have passed every original
  criterion despite NFR1's "hundreds to a few thousand runs" target. This
  is now fixed (US1 AC5) — see integration check below.

### INVEST compliance

- **Independent**: US2→US1, US3→US1, US4→US3 are legitimate data/feature
  dependencies, not artificial coupling — each still delivers standalone
  value once its prerequisite exists. US6 is correctly reclassified as a
  cross-cutting constraint on US1's implementation rather than a
  sequencing dependency (see developer-agent integration below).
- **Small/Estimable**: US1 is the largest (7 ACs after integration) but
  developer-agent's own sizing assessment concluded it's still one
  vertical slice, not artificial rollup of unrelated features — I agree;
  splitting on "happy path" vs. "incremental dedup" would add ceremony
  without changing what has to ship together (same upsert migration).
- **Testable**: see acceptance-criteria review below — the one recurring
  soft spot is ambiguous "clear message" language (not the AC's
  observable behavior, but its final adjective).
- **Negotiable/Valuable**: every story states a "so that" tied to the
  diagnostic intent in requirements.md's Intent Analysis; no gold-plating
  found (no story adds a capability beyond what an FR/NFR asks for).

### Dependency graph

US5 is correctly drawn as a prerequisite of both US1 and US3 in the
mermaid-style summary (`US5 ──┬── US1 ... └── US3`), matching
developer-agent's objection that "alongside" understated the relationship
(US1/US3's ACs are phrased as invoking commands US5 defines — they are
not literally executable until a CLI skeleton exists). US6 is shown as
"cross-cutting constraint applied to US1's implementation," which
resolves developer-agent's flagged self-contradiction in the prior
"Dependencies: None (cross-cutting...)" wording. The graph is internally
consistent with each story's own "Dependencies:" line.

### Contribution integration — verified line-by-line, not just claimed

I checked every formal OBJECT in all three contribution files against the
actual story/persona text (not the "folded in from..." attribution
alone):

- **design-agent**: reading-cadence and same-machine gaps → both folded
  into `personas.md`'s new "Usage cadence" note. Output-path
  discoverability → folded into US1's and US3's new ACs (the objection
  named US5 as the target location; the lead placed it on US1/US3
  instead — functionally equivalent since those are the commands that
  produce the paths in question, not a dropped objection). Progress
  feedback for large collections → folded into US1's new AC. HTML report
  IA → correctly left unresolved and explicitly carried forward rather
  than silently dropped.
- **developer-agent**: US5→{US1,US3} dependency correction → done. US1
  empty-store-explicit AC → done (US1 AC4). US6 dependency wording fix →
  done.
- **quality-agent**: US1 pagination AC → done (US1 AC5). US2
  retry-then-succeed AC → done (US2 AC3). US5 usage-error AC → done (US5
  AC4). US3 determinism + zero-data-boundary ACs → done (US3's two new
  ACs). US4 vague-schema fix → done (US4 AC3 now names `runs`, `summary`,
  `generatedAt`).

All formal objections across all three agents were substantively
integrated, not just cosmetically acknowledged. "Positions: None
further" from all three participants after integration is consistent
with what's actually in the artifacts — no maintained dissent to
surface at the gate.

### Non-blocking findings

1. **Ambiguous "clear message" language recurs untouched.** US1 AC3
   ("fails fast with a clear auth error message"), US2 AC2 ("clear
   message"), US3 AC3 ("clear message"), and US5 AC4 ("a message
   describing the correct invocation") all use "clear" without a
   measurable predicate — the same pattern `phases/inception.md`'s
   Requirements Quality guardrail flags generally ("avoid ambiguous
   language unless paired with a measurable threshold"). quality-agent's
   contribution explicitly recommended, for US1 AC3, testing on exit
   code/error category rather than exact wording — that recommendation
   was not folded into the AC text (it wasn't raised as a formal OBJECT,
   so it wasn't required to be). Since `requirements.md`'s own NFR3 uses
   the same "clear message" phrasing and was previously reviewed READY,
   I'm not blocking on this here for consistency — but Functional Design
   should pin this down to something QA can assert against (e.g. "exit
   code X and a non-empty stderr message naming the missing/invalid
   credential"), not exact string content.
2. **design-agent's US5-specific objection was resolved on US1/US3
   instead of US5.** Substance is covered (both commands now print their
   output path), but a future reader diffing "what design-agent asked
   for" against "what shipped" against US5 specifically would see a
   mismatch unless they check US1/US3. Cosmetic; no action required.
3. **Assessment's third rationale ("workshop scope intent... skipping
   would cut a stage the scope was designed to demonstrate") is a
   process-value justification, not a customer-value one.** The other
   two rationale bullets in `user-stories-assessment.md` (distinct
   workflows, sharpened business-value framing) independently justify
   Execute on their own merits, so this doesn't change the decision —
   flagging only so future Execute/Skip assessments lead with
   user/business value and treat "the scope wants to demonstrate this"
   as a tie-breaker, not a primary reason.

### Verdict

No requirement is uncovered, no scope was invented, the dependency graph
is accurate, and all three contribution files' formal objections were
substantively folded into `stories.md`/`personas.md` — verified against
the actual text, not the attribution comments alone. The three
non-blocking findings above are forward notes for Functional Design, not
gate blockers. Engineering (Delivery Planning next) can proceed without
follow-up questions on this artifact set.
