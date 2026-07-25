# Refined Mockups — GitHub Actions Workflow Run Analyzer CLI

> Source: `refined-mockups-questions.md` (8 questions, answered and confirmed
> via "Looks correct"). Consumes `inception/user-stories/stories.md`,
> `inception/requirements-analysis/requirements.md`,
> `inception/practices-discovery/team-practices.md`. No `ideation/rough-mockups/`
> wireframes or user-flow exist for this workshop-scope intent (no Ideation
> phase ran) — this artifact is designed directly from the user stories and
> requirements, per this stage's documented fallback.
>
> This is a CLI tool (US5). There are two user-facing surfaces: (1) the
> terminal output of the `collect` and `report` commands, and (2) the
> generated static HTML report (US3, chart.js per `team-practices.md`). There
> is no interactive web app, no server, and no existing design system.

## Screen/Surface 1: `collect` command — terminal output

Covers US1 (collect workflow run data), US2 (resilient collection), US6
(credential handling), US5 (predictable CLI).

### State: happy path (Q2 = A, corrected per reviewer iteration 1 — see questions file revision note)

```
$ ghworkflow collect --repo owner/repo
Collecting… 340 runs (page 4)
Collected 342 runs. Wrote to .ghworkflow/data.duckdb
```

- One in-place-updating progress line during multi-page collection (traces
  to US1's incremental-progress AC — a literal "no updates at all" reading
  of Q2=A would have violated this Must-Have AC, so "minimal" here means
  low-noise (a single overwriting line, not one line per page) rather than
  absent).
- Final line reports both the run count and the DuckDB file path the data
  was written to (traces to US1's output-path AC — every completed
  `collect` invocation names the file it wrote to, matching `report`'s own
  output-path behavior below).

### State: auth failure (Q3 = A, basic terminal states)

```
$ ghworkflow collect --repo owner/repo
Error: GitHub authentication failed. Set the GITHUB_TOKEN environment
variable to a valid Personal Access Token with Actions read access.
```

- Exits with the auth/API failure exit code (per `team-practices.md`'s
  error-mapping convention). Fails fast, no retry (traces to US1 AC3, NFR3).
- Never echoes the token value in any form (US6 AC2).

### State: usage error (missing/malformed repo argument)

```
$ ghworkflow collect
Error: missing required argument --repo <owner/repo>.
Usage: ghworkflow collect --repo <owner/repo>
```

- Exits with the usage-error exit code before any API call or DuckDB access
  (US5 AC4).

## Screen/Surface 2: `report` command — terminal output

Covers US3 (HTML report), US4 (JSON report), US5 (predictable CLI).

### State: happy path (Q2 = A, minimal output)

```
$ ghworkflow report --repo owner/repo
Wrote report/index.html
Wrote report/data.json
```

- Two lines: one per output file, each naming its path (US1/US3
  output-path ACs). No live progress line during report generation — report
  generation reads already-stored data and is expected to be fast (FR2.3).

### State: empty store (Q3 = A)

```
$ ghworkflow report --repo owner/repo
Error: no collected data found for owner/repo. Run `ghworkflow collect
--repo owner/repo` first.
```

- Exits cleanly (non-crashing), names the exact command to run next
  (traces to FR3.5, US3 AC3).

### State: usage error

Same pattern as `collect`'s usage error — missing `--repo` exits with the
usage-error exit code before touching DuckDB (US5 AC4).

## Screen/Surface 3: Generated HTML report (`report/index.html`)

Covers US3 (HTML report), FR3.1. Layout: **dashboard grid** (Q1 = D).
Desktop-only, no responsive breakpoints (Q6 = A) — assumes a
desktop/laptop browser viewport since this is an internal diagnostic tool.

```
+----------------------------------------------------------+
| GitHub Actions Workflow Run Analyzer — owner/repo         |
| Generated: 2026-07-25T00:00:00Z                           |
+----------------------------------------------------------+
| [Duration Trend]        | [Success / Failure Rate]       |
| line chart, runs over   | stacked bar or pie chart        |
| time, duration on Y     |                                  |
+----------------------------------------------------------+
| [Re-run Frequency]      | [Trigger Type Breakdown]        |
| bar chart, re-run       | pie / donut chart               |
| counts by run           |                                  |
+----------------------------------------------------------+
| Runs                                                       |
| table: run ID | trigger | conclusion | duration | re-runs  |
| ... (all collected runs, most recent first)                |
+----------------------------------------------------------+
```

