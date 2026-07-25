# Interaction Specification — GitHub Actions Workflow Run Analyzer CLI

> Source: `refined-mockups-questions.md`, `mockups.md`. Format per
> `.claude/knowledge/aidlc-design-agent/component-spec-template.md`. Consumes
> `inception/user-stories/stories.md`, `inception/requirements-analysis/requirements.md`.

## CLI Interaction Patterns

Covers US1, US2, US3, US5. No modals, wizards, or progressive disclosure —
the CLI is a single-invocation, non-interactive command surface (per US5's
"predictable, scriptable" requirement). Interaction is limited to: argument
parsing, one synchronous run, one terminal outcome (success or a specific
failure category), then exit.

| Pattern | Applies to | Behaviour |
|---|---|---|
| Fail-fast on usage error | `collect`, `report` | Validate arguments before any network/DB access; exit with usage-error code + message naming the missing/malformed argument (US5 AC4) |
| Retry-then-report | `collect` | On 429/transient network error, retry silently up to 3x with exponential backoff (US2 AC1); only a message after retries are exhausted, not per-retry-attempt noise (consistent with Q2 = A's minimal-output decision) |
| In-place progress | `collect` | A single overwriting progress line during multi-page collection (US1's incremental-progress AC), not one line per page — this is the "minimal" reading of Q2 = A after reviewer-iteration-1 correction (see questions file revision note) |
| Terminal summary | `collect`, `report` | Exactly one final summary line each (`collect` additionally names the DuckDB path it wrote to; `report` names one line per output file) — no per-page scrolling output |

## Component: Collect Progress/Result Line

| Field | Value |
|---|---|
| Component | CollectResultLine |
| Description | Final terminal output line(s) after a `collect` invocation completes |
| Category | feedback |

### States

| State | Description | Trigger |
|---|---|---|
| in-progress | Overwriting progress line shown while paginating | a page of results is fetched and more remain |
| success | Collection completed, N runs collected | collection finishes without error |
| auth-error | Token missing or rejected by GitHub API | 401/403 from GitHub API, or `GITHUB_TOKEN` unset |
| usage-error | Required CLI argument missing/malformed | argument parsing fails |
| retry-exhausted | 3 retries on 429/transient error all failed | retry loop exhausts without success |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| runningCount | number | yes (in-progress state only) | — | Running tally shown on the overwriting progress line |
| pageNumber | number | yes (in-progress state only) | — | Current page number shown on the progress line |
| runCount | number | yes (success state only) | — | Total number of new runs collected this invocation |
| dbPath | string | yes (success state only) | — | Path to the DuckDB file the data was written to |
| errorMessage | string | yes (error states only) | — | Human-readable, non-token-leaking error text |

### Responsive Behaviour

N/A — terminal text output, not a visual layout (Q6 = A, desktop-only scope
applies to the HTML report; the CLI itself has no responsive concept).

### Accessibility

| Requirement | Implementation |
|---|---|
| Screen reader | Plain stdout/stderr text; no ANSI-only signal (e.g. color) conveys meaning that isn't also in the text itself |
| Contrast | N/A (terminal, user's own theme applies) |

### Usage Example

```
Collecting… 340 runs (page 4)
Collected 342 runs. Wrote to .ghworkflow/data.duckdb
```
```
Error: GitHub authentication failed. Set the GITHUB_TOKEN environment
variable to a valid Personal Access Token with Actions read access.
```

---

## Component: Report Result Line

| Field | Value |
|---|---|
| Component | ReportResultLine |
| Description | Final terminal output after a `report` invocation completes |
| Category | feedback |

### States

| State | Description | Trigger |
|---|---|---|
| success | Both HTML and JSON written | both formats generated without error |
| partial-write | One format written, the other failed | one format's writer throws (disk full, permission) — the other format's generation still completes independently (traces to FR3.3/US4 AC2) |
| empty-store | No collected data exists for the repo | DuckDB has zero rows for the target repo |
| usage-error | Required CLI argument missing/malformed | argument parsing fails |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| htmlPath | string | yes (success/partial) | — | Path written for the HTML report, if successful |
| jsonPath | string | yes (success/partial) | — | Path written for the JSON report, if successful |
| errorMessage | string | yes (error states only) | — | Human-readable error text |

### Usage Example

```
Wrote report/index.html
Wrote report/data.json
```
```
Error: no collected data found for owner/repo. Run `ghworkflow collect
--repo owner/repo` first.
```

---

## Component: HTML Report Dashboard Grid

| Field | Value |
|---|---|
| Component | ReportDashboard |
| Description | Top-level layout of the generated HTML report — 2x2 metric grid + runs table (Q1 = D) |
| Category | layout |

### States

| State | Description | Trigger |
|---|---|---|
| default | Normal render with collected run data | data present in DuckDB store |
| zero-activity | All collected runs are cancelled (no success/failure) | 0 success, 0 failure, N cancelled |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| repoName | string | yes | — | owner/repo, shown in the banner |
| generatedAt | string (ISO 8601) | yes | — | Timestamp shown in banner; matches the JSON report's `generatedAt` |
| runs | array | yes | — | Backing data for all four charts and the runs table |

### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| desktop (any width) | Fixed 2x2 grid layout; no reflow rules defined (Q6 = A — desktop-only scope, no mobile/tablet breakpoints) |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `role="main"` around the dashboard; each chart's container is `role="img"` with an `aria-label` naming the chart (e.g. "Duration trend over time") |
| Keyboard interaction | N/A — static generated page, no interactive controls beyond the browser's own scroll/zoom |
| Contrast ratio | Best-effort readable contrast on chart labels/legend text (Q5 = B — no formal WCAG AA audit required at this scope) |
| Screen reader | Best-effort only: chart `aria-label` names the chart, but **no accessible data-table fallback is provided for chart content** (Q5 = B — explicit, accepted trade-off; the separate Runs table partially covers this by exposing the same underlying data in tabular form, but it is not a purpose-built accessible equivalent for each individual chart) |
| Focus management | N/A — no interactive/focusable controls in the dashboard itself |

### Usage Example

See `mockups.md` § "Screen/Surface 3" for the full layout diagram.

---

## Component: Runs Table

| Field | Value |
|---|---|
| Component | RunsTable |
| Description | Tabular listing of all collected runs, below the dashboard grid |
| Category | display |

### States

| State | Description | Trigger |
|---|---|---|
| populated | One row per collected run | runs exist |
| empty | (not reachable in practice — `report` exits before rendering if the store is empty; see FR3.5) | — |

### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| rows | array | yes | — | `{ id, trigger, conclusion, durationMs, reRunCount }[]`, most recent first |

### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Native `<table>` with `<thead>`/`<tbody>` — no ARIA table-role substitution needed |
| Screen reader | Column headers use `<th scope="col">` so assistive tech announces column context per cell |
| Contrast ratio | Best-effort only (Q5 = B) |

### Usage Example

| Run ID | Trigger | Conclusion | Duration | Re-runs |
|---|---|---|---|---|
| 123 | push | success | 45s | 0 |
