**Collaborator:** aidlc-quality-agent

## Contribution

Assessment of the lead's draft Testing Posture section, from a QA/coverage/CI-gate
perspective, calibrated to this being a **Minimal test-strategy, workshop-scope**
project per the current state.

### Scope-tier consequence the draft leaves implicit

Org.md's Testing Posture default is scope-branched: `mvp`/`enterprise`/`feature`/`infra`
carry an 80% coverage floor gated in CI, while `poc`/`refactor`/`workshop` require only
that "the existing test suite remains green — no new test floor required." The lead's
draft correctly keeps this generic pending interview confirmation, but for a
**workshop-scope** project specifically, the practical effect worth stating explicitly
is: because this is greenfield (no existing suite), "remains green" is vacuously
satisfied from day one — there is no coverage percentage gate to enforce, and none
should be inferred from the org default's mvp/feature branch. Recommend the
confirmed `team-practices.md` say so explicitly, so a later stage doesn't
accidentally inherit the 80%-floor language by association.

### Coverage tooling

No coverage tool is named yet, correctly deferred alongside the Code Style
section's open tech-stack decision (TS → c8/vitest coverage or nyc, Python →
pytest-cov, Go → built-in `go test -cover`). This is a legitimate gap, not an
omission — bind the coverage tool choice to whatever the tech-stack decision
lands on. At workshop scope, coverage reporting can be informational only
(no blocking threshold); recommend confirming this explicitly at interview
rather than leaving it silently unspecified.

### CI quality gates

Workshop scope does not mandate a coverage gate, but it does not mean "no CI
at all." Given this project ingests and analyzes GitHub Actions workflow-run
data, dogfooding its own CI (already flagged in evidence.md) is a strong
signal that at minimum a lint + build + "existing tests green" gate should
run in CI from the first Bolt — otherwise the project's own analyzer would
have nothing to analyze, and regressions in the walking-skeleton path go
undetected. Recommend: CI gate = lint + build + test-suite-green, no
coverage threshold, at workshop tier.

### Test/code patterns given this project's three external boundaries

The draft's adaptation note correctly identifies GitHub API, DuckDB, and
report generation as the three boundaries needing distinct test treatment.
Sharpening each:

- **GitHub Actions API (external, network)**: tests must not make live API
  calls — no live token dependency in CI. Use recorded-fixture or
  mock-HTTP-layer mocking (e.g. `nock`/MSW for TypeScript, `responses`/VCR
  for Python) at the HTTP boundary, not hand-rolled stubs of the client
  library, so the tests also catch request-shape regressions.
- **DuckDB (embedded, local)**: unlike the API boundary, this does not need
  mocking — DuckDB is embeddable and fast to instantiate in-memory or against
  a temp file. Favor real integration tests against a real (ephemeral)
  DuckDB instance over mocking the query layer; mocking here would mostly
  test the mock, not the SQL.
- **Report generation (HTML/JSON output)**: golden-file/snapshot tests are
  appropriate, but the draft should flag the determinism risk up front —
  timestamps, row ordering, and any non-deterministic iteration (e.g. map/
  object key order) will make snapshots flaky unless normalized or the
  report generator accepts an injectable clock/sort order. This is worth
  surfacing now so it isn't discovered mid-Bolt.

### Gaps for the human interview to resolve

1. Confirm the workshop-scope testing floor explicitly ("existing suite
   green, no new floor") rather than leaving the branch implicit.
2. Confirm whether CI runs at all pre-first-release, and what gate it
   enforces (recommend: lint + build + tests-green, no coverage %).
3. Test framework/coverage tool choice — deferred to the tech-stack
   decision, same dependency as Code Style.
4. Confirm the walking-skeleton Bolt (if it runs) is expected to include
   its own smoke test of the fetch → persist → render path, since that
   would be the first test file in the repo and sets the pattern others
   follow.
5. Confirm the GitHub API mocking strategy (fixture-based vs. live sandbox
   account) — this is a real design decision, not just a testing detail,
   since it affects whether CI needs any GitHub token/secret at all.

## Positions

AGREE: The draft's generic, scope-deferred phrasing for Testing Posture is
the right call this early — asserting a coverage % or framework before the
tech stack and scope are confirmed would overreach the stage's mandate.

AGREE: Identifying GitHub API mocking, DuckDB, and report-generation
snapshot testing as the three areas needing targeted test design is the
correct shape of concern for this project.

OBJECT: The draft doesn't state the practical consequence of workshop scope
(no coverage floor, vacuous "remains green" for a greenfield repo) explicitly
enough — leaving it implicit risks a later stage defaulting to the org.md
80%-floor language meant for mvp/feature/infra tier; recommend making this
one sentence explicit in the confirmed team-practices.md.

OBJECT: The draft doesn't flag that CI should still run a minimal lint/build/
test gate even at workshop scope (distinct from a coverage gate) — "no new
test floor" should not be read as "no CI," especially for a project that
dogfoods its own GitHub Actions analysis.
