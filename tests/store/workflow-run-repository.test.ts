import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { WorkflowRun } from '../../src/domain/types.js';
import { WorkflowRunRepository } from '../../src/store/workflow-run-repository.js';

const repo = { owner: 'octo', repo: 'demo' };

function makeRun(id: number): WorkflowRun {
  return {
    id,
    workflowName: 'CI',
    trigger: 'push',
    conclusion: 'success',
    durationMs: 1000,
    reRunCount: 0,
    jobs: [{ name: 'build', durationMs: 500, steps: [{ name: 'checkout', durationMs: 100 }] }],
    startedAt: '2026-07-25T00:00:00.000Z',
  };
}

describe('WorkflowRunRepository', () => {
  let tempDir: string;
  let dbPath: string;
  let repository: WorkflowRunRepository;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'ghworkflow-test-'));
    dbPath = join(tempDir, 'data.duckdb');
    repository = new WorkflowRunRepository(dbPath, repo);
  });

  afterEach(async () => {
    await repository.close();
    await rm(tempDir, { recursive: true, force: true });
  });

  it('first-ever collection: findExistingRunIds returns an empty set', async () => {
    const result = await repository.findExistingRunIds(repo);
    expect(result.isOk()).toBe(true);
    expect(result._unsafeUnwrap().size).toBe(0);
  });

  it('transactional save + query round-trip preserves nested job/step data', async () => {
    const runs = [makeRun(1), makeRun(2)];
    const saveResult = await repository.saveRuns(runs);
    expect(saveResult.isOk()).toBe(true);

    const queryResult = await repository.queryRunsByRepo(repo);
    expect(queryResult.isOk()).toBe(true);
    const stored = queryResult._unsafeUnwrap();
    expect(stored).toHaveLength(2);
    expect(stored.map((r) => r.id).sort()).toEqual([1, 2]);
    const first = stored.find((r) => r.id === 1);
    expect(first?.jobs).toEqual(runs[0]?.jobs);
    expect(first?.startedAt).toBe(runs[0]?.startedAt);

    const idsResult = await repository.findExistingRunIds(repo);
    expect(idsResult._unsafeUnwrap()).toEqual(new Set([1, 2]));
  });

  it('queryRunsByRepo on an empty store returns Ok([])', async () => {
    const result = await repository.queryRunsByRepo(repo);
    expect(result.isOk()).toBe(true);
    expect(result._unsafeUnwrap()).toEqual([]);
  });

  it('surfaces a storage error as a Result when the DB path is not writable', async () => {
    const badRepository = new WorkflowRunRepository(
      '/nonexistent-root/definitely/not/writable.duckdb',
      repo,
    );
    const result = await badRepository.findExistingRunIds(repo);
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.kind).toBe('StorageError');
    }
  });

  it('queryRunsByRepo orders most-recent-first (highest run ID first)', async () => {
    await repository.saveRuns([makeRun(5), makeRun(1), makeRun(3)]);
    const result = await repository.queryRunsByRepo(repo);
    expect(result._unsafeUnwrap().map((r) => r.id)).toEqual([5, 3, 1]);
  });
});
