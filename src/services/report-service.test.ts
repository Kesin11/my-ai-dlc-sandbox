import { describe, expect, it, vi } from 'vitest'
import { okAsync, errAsync } from 'neverthrow'
import { ReportService } from './report-service.js'
import type { DailyAggregation, ReportCommandOptions } from '../types.js'

function makeOptions(overrides?: Partial<ReportCommandOptions>): ReportCommandOptions {
  return {
    dbPath: ':memory:',
    format: 'json',
    from: new Date('2024-01-01T00:00:00Z'),
    to: new Date('2024-12-31T23:59:59Z'),
    ...overrides,
  }
}

function makeAgg(overrides?: Partial<DailyAggregation>): DailyAggregation {
  return {
    date: '2024-01-15',
    workflowName: 'CI',
    medianDurationMs: 60000,
    p95DurationMs: 120000,
    maxDurationMs: 180000,
    successRate: 0.9,
    totalRuns: 10,
    successCount: 9,
    failureCount: 1,
    cancelledCount: 0,
    lowDataWarning: false,
    ...overrides,
  }
}

function makeStore(aggs: DailyAggregation[] = [], overrides?: object) {
  return {
    initialize: vi.fn().mockReturnValue(okAsync(undefined)),
    queryWorkflowRuns: vi.fn().mockReturnValue(okAsync(aggs)),
    close: vi.fn().mockReturnValue(okAsync(undefined)),
    ...overrides,
  }
}

describe('ReportService', () => {
  it('returns json format when format=json', async () => {
    const service = new ReportService(makeStore([makeAgg()]) as never)
    const result = await service.run(makeOptions({ format: 'json' }))
    expect(result.isOk()).toBe(true)
    expect(result._unsafeUnwrap().format).toBe('json')
  })

  it('returns html format when format=html', async () => {
    const service = new ReportService(makeStore([makeAgg()]) as never)
    const result = await service.run(makeOptions({ format: 'html' }))
    expect(result.isOk()).toBe(true)
    expect(result._unsafeUnwrap().format).toBe('html')
  })

  it('returns empty report when no data', async () => {
    const service = new ReportService(makeStore([]) as never)
    const result = await service.run(makeOptions({ format: 'html' }))
    expect(result._unsafeUnwrap().content).toContain('No data found for this period.')
  })

  it('returns storage err when store.initialize fails', async () => {
    const store = makeStore([], {
      initialize: vi.fn().mockReturnValue(errAsync({ type: 'init', message: 'db error' })),
    })
    const service = new ReportService(store as never)
    const result = await service.run(makeOptions())
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().kind).toBe('storage')
  })

  it('returns storage err when queryWorkflowRuns fails', async () => {
    const store = makeStore([], {
      queryWorkflowRuns: vi.fn().mockReturnValue(errAsync({ type: 'query', message: 'query failed' })),
    })
    const service = new ReportService(store as never)
    const result = await service.run(makeOptions())
    expect(result.isErr()).toBe(true)
    expect(result._unsafeUnwrapErr().kind).toBe('storage')
  })

  it('uses default from/to when not specified (BR-07)', async () => {
    const store = makeStore()
    const service = new ReportService(store as never)
    await service.run({ dbPath: ':memory:', format: 'json' })
    const [callArg] = store.queryWorkflowRuns.mock.calls[0]
    expect(callArg.from).toBeInstanceOf(Date)
    expect(callArg.to).toBeInstanceOf(Date)
    // from should be 3 days ago at 00:00:00; allow up to 24h variance for time-of-day offset
    const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000
    expect(Math.abs(callArg.from.getTime() - threeDaysAgo)).toBeLessThan(24 * 60 * 60 * 1000)
  })

  it('passes workflow filter when specified', async () => {
    const store = makeStore()
    const service = new ReportService(store as never)
    await service.run(makeOptions({ workflow: 'Deploy' }))
    const [callArg] = store.queryWorkflowRuns.mock.calls[0]
    expect(callArg.workflow).toBe('Deploy')
  })

  it('json output is parseable and matches aggregations', async () => {
    const agg = makeAgg()
    const service = new ReportService(makeStore([agg]) as never)
    const result = await service.run(makeOptions({ format: 'json' }))
    const parsed = JSON.parse(result._unsafeUnwrap().content)
    expect(parsed[0].workflowName).toBe(agg.workflowName)
    expect(parsed[0].totalRuns).toBe(agg.totalRuns)
  })
})
