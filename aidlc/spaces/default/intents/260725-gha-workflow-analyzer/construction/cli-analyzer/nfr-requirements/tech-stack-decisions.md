# Tech Stack Decisions — Unit: cli-analyzer

> Source: `nfr-requirements-questions.md` Q7 (= A). Consumes
> `inception/practices-discovery/team-practices.md` (original stack
> decision), `inception/requirements-analysis/requirements.md` (C3).

## No new stack decisions (Q7 = A)

This stage adds no new technology to the stack already fixed by
`practices-discovery`/`team-practices.md` (C3 in `requirements.md`).
Restated here for this stage's completeness requirement, with rationale:

| Technology | Purpose | Rationale |
|---|---|---|
| TypeScript / Node.js | Language/runtime | Fixed by `team-practices.md`'s Code Style section |
| `@octokit` | GitHub Actions API client | Isolated entirely within `Collector` per the layer-mirrored source structure |
| DuckDB Node binding | Local embedded storage | Fast to instantiate in-memory/file-backed; no server process needed, matching this tool's local-only deployment model |
| `commander` | CLI argument parsing | Standard, well-supported Node CLI framework |
| `chart.js` | HTML report charting | Fixed by `team-practices.md`; no server-side rendering needed — static HTML output |
| Biome | Lint + format | Fixed by `team-practices.md`, replaces ESLint+Prettier |
| `neverthrow` | `Result<T, E>` error propagation | Fixed by `project.md`'s Code Style entry (ADR-002) |

## Retry/backoff: no new dependency (Q7 = A, consistent with Q1)

The retry/backoff sequence fixed in `reliability-requirements.md` (500ms
base, 2x multiplier, 8s cap, 3 retries) is implemented as a small,
direct helper function within `Collector` — no external retry/backoff
library is added as a dependency. This keeps the dependency surface
minimal for a workshop-scope tool where the retry logic itself is only a
few lines (compute delay, `setTimeout`/`sleep`, retry), and avoids
introducing a library whose own retry-policy abstractions would need to
be learned and configured for a one-off use case.

## `--verbose`/`--debug` flag: no new dependency

The new CLI flag (`reliability-requirements.md`, Q6) is implemented using
`commander`'s existing flag-parsing capability — no new logging library
(e.g. `pino`, `winston`) is introduced. Diagnostic output is written
directly to `process.stderr` via `console.error`, consistent with this
tool's "no structured logging" position (Q6's scope — the flag adds more
detail to existing terminal output, not a new logging subsystem).
