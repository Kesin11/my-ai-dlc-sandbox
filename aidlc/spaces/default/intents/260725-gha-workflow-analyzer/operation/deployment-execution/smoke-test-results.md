# Smoke Test Results — GitHub Actions Workflow Run Analyzer CLI

> Executed against the freshly built `dist/cli/index.js` (see
> `deployment-log.md`), invoked from a clean directory outside the repo
> (`/tmp/ghworkflow-smoke`) to simulate a real end-user install — not
> `npm test`'s unit tests, which run against TypeScript sources directly.

## Test 1: `--help` — exit 0, real help text

```
$ node dist/cli/index.js --help
Usage: ghworkflow [options] [command]

Options:
  -h, --help         display help for command

Commands:
  collect [options]
  report [options]
  help [command]     display help for command
$ echo $?
0
```
PASS. Confirms the `build-and-test` stage's `--help` fix survives an
independent fresh build.

## Test 2: `collect` with no `--repo` — usage error, exit 1

```
$ node dist/cli/index.js collect
Error: missing required argument --repo <owner/repo>.
Usage: ghworkflow collect --repo <owner/repo>
$ echo $?
1
```
PASS. Matches `mockups.md`'s usage-error state verbatim (BR15: fails
before any Collector/Reporter call).

## Test 3: `report` against an empty store — exit 4 (report-error)

```
$ node dist/cli/index.js report --repo owner/repo
Error: no collected data found for owner/repo. Run `ghworkflow collect --repo owner/repo` first.
$ echo $?
4
```
PASS. Matches `mockups.md`'s empty-store state text verbatim (FR3.5);
exit code `ReportError` (4) per `exit-code.ts`'s convention.

## Test 4: `collect` against an unreachable API endpoint — retry-then-fail, exit 2

```
$ GITHUB_TOKEN=ghp_xxx_fake node dist/cli/index.js collect --repo octo/does-not-exist-xyz
[ghworkflow] page 1: retrying after failure (attempt 1, waiting 500ms)
[ghworkflow] page 1: retrying after failure (attempt 2, waiting 1000ms)
[ghworkflow] page 1: retrying after failure (attempt 3, waiting 2000ms)
Error: GitHub API request failed after repeated retries. Please try again later.
$ echo $?
2
```
PASS — and a genuinely useful end-to-end signal beyond the unit tests'
mocked HTTP layer: this sandbox has no outbound network access to the
real GitHub API, so every request failed at the transport level. The
retry loop correctly waited the exact documented delays (500ms → 1s →
2s, per `reliability-requirements.md`'s base-500ms/2x-multiplier
sequence) before giving up at the fixed 4-total-attempt count and
returning `RetryExhaustedError` → `ExitCode.ApiError` (2). The fake
token (`ghp_xxx_fake`, per `project.md`'s Forbidden-section convention)
never appeared in any output line.

## Summary

| Test | Expected | Actual | Result |
|---|---|---|---|
| `--help` | help text, exit 0 | help text, exit 0 | PASS |
| `collect` (no `--repo`) | usage error, exit 1 | usage error, exit 1 | PASS |
| `report` (empty store) | empty-store message, exit 4 | empty-store message, exit 4 | PASS |
| `collect` (network failure) | 3 retries at 500ms/1s/2s, exit 2, no token leak | exactly matched | PASS |

4/4 smoke tests passed against the built artifact, independent of the
`build-and-test` stage's own unit-test run.
