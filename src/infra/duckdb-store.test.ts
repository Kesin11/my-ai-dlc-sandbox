import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DuckDbStore } from './duckdb-store.js'
import type { QueryOptions, WorkflowRun } from '../types.js'

function makeRun(overrides: Partial<WorkflowRun> & { id: number }): WorkflowRun {
  return {
    repo: 'owner/repo',
    workflowName: 'CI',
    status: 'success',
    durationMs: 60000,
    createdAt: new Date('2024-01-15T10:00:00Z'),
    ...overrides,
  }
}

function makeQueryOptions(overrides?: Partial<QueryOptions>): QueryOptions {
  return {
    repo: 'owner/repo',
    from: new Date('2024-01-01T00:00:00Z'),
    to: new Date('2024-12-31T23:59:59Z'),
    ...overrides,
  }
}

describe('DuckDbStore', () => {
  let store: DuckDbStore

  beforeEach(async () => {
    store = new DuckDbStore()
    const result = await store.initialize(':memory:')
    expect(result.isOk()).toBe(true)
  })

  afterEach(async () => {
    await store.close()
  })

  describe('initialize', () => {
    it('returns ok on success', async () => {
      const s = new DuckDbStore()
      const result = await s.initialize(':memory:')
      expect(result.isOk()).toBe(true)
      await s.close()
    })
  })

  describe('upsertWorkflowRuns', () => {
    it('inserts runs and allows querying them back', async () => {
      const runs = [makeRun({ id: 1 }), makeRun({ id: 2 })]
      const upsertResult = await store.upsertWorkflowRuns(runs)
      expect(upsertResult.isOk()).toBe(true)

      const queryResult = await store.queryWorkflowRuns(makeQueryOptions())
      expect(queryResult.isOk()).toBe(true)
      const aggs = queryResult._unsafeUnwrap()
      expect(aggs).toHaveLength(1)
      expect(aggs[0].totalRuns).toBe(2)
    })

    it('upserts (INSERT OR REPLACE) on duplicate id (BR-05)', async () => {
      await store.upsertWorkflowRuns([makeRun({ id: 1, status: 'failure' })])
      await store.upsertWorkflowRuns([makeRun({ id: 1, status: 'success' })])

      const result = await store.queryWorkflowRuns(makeQueryOptions())
      const aggs = result._unsafeUnwrap()
      expect(aggs[0].totalRuns).toBe(1)
      expect(aggs[0].successCount).toBe(1)
      expect(aggs[0].failureCount).toBe(0)
    })

    it('returns ok for empty array', async () => {
      const result = await store.upsertWorkflowRuns([])
      expect(result.isOk()).toBe(true)
    })

    it('handles multiple status values correctly', async () => {
      const runs = [
        makeRun({ id: 1, status: 'success' }),
        makeRun({ id: 2, status: 'failure' }),
        makeRun({ id: 3, status: 'cancelled' }),
      ]
      await store.upsertWorkflowRuns(runs)

      const result = await store.queryWorkflowRuns(makeQueryOptions())
      const agg = result._unsafeUnwrap()[0]
      expect(agg.successCount + agg.failureCount + agg.cancelledCount).toBe(agg.totalRuns)
      expect(agg.successCount).toBe(1)
      expect(agg.failureCount).toBe(1)
      expect(agg.cancelledCount).toBe(1)
    })
  })

  describe('queryWorkflowRuns', () => {
    beforeEach(async () => {
      await store.upsertWorkflowRuns([
        makeRun({ id: 1, workflowName: 'CI', durationMs: 60000, createdAt: new Date('2024-01-15T10:00:00Z') }),
        makeRun({ id: 2, workflowName: 'CI', durationMs: 90000, createdAt: new Date('2024-01-15T12:00:00Z') }),
        makeRun({ id: 3, workflowName: 'Deploy', durationMs: 120000, createdAt: new Date('2024-01-15T08:00:00Z') }),
        makeRun({ id: 4, workflowName: 'CI', durationMs: 70000, createdAt: new Date('2024-01-16T10:00:00Z') }),
      ])
    })

    it('returns aggregations grouped by date and workflow', async () => {
      const result = await store.queryWorkflowRuns(makeQueryOptions())
      const aggs = result._unsafeUnwrap()
      expect(aggs.length).toBeGreaterThanOrEqual(3)
    })

    it('filters by date range', async () => {
      const result = await store.queryWorkflowRuns(makeQueryOptions({
        from: new Date('2024-01-16T00:00:00Z'),
        to: new Date('2024-01-16T23:59:59Z'),
      }))
      const aggs = result._unsafeUnwrap()
      expect(aggs).toHaveLength(1)
      expect(aggs[0].workflowName).toBe('CI')
    })

    it('filters by workflow name when specified', async () => {
      const result = await store.queryWorkflowRuns(makeQueryOptions({ workflow: 'Deploy' }))
      const aggs = result._unsafeUnwrap()
      expect(aggs).toHaveLength(1)
      expect(aggs[0].workflowName).toBe('Deploy')
    })

    it('returns empty array when no runs match', async () => {
      const result = await store.queryWorkflowRuns(makeQueryOptions({
        from: new Date('2025-01-01T00:00:00Z'),
        to: new Date('2025-12-31T23:59:59Z'),
      }))
      expect(result._unsafeUnwrap()).toEqual([])
    })

    it('sets lowDataWarning=true when totalRuns < 5', async () => {
      const result = await store.queryWorkflowRuns(makeQueryOptions({ workflow: 'Deploy' }))
      const agg = result._unsafeUnwrap()[0]
      expect(agg.totalRuns).toBe(1)
      expect(agg.lowDataWarning).toBe(true)
    })

    it('satisfies: successRate is between 0.0 and 1.0', async () => {
      const result = await store.queryWorkflowRuns(makeQueryOptions())
      for (const agg of result._unsafeUnwrap()) {
        expect(agg.successRate).toBeGreaterThanOrEqual(0.0)
        expect(agg.successRate).toBeLessThanOrEqual(1.0)
      }
    })

    it('satisfies: medianDurationMs <= p95DurationMs <= maxDurationMs', async () => {
      const result = await store.queryWorkflowRuns(makeQueryOptions({ workflow: 'CI', from: new Date('2024-01-15T00:00:00Z'), to: new Date('2024-01-15T23:59:59Z') }))
      const agg = result._unsafeUnwrap()[0]
      expect(agg.medianDurationMs).toBeLessThanOrEqual(agg.p95DurationMs)
      expect(agg.p95DurationMs).toBeLessThanOrEqual(agg.maxDurationMs)
    })

    it('filters by repo — runs from another repo are excluded', async () => {
      await store.upsertWorkflowRuns([makeRun({ id: 99, repo: 'other/repo' })])
      const result = await store.queryWorkflowRuns(makeQueryOptions({ repo: 'other/repo' }))
      const aggs = result._unsafeUnwrap()
      expect(aggs.every((a) => a.workflowName === 'CI')).toBe(true)
    })
  })
})
