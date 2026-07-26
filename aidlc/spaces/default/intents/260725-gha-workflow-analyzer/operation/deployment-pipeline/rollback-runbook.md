# Rollback Runbook — GitHub Actions Workflow Run Analyzer CLI

> Consumes `deployment-strategy.md`. There is no running deployment to
> roll back — this runbook documents the local-CLI equivalent: reverting
> to a known-good version of the tool itself.

## When to use this runbook

If a locally-built version of `ghworkflow` produces incorrect output,
crashes, or corrupts its local DuckDB store, the user reverts their own
clone/checkout rather than any team rolling back a shared deployment.

## Rollback procedure

1. **Identify the last known-good commit** — `git log --oneline` on the
   `aidlc_v2` branch (this intent's recorded base/merge branch,
   `project.md`) to find the commit before the problematic change.
2. **Check out that commit** (or revert the specific merge commit,
   per standard trunk-based-development practice — `org.md`'s Way of
   Working section: squash-merged Bolts are one commit each, so
   reverting one Bolt's commit cleanly undoes one Bolt's worth of
   change).
3. **Rebuild**: `npm install && npm run build` (in case dependencies
   changed between the good and bad commit).
4. **Data safety**: the local DuckDB file (default
   `.ghworkflow/data.duckdb`, per `code-summary.md`) is untouched by a
   code rollback — `collect`'s data is additive/incremental (FR1.5), so
   no data migration or restore step is needed when rolling back the
   CLI binary itself. If a bad version wrote malformed data, restore the
   DuckDB file from a backup or re-run `collect` from scratch (it will
   re-fetch history from GitHub, since dedup is based on stored run
   IDs, not a version marker).

## What this runbook does NOT cover

- Traffic-shifting / abort conditions for a blue/green or canary rollout
  — not applicable (see `deployment-strategy.md`).
- A hosted-environment incident response procedure — not applicable
  (no hosted environment exists).
