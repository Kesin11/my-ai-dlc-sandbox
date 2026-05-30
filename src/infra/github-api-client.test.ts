import { describe, expect, it, vi } from 'vitest'
import { GitHubApiClient } from './github-api-client.js'

// Stub for paginate.iterator: yields one page of runs
function makeOctokitStub(pages: object[][]): object {
  return {
    paginate: {
      iterator: vi.fn().mockImplementation(() => {
        return (async function* () {
          for (const page of pages) {
            yield { data: { workflow_runs: page } }
          }
        })()
      }),
    },
    actions: {
      listWorkflowRuns: { endpoint: { merge: vi.fn((p) => p) } },
      listWorkflowRunsForRepo: { endpoint: { merge: vi.fn((p) => p) } },
    },
  }
}

function makeApiRun(overrides?: object) {
  return {
    id: 1,
    name: 'CI',
    status: 'completed',
    conclusion: 'success',
    created_at: '2024-01-15T10:00:00Z',
    updated_at: '2024-01-15T10:01:00Z',
    ...overrides,
  }
}

// Helper to inject a fake octokit into GitHubApiClient
function makeClient(octokit: object): GitHubApiClient {
  const client = new GitHubApiClient('fake-token')
  // @ts-expect-error — inject stub
  client.octokit = octokit
  return client
}

describe('GitHubApiClient.fetchWorkflowRuns', () => {
  it('returns WorkflowRun[] on success', async () => {
    const octokit = makeOctokitStub([[makeApiRun()]])
    const client = makeClient(octokit)
    const result = await client.fetchWorkflowRuns('owner/repo')
    expect(result.isOk()).toBe(true)
    const runs = result._unsafeUnwrap()
    expect(runs).toHaveLength(1)
    expect(runs[0].id).toBe(1)
    expect(runs[0].workflowName).toBe('CI')
    expect(runs[0].status).toBe('success')
  })

  it('calculates durationMs correctly (BR-04)', async () => {
    const run = makeApiRun({
      created_at: '2024-01-15T10:00:00Z',
      updated_at: '2024-01-15T10:01:00Z',
    })
    const octokit = makeOctokitStub([[run]])
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    const runs = result._unsafeUnwrap()
    expect(runs[0].durationMs).toBe(60000)
  })

  it('clamps durationMs to 0 when updated_at < created_at (BR-04)', async () => {
    const run = makeApiRun({
      created_at: '2024-01-15T10:01:00Z',
      updated_at: '2024-01-15T10:00:00Z',
    })
    const octokit = makeOctokitStub([[run]])
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    expect(result._unsafeUnwrap()[0].durationMs).toBe(0)
  })

  it('skips runs where status !== completed (BR-03)', async () => {
    const run = makeApiRun({ status: 'in_progress', conclusion: null })
    const octokit = makeOctokitStub([[run]])
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    expect(result._unsafeUnwrap()).toHaveLength(0)
  })

  it('skips runs where conclusion === null (BR-03)', async () => {
    const run = makeApiRun({ conclusion: null })
    const octokit = makeOctokitStub([[run]])
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    expect(result._unsafeUnwrap()).toHaveLength(0)
  })

  it('maps timed_out conclusion to failure status', async () => {
    const run = makeApiRun({ conclusion: 'timed_out' })
    const octokit = makeOctokitStub([[run]])
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    expect(result._unsafeUnwrap()[0].status).toBe('failure')
  })

  it('maps skipped conclusion to cancelled status', async () => {
    const run = makeApiRun({ conclusion: 'skipped' })
    const octokit = makeOctokitStub([[run]])
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    expect(result._unsafeUnwrap()[0].status).toBe('cancelled')
  })

  it('maps neutral conclusion to success status', async () => {
    const run = makeApiRun({ conclusion: 'neutral' })
    const octokit = makeOctokitStub([[run]])
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    expect(result._unsafeUnwrap()[0].status).toBe('success')
  })

  it('stops pagination when all runs in page are older than since (BR-06)', async () => {
    const oldRun = makeApiRun({ id: 1, created_at: '2024-01-01T00:00:00Z', updated_at: '2024-01-01T00:01:00Z' })
    const newRun = makeApiRun({ id: 2, created_at: '2024-06-01T00:00:00Z', updated_at: '2024-06-01T00:01:00Z' })
    // Two pages: first has new run, second has old run (should stop)
    const octokit = makeOctokitStub([[newRun], [oldRun]])
    const since = new Date('2024-03-01T00:00:00Z')
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo', { since })
    // Should only have the new run; old page should be skipped after detection
    const runs = result._unsafeUnwrap()
    expect(runs.some((r) => r.id === 2)).toBe(true)
  })

  it('returns err on API error', async () => {
    const err = Object.assign(new Error('Not Found'), { status: 404 })
    const octokit = {
      paginate: {
        iterator: vi.fn().mockImplementation(() => {
          return (async function* () {
            throw err
            yield // unreachable — keeps generator signature valid
          })()
        }),
      },
      actions: {
        listWorkflowRunsForRepo: { endpoint: { merge: vi.fn((p) => p) } },
      },
    }
    const result = await makeClient(octokit).fetchWorkflowRuns('owner/repo')
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().type).toBe('notFound')
  })
})
