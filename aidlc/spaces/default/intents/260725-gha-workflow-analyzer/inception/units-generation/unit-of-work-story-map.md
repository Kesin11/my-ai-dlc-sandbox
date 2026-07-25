# Unit of Work Story Map — GitHub Actions Workflow Run Analyzer CLI

> Source: `unit-of-work.md`. Consumes `inception/user-stories/stories.md`.

## Story-to-Unit mapping

All six user stories map to the single Unit, `cli-analyzer` — there is no
cross-Unit story since there is only one Unit.

| Story | Priority | Implementing Unit |
|---|---|---|
| US1 — Collect workflow run data | Must Have | cli-analyzer |
| US2 — Resilient collection under API/network hiccups | Should Have | cli-analyzer |
| US3 — View an HTML report of CI health | Must Have | cli-analyzer |
| US4 — Export a machine-readable JSON report | Should Have | cli-analyzer |
| US5 — Simple, predictable CLI interface | Must Have | cli-analyzer |
| US6 — Trustworthy credential handling | Must Have | cli-analyzer |

## Cross-cutting concerns

None are cross-*Unit* (only one Unit exists). US6 remains cross-*cutting*
within the Unit — a constraint applied to US1's implementation rather
than a separate feature (per `stories.md`'s own dependency note), which
still holds true when scoped inside `cli-analyzer`.

## Story implementation order within the Unit

Reflects `stories.md`'s own Story Dependency Summary, unchanged by the
Unit decomposition:

1. **US5** (CLI interface) — foundational; US1 and US3 depend on its
   command surface existing.
2. **US1** (collect) — depends on US5. US6's credential-handling
   constraint applies throughout US1's implementation.
3. **US2** (resilient collection) — depends on US1; adds retry/backoff to
   the already-built collector.
4. **US3** (HTML report) — `stories.md` is not fully consistent on this
   dependency: US3's own **Dependencies:** field says `US1`, while
   `stories.md`'s Story Dependency Summary diagram draws US3 as a direct
   sibling of US1 off US5, not a child of US1. This map follows the
   diagram's reading (US3 depends on US5, not on US1) since US3's
   acceptance criteria only require previously-collected data to exist
   in the store (readable via `WorkflowRunRepository`) — they do not
   require US1's specific code path to have run. US1 does need to have
   run at least once for any data to exist, which is a data-availability
   precondition, not a build-order dependency. Flagging this discrepancy
   here rather than silently picking one reading.
5. **US4** (JSON report) — depends on US3; shares its report-data
   assembly.

## Coverage verification

- Every story is assigned: US1–US6, all six, all mapped to `cli-analyzer`. ✓
- The Unit has stories: `cli-analyzer` carries all six stories — no Unit
  is without story coverage (there being only one Unit, this check is
  trivially satisfied and not vacuous, since the Unit does carry stories). ✓
- No story is unassigned or assigned to a nonexistent Unit. ✓
