# Quality Gates — GitHub Actions Workflow Run Analyzer CLI

> Source: `ci-pipeline-questions.md` Q3 (= A). Consumes
> `construction/build-and-test/{build-and-test-summary,build-test-results}.md`
> (all four gates below already ran clean there).

## Required gates before merge (Q3 = A)

Per `org.md`'s "linter failure blocks the PR" default and this project's
Minimal test-strategy floor (`team.md`'s Testing Posture), four gates are
required — all four block on any failure, none is advisory-only:

1. **Build** — `npm run build` (`tsc -p tsconfig.json`). Must compile
   with zero errors.
2. **Type-check** — `npm run typecheck` (`tsc --noEmit`). Must report
   zero type errors.
3. **Lint** — `npm run lint` (`biome check .`). Must report zero
   violations. (`biome.json`'s `files.include` was scoped in the
   `build-and-test` stage to `src/**/*.ts`, `tests/**/*.ts`, and the
   root config files — this gate does not sweep the `aidlc/` workspace
   record tree.)
4. **Unit tests** — `npm test` (`vitest run`). Must report zero
   failures. Current baseline: 24/24 passing (5 store / 6 collector / 6
   report / 7 cli, per `build-test-results.md`).

No coverage-percentage gate is added (Q3 declined option B) —
`team.md`'s Testing Posture explicitly sets no 80%-line-coverage floor
at workshop scope; a numeric gate here would contradict that recorded
decision.

## How these run today (no CI pipeline yet, per `ci-config.md`)

Run all four locally before merging any change:

```bash
npm run build && npm run typecheck && npm run lint && npm test
```

All four must exit 0. This is the manual equivalent of the CI job a
future pipeline would run — see `ci-config.md` for the recorded intent
(GitHub Actions, triggered on `aidlc_v2`) for when CI is added.

## Gate ordering rationale

Build first (catches syntax/module-resolution issues fastest), then
type-check (catches type errors even in files the build's `tsc` config
might not emit for), then lint (style/correctness patterns Biome
catches independently of types), then tests last (the most
expensive/slowest gate, only worth running once the cheaper static
checks pass) — this ordering minimizes wasted CI/local time on a change
that fails an earlier, cheaper gate.

## Traceability

Every gate here was independently re-run and verified during the
`build-and-test` stage immediately prior to this one — this document
records the *policy* (what must pass, in what order, and why), not a
new verification pass. See `construction/build-and-test/build-test-results.md`
for the actual command output and pass/fail evidence.
