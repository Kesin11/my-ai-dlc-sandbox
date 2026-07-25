# Component Dependency — GitHub Actions Workflow Run Analyzer CLI

> Source: `components.md`, `services.md`. Consumes
> `inception/requirements-analysis/requirements.md`.

## Dependency matrix

| Component | Depends on | Communication pattern |
|---|---|---|
| CliRunner | Collector | sync (awaited), in-process |
| CliRunner | Reporter | sync (awaited), in-process |
| Collector | WorkflowRunRepository | sync (awaited), in-process |
| Collector | GitHub Actions API (external) | async HTTPS, retried |
| Reporter | WorkflowRunRepository | sync (awaited), in-process |
| Reporter | filesystem (external) | async writes |
| WorkflowRunRepository | DuckDB file (external) | embedded, no network |

**No component depends on `CliRunner`** — it is the top of the dependency
graph (an orchestrator, not a service other components call into), so the
graph is acyclic by construction (per Architecture Patterns' modular-
monolith rule: "module dependencies are acyclic and explicitly declared").

**`Collector` and `Reporter` do not depend on each other** — this is the
concrete implementation of `team-practices.md`'s "Reporting layer depends
only on the storage layer's query interface, never on the collection layer
directly" rule. Reports can be regenerated from already-collected data
without the Collector or the GitHub API being involved at all (FR2.3).

## Dependency graph (text form)

```
CliRunner
  ├── Collector
  │     ├── WorkflowRunRepository
  │     │     └── DuckDB file
  │     └── GitHub Actions API (external, via @octokit)
  └── Reporter
        ├── WorkflowRunRepository
        │     └── DuckDB file
        └── filesystem (HTML + JSON output)
```

## Data flow

1. **Collect flow:** `CliRunner` → `Collector.collectRuns()` →
   `WorkflowRunRepository.findExistingRunIds()` (read) → GitHub API
   (paginated fetch, filtered against existing IDs) →
   `WorkflowRunRepository.saveRuns()` (write, transactional) → `CliRunner`
   prints the final summary + DB path.
2. **Report flow:** `CliRunner` → `Reporter.generateReports()` →
   `WorkflowRunRepository.queryRunsByRepo()` (read-only) → aggregate
   metrics in-memory → write HTML file + write JSON file (independently)
   → `CliRunner` prints both output paths.

No step in the report flow reaches back into `Collector` or the GitHub API
(FR2.3, FR3.3) — this is enforced structurally by the dependency matrix
above (Reporter has no edge to Collector or to the external GitHub API).

## Shared resources

- **DuckDB file:** The only resource shared across components (`Collector`
  writes, `Reporter` reads, both through `WorkflowRunRepository` — never
  directly). Single-writer-at-a-time is assumed sufficient given C2's
  manual-invocation-only constraint and NFR1's small-scale target; no
  concurrent-access locking design is introduced here since no FR/NFR asks
  for concurrent invocations.
- No other shared resource exists (no shared cache, no shared config store
  beyond the `GITHUB_TOKEN` environment variable, which `Collector` alone
  reads).
