# Refined Mockups — Questions

> Stage: refined-mockups (inception). Lead: aidlc-design-agent. Support:
> aidlc-product-agent. Scope: workshop (Standard depth). Source context:
> `inception/user-stories/stories.md`, `inception/requirements-analysis/requirements.md`,
> `inception/practices-discovery/team-practices.md`. No rough-mockups/user-flow
> artifacts exist (workshop scope has no Ideation phase) — design proceeds
> directly from user stories and requirements, per this stage's documented
> fallback for that case.
>
> This is a CLI tool (US5), so "UI" here means: (a) terminal/CLI output
> (progress, errors, exit messages) and (b) the generated static HTML report
> (US3/FR3.1, chart.js per `team-practices.md`). There is no interactive
> web app and no existing design system to map against.

## Q1. HTML report information architecture (carries forward the open item from `stories.md`)

`stories.md`'s Carried-Forward Note flags that section order/hierarchy for
the HTML report is unresolved. What layout should the report use?

- A. Single-page, top-to-bottom: summary stats banner first, then duration
     trend chart, then failure-rate chart, then trigger-type breakdown,
     then a raw run-list table last.
- B. Single-page with a sticky top nav linking to in-page sections
     (Summary / Duration / Failures / Triggers / Runs).
- C. Tabbed/multi-section layout where each metric area (duration,
     failures, triggers) is its own selectable tab.
- D. Dashboard grid: all four chart/metric areas shown side-by-side in a
     2x2 (or similar) grid above a runs table.
- X. Other (please specify)

[Answer]: D

## Q2. CLI progress and completion output (US1, US3 — output-path + progress ACs)

US1 requires incremental progress output during multi-page collection, and
both US1 and US3 require printing the output path on completion. What
should this terminal output look like?

- A. Minimal: a single "Collected N runs" line at the end, plus one "Wrote
     report to <path>" line — no in-progress updates.
- B. Single updating progress line (e.g. "Collecting… 340 runs (page 4)")
     that overwrites in place, then a final summary line with counts and
     paths.
- C. One line printed per page fetched (e.g. "Fetched page 4: 100 runs"),
     scrolling, then a final summary line with counts and paths.
- X. Other (please specify)

[Answer]: A

**Revision note (reviewer iteration 1, NOT-READY):** As originally offered,
option A's "no in-progress updates" and its omission of a `collect`-side
output path both contradicted `stories.md`'s already-confirmed Must-Have
US1 ACs (incremental progress during multi-page collection; the CLI prints
the DuckDB file path it wrote to on completion) — this was a flaw in how
option A was worded, not a re-litigation of the user's minimal-output
preference. Corrected interpretation of "A" (minimal, low-noise output,
no per-page scrolling) that still satisfies both ACs: a single in-place
progress line during collection, plus a final line naming both the run
count and the DuckDB file path. See `mockups.md` § "Screen/Surface 1" and
`interaction-spec.md` § "CollectResultLine" for the corrected mockup.

## Q3. Terminal states to design for (collect + report commands)

Beyond the happy path, which terminal states must the CLI explicitly
handle with a distinct, human-readable message (per NFR3 / US1 AC3, US3
AC3, US5 AC4)?

- A. Auth failure (missing/invalid token), empty-store report request, and
     usage errors (missing repo arg) only — the three FR3.5/US1-AC3/US5-AC4
     cases already named in requirements.md.
- B. All of A, plus rate-limit/retry-in-progress messaging (US2) and a
     distinct "partial failure" message if HTML writes but JSON fails (or
     vice versa).
- C. All of B, plus a distinct message for the zero-success/all-cancelled
     report case (US3's zero-division-safe AC).
- X. Other (please specify)

[Answer]: A

## Q4. Chart types for the HTML report (FR3.1: duration trends, success/failure rate, re-run frequency, trigger-type breakdown)

`team-practices.md` fixes chart.js as the charting library. Which chart
type should each metric use?

- A. Duration trend → line chart over time; success/failure rate → stacked
     bar or pie; re-run frequency → bar chart; trigger-type breakdown →
     pie/donut chart.
- B. Duration trend → bar chart per run; success/failure rate → single
     percentage stat tile (no chart); re-run frequency → stat tile;
     trigger-type breakdown → bar chart.
- X. Other (please specify)

[Answer]: A

## Q5. Accessibility target for the generated HTML report

The report is a static, locally-generated file opened in a browser, not a
hosted product. What accessibility level should it target?

- A. WCAG 2.1 AA baseline (semantic HTML, sufficient color contrast, chart
     data also available in an accessible table, alt/aria labeling) — same
     bar as `aidlc-design-agent`'s default principle.
- B. Best-effort only: reasonable contrast and semantic HTML, but no
     screen-reader-specific accessible-table fallback for charts (accepted
     trade-off given this is an internal diagnostic tool, not a public
     product).
- X. Other (please specify)

[Answer]: B

## Q6. Responsive breakpoints for the HTML report

- A. Desktop-only — no responsive breakpoints; the report assumes a
     desktop/laptop browser viewport (internal diagnostic tool, no mobile
     use case named anywhere in requirements.md or stories.md).
- B. Desktop + tablet — single-column reflow below 1024px, but no
     dedicated mobile (<768px) layout.
- C. Fully responsive — mobile, tablet, and desktop breakpoints as per
     `component-spec-template.md`'s standard three-tier table.
- X. Other (please specify)

[Answer]: A

## Q7. JSON report developer experience (US4 — consumed by other tools/scripts)

For the JSON output's "developer experience" (no visual UI, but a
consumption contract):

- A. Single flat JSON file at a fixed, predictable filename alongside the
     HTML report, pretty-printed (human-diffable), matching the
     `runs`/`summary`/`generatedAt` shape from US4 AC3.
- B. Same shape as A, but minified (no pretty-printing) since it's for
     machine consumption only.
- X. Other (please specify)

[Answer]: A

## Q8. Design system mapping

There is no existing design system or component library for this
greenfield CLI tool. How should `design-system-mapping.md` be scoped?

- A. Define a minimal, self-contained token set for this project only
     (a small color palette for status colors — success/failure/cancelled
     — plus chart.js default theme config) rather than mapping to an
     external system that doesn't exist.
- B. Skip a formal design-system-mapping artifact's content and note
     explicitly that none applies; only stub the file for sensor
     compliance.
- X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

prompt: "Does this all look correct before I generate the artifact?"
header: Confirm
multiSelect: false
options:
  - label: Looks correct
    description: Generate the artifact from these answers
  - label: Request changes
    description: Revise one or more answers before generation

[Answer]: Looks correct
