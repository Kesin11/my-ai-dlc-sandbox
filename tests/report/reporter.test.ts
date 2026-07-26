import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { err, ok } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { WorkflowRun } from '../../src/domain/types.js';
import { computeAggregates } from '../../src/report/aggregates.js';
import { Reporter } from '../../src/report/reporter.js';
import type { WorkflowRunRepository } from '../../src/store/workflow-run-repository.js';

const repo = { owner: 'octo', repo: 'demo' };
const FIXED_DATE = new Date('2026-07-25T00:00:00.000Z');

function makeRun(id: number, overrides: Partial<WorkflowRun> = {}): WorkflowRun {
  return {
    id,
    workflowName: 'CI',
    trigger: 'push',
    conclusion: 'success',
    durationMs: 1000,
    reRunCount: 0,
    jobs: [],
    startedAt: '2026-07-25T00:00:00.000Z',
    ...overrides,
  };
}

function fakeRepository(runs: WorkflowRun[]): WorkflowRunRepository {
  return {
    findExistingRunIds: async () => ok(new Set()),
    saveRuns: async () => ok(undefined),
    queryRunsByRepo: async () => ok(runs),
    close: async () => {},
  } as unknown as WorkflowRunRepository;
}

/** Reviewer finding 2: simulates a `queryRunsByRepo` storage failure. */
function failingRepository(message: string): WorkflowRunRepository {
  return {
    findExistingRunIds: async () => ok(new Set()),
    saveRuns: async () => ok(undefined),
    queryRunsByRepo: async () => err({ kind: 'StorageError' as const, message }),
    close: async () => {},
  } as unknown as WorkflowRunRepository;
}

/** Normalizes the only intentionally-variable field (generatedAt, BR14) before snapshot comparison. */
function normalizeJson(payload: string): string {
  return payload.replace(/"generatedAt":\s*"[^"]*"/, '"generatedAt": "<normalized>"');
}

function normalizeHtml(html: string): string {
  return html.replace(/Generated: [^<]*/, 'Generated: <normalized>');
}

describe('Reporter', () => {
  let tempDir: string;
  let htmlPath: string;
  let jsonPath: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'ghworkflow-report-'));
    htmlPath = join(tempDir, 'report', 'index.html');
    jsonPath = join(tempDir, 'report', 'data.json');
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('empty store returns EmptyStoreError, no files written', async () => {
    const reporter = new Reporter(fakeRepository([]), { htmlPath, jsonPath }, () => FIXED_DATE);
    const result = await reporter.generateReports(repo);
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.kind).toBe('EmptyStoreError');
      expect(result.error.message).toContain('ghworkflow collect --repo octo/demo');
    }
    await expect(readFile(htmlPath)).rejects.toThrow();
  });

  it('all-cancelled data renders 0%/0%/100% with no divide-by-zero', async () => {
    const runs = [makeRun(1, { conclusion: 'cancelled' }), makeRun(2, { conclusion: 'cancelled' })];
    const reporter = new Reporter(fakeRepository(runs), { htmlPath, jsonPath }, () => FIXED_DATE);
    const result = await reporter.generateReports(repo);
    expect(result.isOk()).toBe(true);
    const jsonContent = JSON.parse(await readFile(jsonPath, 'utf8'));
    expect(jsonContent.summary.successRate).toBe(0);
    expect(jsonContent.summary.failureRate).toBe(0);
    expect(jsonContent.summary.cancelledRate).toBe(1);
  });

  it('happy path: both HTML and JSON are written', async () => {
    const runs = [
      makeRun(1),
      makeRun(2, { conclusion: 'failure', trigger: 'pull_request' }),
      makeRun(3, { reRunCount: 2 }),
    ];
    const reporter = new Reporter(fakeRepository(runs), { htmlPath, jsonPath }, () => FIXED_DATE);
    const result = await reporter.generateReports(repo);

    expect(result.isOk()).toBe(true);
    if (result.isOk()) {
      expect(result.value.html.isOk()).toBe(true);
      expect(result.value.json.isOk()).toBe(true);
    }

    const jsonContent = await readFile(jsonPath, 'utf8');
    expect(normalizeJson(jsonContent)).toMatchSnapshot('data.json');

    const htmlContent = await readFile(htmlPath, 'utf8');
    // The HTML report inlines chart.js and per-run rows; assert structural
    // shape rather than a full-file snapshot (chart.js's bundled source
    // dominates the file and would make the snapshot unreadable/fragile).
    expect(htmlContent).toContain('<canvas id="durationTrend">');
    expect(htmlContent).toContain('<canvas id="conclusionBreakdown">');
    expect(htmlContent).toContain('<canvas id="reRunFrequency">');
    expect(htmlContent).toContain('<canvas id="triggerBreakdown">');
    expect(normalizeHtml(htmlContent)).toContain('Generated: <normalized>');
  });

  it("one format's write failure does not skip the other's Result", async () => {
    // Make the HTML path unwritable by pre-creating a directory at that exact path.
    await mkdir(htmlPath, { recursive: true });

    const runs = [makeRun(1)];
    const reporter = new Reporter(fakeRepository(runs), { htmlPath, jsonPath }, () => FIXED_DATE);
    const result = await reporter.generateReports(repo);

    expect(result.isOk()).toBe(true);
    if (result.isOk()) {
      expect(result.value.html.isErr()).toBe(true);
      expect(result.value.json.isOk()).toBe(true);
    }
    await expect(readFile(jsonPath, 'utf8')).resolves.toContain('"runs"');
  });

  it('BR13: duration trend actually averages multiple runs sharing (date, workflowName)', () => {
    // Reviewer finding 1 regression test: two "CI" runs on the same
    // calendar date must be averaged together, not treated as two
    // single-run groups (the old synthetic `run-<id>` key degenerated the
    // mean to each run's own durationMs).
    const runs = [
      makeRun(1, { durationMs: 1000, startedAt: '2026-07-25T01:00:00.000Z' }),
      makeRun(2, { durationMs: 3000, startedAt: '2026-07-25T23:00:00.000Z' }),
      // Different workflow name on the same date must not be folded in.
      makeRun(3, {
        durationMs: 9000,
        workflowName: 'Deploy',
        startedAt: '2026-07-25T12:00:00.000Z',
      }),
      // Different date must not be folded in either.
      makeRun(4, { durationMs: 5000, startedAt: '2026-07-26T01:00:00.000Z' }),
    ];

    const { durationTrend } = computeAggregates(runs);

    const ciOn25 = durationTrend.find((p) => p.date === '2026-07-25' && p.workflowName === 'CI');
    expect(ciOn25?.meanDurationMs).toBe(2000); // mean of 1000 and 3000, not either single value
    const deployOn25 = durationTrend.find(
      (p) => p.date === '2026-07-25' && p.workflowName === 'Deploy',
    );
    expect(deployOn25?.meanDurationMs).toBe(9000);
    const ciOn26 = durationTrend.find((p) => p.date === '2026-07-26' && p.workflowName === 'CI');
    expect(ciOn26?.meanDurationMs).toBe(5000);
    expect(durationTrend).toHaveLength(3);
  });

  it('reviewer finding 2: a queryRunsByRepo storage failure propagates as its own StorageError variant, not EmptyStoreError', async () => {
    const reporter = new Reporter(
      failingRepository('DuckDB file locked by another process'),
      { htmlPath, jsonPath },
      () => FIXED_DATE,
    );
    const result = await reporter.generateReports(repo);

    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.kind).toBe('StorageError');
      expect(result.error.message).toContain('DuckDB file locked by another process');
    }
    await expect(readFile(htmlPath)).rejects.toThrow();
  });
});
