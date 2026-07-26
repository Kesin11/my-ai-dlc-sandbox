# Build and Test Results — GitHub Actions Workflow Run Analyzer CLI

> Executed per `build-instructions.md` and `unit-test-instructions.md`
> against the workspace root. All commands run from a clean state
> (no prior `dist/` assumed).

## Build status: SUCCESS

```
$ npm run build
> ghworkflow@0.1.0 build
> tsc -p tsconfig.json
```
No output — clean compile, no errors.

## Type-check status: SUCCESS

```
$ npm run typecheck
> ghworkflow@0.1.0 typecheck
> tsc --noEmit
```
No output — clean, no type errors.

## Lint status: SUCCESS (after one fix applied this stage)

Initial `npm run lint` run failed with 5 errors, all against files under
`aidlc/spaces/default/intents/.../runtime-graph.json` and similar
framework-managed JSON — not application code. Root cause:
`biome.json`'s `files.include` had a bare `"*.json"` entry, which Biome's
glob semantics match at any depth, not just the workspace root. Fixed by
narrowing `include` to `src/**/*.ts`, `tests/**/*.ts`, `package.json`,
`tsconfig.json`, `vitest.config.ts`. Also applied one formatting fix
(`npm run format`) to `package.json` (`trustedDependencies` array
collapsed to one line per Biome's formatter). Re-run after both fixes:

```
$ npm run lint
> ghworkflow@0.1.0 lint
> biome check .

Checked 19 files in 17ms. No fixes applied.
```
Clean.

## Unit test results: 24/24 PASSED

```
$ npm test
> ghworkflow@0.1.0 test
> vitest run

 RUN  v2.1.9

 ✓ tests/store/workflow-run-repository.test.ts (5 tests)
 ✓ tests/collector/collector.test.ts (6 tests)
 ✓ tests/report/reporter.test.ts (6 tests)
 ✓ tests/cli/cli-runner.test.ts (7 tests)

 Test Files  4 passed (4)
      Tests  24 passed (24)
```

| Test file | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|
| `tests/cli/cli-runner.test.ts` | 7 | 7 | 0 | 0 |
| `tests/report/reporter.test.ts` | 6 | 6 | 0 | 0 |
| `tests/store/workflow-run-repository.test.ts` | 5 | 5 | 0 | 0 |
| `tests/collector/collector.test.ts` | 6 | 6 | 0 | 0 |
| **Total** | **24** | **24** | **0** | **0** |

(24th test added in this stage: a `--help` regression test, see "Bug
found and fixed in this stage" below.)

A few expected stderr lines appear during the collector suite (retry
diagnostic output per the `--verbose`/`--debug` feature, and `msw`'s
mock-server request logs for the 429/401/403 fixture scenarios) — these
are the tests intentionally exercising retry/fail-fast paths, not
failures. One Node deprecation warning (`DEP0169 url.parse()`) surfaces
during the reporter suite from a transitive dependency; informational
only, no test impact.

## Integration / performance / security test results

Not applicable — see `unit-test-instructions.md`'s closing section for
why these test types were not generated at this stage/strategy.

## Coverage report

No coverage tool run (Minimal strategy sets no numeric floor; `team.md`
confirms no 80%-line-coverage requirement at workshop scope). Coverage is
expressed qualitatively via the FR/BR traceability table in
`unit-test-instructions.md`.

## Build verification (Step: manual smoke)

```
$ node dist/cli/index.js --help
Usage: ghworkflow [options] [command]
...
$ echo $?
0
```
Confirms the compiled bin entry loads without a runtime import error and
`commander` registers both subcommands.

**Bug found and fixed in this stage:** the code-generation stage's
`CliRunner.run()` suppressed ALL commander output (`configureOutput`'s
`writeOut`/`writeErr` were both no-ops) and treated any thrown
`exitOverride` error identically — so `--help`/`-h` printed the
"missing required argument --repo" usage error (exit code 1) instead of
actual help text (exit code 0), a regression from `mockups.md`'s CLI
contract that the code-generation reviewer's test suite didn't catch
(no test exercised `--help`). Fixed by forwarding `writeOut` to
`this.stdout` (so help/version text renders) while keeping `writeErr`
suppressed (so BR15's single custom usage-error message is never
duplicated by commander's own "error: required option..." text), and by
detecting `commander.helpDisplayed`/`commander.version` error codes to
return `ExitCode.Success` instead of falling through to the usage-error
path. Re-verified: `node dist/cli/index.js --help` and
`node dist/cli/index.js collect --help` both print real help text and
exit 0; `node dist/cli/index.js` (no args) still prints the single
BR15 usage-error message and exits with `ExitCode.Usage`. Full test
suite re-run clean after the fix (23/23, see above).
