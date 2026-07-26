import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Collector } from '../../src/collector/collector.js';
import type { WorkflowRunRepository } from '../../src/store/workflow-run-repository.js';

// Test fixtures use obviously-fake tokens (team.md's Forbidden section).
const FAKE_TOKEN = 'ghp_xxx_fake';

const repo = { owner: 'octo', repo: 'demo' };

function makeGithubRun(id: number, overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id,
    name: 'CI',
    event: 'push',
    status: 'completed',
    conclusion: 'success',
    run_started_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:01:00Z',
    run_attempt: 1,
    ...overrides,
  };
}

function jobsResponse() {
  return { jobs: [] };
}

function fakeRepository() {
  return {
    findExistingRunIds: vi.fn(),
    saveRuns: vi.fn(),
    queryRunsByRepo: vi.fn(),
    close: vi.fn(),
  } as unknown as WorkflowRunRepository;
}

const server = setupServer();

describe('Collector', () => {
  const originalToken = process.env.GITHUB_TOKEN;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());

  beforeEach(() => {
    process.env.GITHUB_TOKEN = FAKE_TOKEN;
  });

  afterEach(() => {
    server.resetHandlers();
    process.env.GITHUB_TOKEN = originalToken;
  });

  it('dedup: skips run IDs already collected', async () => {
    const repository = fakeRepository();
    (repository.findExistingRunIds as ReturnType<typeof vi.fn>).mockResolvedValue({
      isErr: () => false,
      isOk: () => true,
      value: new Set([1]),
    });
    let savedRuns: unknown;
    (repository.saveRuns as ReturnType<typeof vi.fn>).mockImplementation(async (runs) => {
      savedRuns = runs;
      return { isErr: () => false, isOk: () => true, value: undefined };
    });

    server.use(
      http.get('https://api.github.com/repos/octo/demo/actions/runs', () =>
        HttpResponse.json({
          total_count: 2,
          workflow_runs: [makeGithubRun(1), makeGithubRun(2)],
        }),
      ),
      http.get('https://api.github.com/repos/octo/demo/actions/runs/2/jobs', () =>
        HttpResponse.json(jobsResponse()),
      ),
    );

    const collector = new Collector(repository, '/tmp/data.duckdb');
    const result = await collector.collectRuns(repo, { onProgress: () => {} });

    expect(result.isOk()).toBe(true);
    expect((savedRuns as { id: number }[]).map((r) => r.id)).toEqual([2]);
    // Reviewer finding 1: `startedAt` must be captured, not discarded.
    expect((savedRuns as { startedAt: string }[])[0]?.startedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('pagination: completes across multiple pages', async () => {
    const repository = fakeRepository();
    (repository.findExistingRunIds as ReturnType<typeof vi.fn>).mockResolvedValue({
      isErr: () => false,
      isOk: () => true,
      value: new Set(),
    });
    let savedRuns: unknown;
    (repository.saveRuns as ReturnType<typeof vi.fn>).mockImplementation(async (runs) => {
      savedRuns = runs;
      return { isErr: () => false, isOk: () => true, value: undefined };
    });

    server.use(
      http.get('https://api.github.com/repos/octo/demo/actions/runs', ({ request }) => {
        const url = new URL(request.url);
        const page = url.searchParams.get('page');
        if (page === '2') {
          return HttpResponse.json({ total_count: 3, workflow_runs: [makeGithubRun(3)] });
        }
        return HttpResponse.json({
          total_count: 3,
          workflow_runs: [makeGithubRun(1), makeGithubRun(2)],
        });
      }),
      http.get('https://api.github.com/repos/octo/demo/actions/runs/:id/jobs', () =>
        HttpResponse.json(jobsResponse()),
      ),
    );

    const onProgress = vi.fn();
    const collector = new Collector(repository, '/tmp/data.duckdb');
    const result = await collector.collectRuns(repo, { onProgress });

    expect(result.isOk()).toBe(true);
    expect((savedRuns as { id: number }[]).map((r) => r.id).sort()).toEqual([1, 2, 3]);
    expect(onProgress).toHaveBeenCalledTimes(2);
  });

  it('retries on 429 then succeeds', async () => {
    const repository = fakeRepository();
    (repository.findExistingRunIds as ReturnType<typeof vi.fn>).mockResolvedValue({
      isErr: () => false,
      isOk: () => true,
      value: new Set(),
    });
    (repository.saveRuns as ReturnType<typeof vi.fn>).mockResolvedValue({
      isErr: () => false,
      isOk: () => true,
      value: undefined,
    });

    let attempts = 0;
    server.use(
      http.get('https://api.github.com/repos/octo/demo/actions/runs', () => {
        attempts += 1;
        if (attempts === 1) {
          return new HttpResponse(null, { status: 429 });
        }
        return HttpResponse.json({ total_count: 1, workflow_runs: [makeGithubRun(1)] });
      }),
      http.get('https://api.github.com/repos/octo/demo/actions/runs/1/jobs', () =>
        HttpResponse.json(jobsResponse()),
      ),
    );

    const collector = new Collector(repository, '/tmp/data.duckdb');
    const result = await collector.collectRuns(repo, { onProgress: () => {} });

    expect(attempts).toBe(2);
    expect(result.isOk()).toBe(true);
  });

  it('fails fast on 401 without retrying', async () => {
    const repository = fakeRepository();
    (repository.findExistingRunIds as ReturnType<typeof vi.fn>).mockResolvedValue({
      isErr: () => false,
      isOk: () => true,
      value: new Set(),
    });

    let attempts = 0;
    server.use(
      http.get('https://api.github.com/repos/octo/demo/actions/runs', () => {
        attempts += 1;
        return new HttpResponse(null, { status: 401 });
      }),
    );

    const collector = new Collector(repository, '/tmp/data.duckdb');
    const result = await collector.collectRuns(repo, { onProgress: () => {} });

    expect(attempts).toBe(1);
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.kind).toBe('AuthError');
      expect(result.error.message).not.toContain(FAKE_TOKEN);
    }
  });

  it('never includes the token in any error message', async () => {
    const repository = fakeRepository();
    (repository.findExistingRunIds as ReturnType<typeof vi.fn>).mockResolvedValue({
      isErr: () => false,
      isOk: () => true,
      value: new Set(),
    });

    server.use(
      http.get('https://api.github.com/repos/octo/demo/actions/runs', () =>
        HttpResponse.json({ message: `bad credentials: ${FAKE_TOKEN}` }, { status: 403 }),
      ),
    );

    const collector = new Collector(repository, '/tmp/data.duckdb');
    const result = await collector.collectRuns(repo, { onProgress: () => {} });

    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(JSON.stringify(result.error)).not.toContain(FAKE_TOKEN);
    }
  });

  it('propagates a storage failure from findExistingRunIds as StorageError', async () => {
    const repository = fakeRepository();
    (repository.findExistingRunIds as ReturnType<typeof vi.fn>).mockResolvedValue({
      isErr: () => true,
      isOk: () => false,
      error: { kind: 'StorageError', message: 'disk full' },
    });

    const collector = new Collector(repository, '/tmp/data.duckdb');
    const result = await collector.collectRuns(repo, { onProgress: () => {} });

    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.kind).toBe('StorageError');
    }
  });
});
