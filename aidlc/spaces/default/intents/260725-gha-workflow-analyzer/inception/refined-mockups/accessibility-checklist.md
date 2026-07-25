# Accessibility Checklist

> Source: `refined-mockups-questions.md` Q5 (answered B). Consumes
> `.claude/knowledge/aidlc-design-agent/accessibility-wcag.md`,
> `interaction-spec.md`.

## Scope and target level

Per Q5's confirmed answer (B), the generated HTML report targets a
**best-effort accessibility bar**, not a formal WCAG 2.1 AA audit. This is an
explicit, accepted trade-off: the report is a static, locally-generated file
produced by and for an internal CI diagnostic tool, not a public-facing or
hosted product. The CLI itself (the `collect`/`report` terminal commands)
has no visual UI to audit — its accessibility surface is plain, readable
text output (see below).

This is a deliberate narrowing of `aidlc-design-agent`'s default WCAG 2.1 AA
principle for this artifact only, per the user's explicit choice at Q5 —
recorded here rather than silently applied so a later stage or reviewer can
see the trade-off was chosen, not missed.

## HTML report checklist (best-effort target)

| Item | Status | Notes |
|---|---|---|
| Semantic HTML structure (`<header>`, `<main>`, `<table>`, heading hierarchy) | Required | Native elements used throughout; no `<div>` soup |
| Color contrast (informal, not measured) | Required (best-effort) | Reasonable contrast on text/labels; no formal 4.5:1 contrast-ratio audit performed |
| Non-color-dependent status indication | Required | Success/failure/cancelled distinguished by label text, not color alone, in the Runs Table (chart legends may rely on color + text label together) |
| Chart `aria-label` naming | Required | Each chart container carries an `aria-label` naming what it shows (e.g. "Duration trend over time") |
| Accessible data-table fallback per chart | **Explicitly not provided** | Accepted gap per Q5 = B — screen-reader users get the chart's `aria-label` and the separate Runs Table (raw data), but no purpose-built per-chart accessible table |
| Keyboard navigation | N/A | No interactive/focusable controls exist in the static report |
| `lang` attribute on `<html>` | Required | Baseline HTML correctness, not a scoped-down item |
| Heading hierarchy (h1–h3, no skipped levels) | Required | Report title → section headings, in order |

## CLI (terminal) checklist

| Item | Status | Notes |
|---|---|---|
| No meaning conveyed by color alone | Required | Any error/success framing must also appear in the message text itself, not rely on ANSI color |
| Plain-text readability without a TTY | Required | Output must remain fully readable when piped/redirected (CI logs, `> file.txt`) — no reliance on terminal-only rendering (spinners, cursor control) beyond the minimal final-line output already specified in Q2 = A |
| No screen-reader-specific terminal work | Out of scope | Terminal accessibility is delegated to the user's own terminal emulator / screen reader integration; this tool does not need bespoke handling beyond plain, well-formed text |

## Deferred / not applicable at this scope

- Formal automated accessibility scanning (axe, Lighthouse) is not required
  for this workshop-scope, best-effort target — a later stage may introduce
  it if the tool's audience or hosting model changes.
- Keyboard interaction patterns, focus management, and ARIA widget roles
  (dialog, tab, listbox) do not apply — the report has no interactive
  widgets and the CLI has no visual UI.
