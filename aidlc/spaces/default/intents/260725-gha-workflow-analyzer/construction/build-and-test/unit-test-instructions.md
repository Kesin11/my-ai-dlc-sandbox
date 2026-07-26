# Unit Test Instructions — GitHub Actions Workflow Run Analyzer CLI

> Test strategy: **Minimal** (per `aidlc-state.md` / `team.md`'s Testing
> Posture) — unit tests only, requirement-driven (~1 test per requirement,
> happy-path floor per component). Source: `code-generation-plan.md` Steps
> 4/6/8/10, `code-summary.md`.

## Test framework setup

`vitest` (config: `vitest.config.ts` at workspace root). No global setup
file required — each test file manages its own fixtures/mocks inline.

- **Storage tests** (`tests/store/`): real embedded DuckDB against a
  temp-file database per test (no mocking, per `team.md`'s integration-
  style storage testing posture).
- **Collector tests** (`tests/collector/`): HTTP-level mocking via `msw`,
  intercepting the `@octokit` client's underlying HTTP calls — never a
  hand-rolled stub of the octokit client itself.
- **Report tests** (`tests/report/`): golden-file/snapshot assertions
  with `generatedAt` and any non-deterministic ordering normalized before
  comparison, per `team.md`'s snapshot-test strategy.
- **CLI tests** (`tests/cli/`): exit-code and stdout/stderr shape
  assertions against `CliRunner.run(argv)`.

Test fixtures use only obviously-fake tokens (`ghp_xxx_fake`) — never a
real-looking token, per `project.md`'s Forbidden section.

## How to run

```bash
npm test                     # vitest run — full suite, single pass
npx vitest run tests/store/  # scope to one layer
npx vitest --watch           # watch mode during development
```

## Expected coverage (Minimal strategy — no numeric floor)

No 80%-line-coverage floor applies at workshop scope (`team.md`'s Testing
Posture explicitly excludes it). Coverage is expressed as: every FR/BR
this unit implements has at least one asserting test, plus a happy-path
test per component. Current actual coverage (24 tests, all passing):

| Layer | File | Tests | Traces |
|---|---|---|---|
| Storage | `tests/store/workflow-run-repository.test.ts` | 5 | FR2.1–FR2.3, first-ever-collection, transactional save+query round-trip (incl. `startedAt` persistence), empty-store `Ok([])`, storage error surfaced as `Result` |
| Collector | `tests/collector/collector.test.ts` | 6 | FR1.5, NFR2, NFR3, BR2, BR4, BR17 — dedup skip, multi-page pagination, retry-then-succeed on 429, fail-fast on 401 (no retry), token never leaked, storage failure propagates as `StorageError` |
| Reporter | `tests/report/reporter.test.ts` | 6 | FR3.1–FR3.5, BR7–BR10, BR13, BR14 — empty store, zero-success/all-cancelled 0%/0%/100%, HTML+JSON both written, one format's failure doesn't skip the other, multi-run BR13 mean-averaging regression test, storage-failure-through-Reporter path |
| CLI | `tests/cli/cli-runner.test.ts` | 7 | FR4.1, FR4.2, BR15, BR16 — usage error before dispatch, `collect`/`report` happy-path output+exit code, partial report failure still exits report-error, storage-error exit code distinct from report-error, `--help` exits Success with real help text (build-and-test regression test) |

## Test data management

- Storage tests create a fresh temp DuckDB file per test (cleaned up in
  an `afterEach`) — no shared/persistent test database.
- Collector tests register `msw` HTTP handlers per test case (no shared
  mutable fixture state across tests).
- Report tests use small, fixed in-memory `WorkflowRun[]` fixtures
  defined inline in the test file — no external fixture files.
- No environment setup beyond what `vitest.config.ts` already wires;
  `GITHUB_TOKEN` is never read from the real environment in tests
  (collector tests inject a fake token directly).

## Integration / performance / security test instructions — not generated

Per the Minimal test strategy, this stage generates unit tests only.
`integration-test-instructions.md`, `performance-test-instructions.md`,
and `security-test-instructions.md` are intentionally not produced:

- No cross-unit integration surface exists (`unit-of-work.md`: this
  intent has exactly one Unit, `cli-analyzer`) — the layer boundaries
  within that Unit are already exercised by the unit tests above (e.g.
  the CLI tests exercise `CliRunner` calling into `Collector`/`Reporter`
  through their real interfaces, not mocks of them).
- `performance-design.md` fixed no dedicated performance design or
  target (NFR1 sets no latency/throughput number) — nothing to test
  against.
- `security-design.md`'s credential-handling requirement is already
  covered by a dedicated unit test (`collector.test.ts`: "never includes
  the token in any error message"); no separate SAST/DAST/auth-testing
  surface exists for a local, no-server, no-auth-boundary CLI.
