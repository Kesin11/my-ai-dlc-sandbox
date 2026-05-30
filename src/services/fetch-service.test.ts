import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { okAsync, errAsync } from 'neverthrow'
import { FetchService } from './fetch-service.js'
import type { FetchCommandOptions, GitHubApiError, WorkflowRun } from '../types.js'

function makeOptions(overrides?: Partial<FetchCommandOptions>): FetchCommandOptions {
  return { repo: 'owner/repo', dbPath: ':memory:', ...overrides }
}

function makeRun(id = 1): WorkflowRun {
  return {
    id,
    repo: 'owner/repo',
    workflowName: 'CI',
    status: 'success',
    durationMs: 60000,
    createdAt: new Date('2024-01-15T10:00:00Z'),
  }
}

function makeStore(overrides?: object) {
  return {
    initialize: vi.fn().mockReturnValue(okAsync(undefined)),
    upsertWorkflowRuns: vi.fn().mockReturnValue(okAsync(undefined)),
    close: vi.fn().mockReturnValue(okAsync(undefined)),
    ...overrides,
  }
}

function makeApiClient(runs: WorkflowRun[] = []) {
  return {
    fetchWorkflowRuns: vi.fn().mockReturnValue(okAsync(runs)),
  }
}

describe('FetchService', () => {
  beforeEach(() => {
    vi.stubEnv('GITHUB_TOKEN', 'test-token')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns err when GITHUB_TOKEN is not set (BR-01)', async () => {
    vi.stubEnv('GITHUB_TOKEN', '')
    const service = new FetchService(makeStore() as never, () => makeApiClient() as never)
    const result = await service.run(makeOptions())
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().kind).toBe('fetch')
  })

  it('returns err for invalid repo format (BR-02)', async () => {
    const service = new FetchService(makeStore() as never, () => makeApiClient() as never)
    const result = await service.run(makeOptions({ repo: 'invalid-repo' }))
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().kind).toBe('fetch')
  })

  it('accepts valid owner/repo format', async () => {
    const service = new FetchService(makeStore() as never, () => makeApiClient([makeRun()]) as never)
    const result = await service.run(makeOptions({ repo: 'my-org/my-repo' }))
    expect(result.isOk()).toBe(true)
  })

  it('returns fetchedCount and savedCount on success', async () => {
    const runs = [makeRun(1), makeRun(2), makeRun(3)]
    const service = new FetchService(makeStore() as never, () => makeApiClient(runs) as never)
    const result = await service.run(makeOptions())
    const data = result._unsafeUnwrap()
    expect(data.fetchedCount).toBe(3)
    expect(data.savedCount).toBe(3)
  })

  it('returns storage err when store.initialize fails', async () => {
    const store = makeStore({
      initialize: vi.fn().mockReturnValue(errAsync({ type: 'init', message: 'db error' })),
    })
    const service = new FetchService(store as never, () => makeApiClient() as never)
    const result = await service.run(makeOptions())
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().kind).toBe('storage')
  })

  it('returns fetch err when GitHub API fails', async () => {
    const apiError: GitHubApiError = { type: 'rateLimit', message: 'rate limited' }
    const client = {
      fetchWorkflowRuns: vi.fn().mockReturnValue(errAsync(apiError)),
    }
    const service = new FetchService(makeStore() as never, () => client as never)
    const result = await service.run(makeOptions())
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().kind).toBe('fetch')
  })

  it('returns storage err when upsertWorkflowRuns fails', async () => {
    const store = makeStore({
      upsertWorkflowRuns: vi.fn().mockReturnValue(errAsync({ type: 'write', message: 'disk full' })),
    })
    const service = new FetchService(store as never, () => makeApiClient([makeRun()]) as never)
    const result = await service.run(makeOptions())
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().kind).toBe('storage')
  })

  it('passes workflow and since options to GitHubApiClient', async () => {
    const client = makeApiClient()
    const service = new FetchService(makeStore() as never, () => client as never)
    const since = new Date('2024-01-01')
    await service.run(makeOptions({ workflow: 'CI', since }))
    expect(client.fetchWorkflowRuns).toHaveBeenCalledWith('owner/repo', { workflow: 'CI', since })
  })
})