- Top banner: repo name + `generatedAt` timestamp (matches the JSON report's
  `generatedAt` field, US4 AC3 — both outputs are generated from the same
  data snapshot).
- 2x2 grid of the four FR3.1 metrics (Duration Trend, Success/Failure Rate,
  Re-run Frequency, Trigger-Type Breakdown), each its own chart.js canvas.
- A runs table below the grid — the raw data backing the charts, so a user
  can inspect individual runs without re-querying DuckDB.
- Chart type mapping (Q4 = A):
  - Duration Trend → line chart (X: run timestamp, Y: duration)
  - Success/Failure Rate → stacked bar or pie (success vs. failure vs.
    cancelled)
  - Re-run Frequency → bar chart (re-run count buckets)
  - Trigger-Type Breakdown → pie/donut chart (push / pull_request / schedule
    / other)

### State: zero-success/all-cancelled data (Q3 = A + US3's zero-division-safe AC)

- Success/Failure Rate chart renders a valid 0%/0%/100%-cancelled
  segmentation instead of erroring or dividing by zero (traces to US3's
  zero-data-boundary AC). No special terminal message is generated for this
  case at report-generation time beyond the report rendering correctly —
  Q3's "basic 3 states" scope means this is handled as a rendering
  correctness requirement in the report itself, not a distinct CLI message.

## Screen/Surface 4: JSON report (`report/data.json`)

Covers US4. Pretty-printed, fixed filename alongside the HTML report
(Q7 = A). Top-level shape (US4 AC3):

```json
{
  "runs": [
    { "id": 123, "trigger": "push", "conclusion": "success", "durationMs": 45000, "reRunCount": 0 }
  ],
  "summary": {
    "successRate": 0.92,
    "failureRate": 0.05,
    "cancelledRate": 0.03,
    "averageDurationMs": 52000
  },
  "generatedAt": "2026-07-25T00:00:00Z"
}
```

No developer-facing UI beyond the file itself — the pretty-printed,
predictable shape *is* the developer experience (Q7 = A).

## Assumptions & Open Questions carried forward

- The exact HTML report filename (`report/index.html`) and JSON filename
  (`report/data.json`) are illustrative; the precise output directory/naming
  convention is an Application Design / Functional Design decision, not
  fixed here.
- [assumption] Terminal color use (e.g. red for errors) is assumed
  acceptable but not required; no NFR or story mandates colorized output,
  and no-color environments (CI logs, piped output) must still be fully
  readable in plain text.

## Review

**Reviewer:** aidlc-product-lead-agent

**Verdict: READY**

Iteration 1 returned NOT-READY: `collect`'s happy-path mockup dropped two
confirmed Must-Have US1 ACs — printing the DuckDB file path on completion,
and incremental progress during multi-page collection (both contradicted
by an as-originally-worded Q2=A). Corrected in "Screen/Surface 1" above (an
in-place overwriting progress line, plus a final line naming the DuckDB
path) and in `interaction-spec.md`'s `CollectResultLine` component
(`in-progress` state, `dbPath`/`runningCount`/`pageNumber` props); the
correction is documented as a revision note under Q2 in
`refined-mockups-questions.md`.

Iteration 2 re-verified both fixes against `stories.md`'s US1 ACs
verbatim, confirmed no new contradictions were introduced (the fix still
honors Q2's low-noise intent — one overwriting line, not per-page
scrolling — and `report`'s untouched no-progress happy path remains
justified since report generation reads only already-stored data per
FR2.3). FR3.1's four HTML-report metrics, US3/US5/US6 ACs, the
Carried-Forward HTML-report-IA note, and the Q5/Q8 stub/best-effort scope
decisions in `design-system-mapping.md`/`accessibility-checklist.md` were
all confirmed correctly and traceably represented, with no invented scope.
No follow-up required before Delivery Planning.
