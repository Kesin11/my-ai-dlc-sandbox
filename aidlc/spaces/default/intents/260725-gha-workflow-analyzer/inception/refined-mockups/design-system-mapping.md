# Design System Mapping

> Source: `refined-mockups-questions.md` Q8 (answered B). Consumes
> `inception/practices-discovery/team-practices.md`.

## No formal design system applies

This is a greenfield CLI tool (`inception/practices-discovery/team-practices.md`
fixes the stack as TypeScript/Node.js + `@octokit` + a DuckDB binding +
`commander` + `chart.js`; no UI component library or design system is part of
that stack). There is no existing design system, component library, or brand
guideline to map this project's UI surfaces (terminal output, generated HTML
report) against.

Per Q8's confirmed answer (B), this artifact is intentionally a stub: no
project-specific token set, color palette, or component-library mapping is
defined here. If a future stage or a later intent introduces a design system
(e.g. the tool grows a hosted dashboard — currently explicitly Out of Scope
per `requirements.md`), this file is the place to record that mapping.

Chart styling, status-color choices, and any visual theming for the HTML
report are treated as ordinary implementation details for Functional Design
/ Code Generation to decide (using chart.js's own defaults unless a later
stage specifies otherwise) — not a documented design-system contract.
