import { describe, expect, it } from 'vitest'
import { aggregate } from './aggregation-engine.js'
import type { WorkflowRun } from '../types.js'

function makeRun(overrides: Partial<WorkflowRun> & { id: number }): WorkflowRun {
  return {
    repo: 'owner/repo',
    workflowName: 'CI',
    status: 'success',
    durationMs: 1000,
    createdAt: new Date('2024-01-15T10:00:00Z'),
    ...overrides,
  }
}

describe('aggregate', () => {
  it('returns empty array for empty input', () => {
    expect(aggregate([])).toEqual([])
  })

  it('groups runs by date and workflowName', () => {
    const runs: WorkflowRun[] = [
      makeRun({ id: 1, workflowName: 'CI', createdAt: new Date('2024-01-15T00:00:00Z') }),
      makeRun({ id: 2, workflowName: 'CI', createdAt: new Date('2024-01-15T12:00:00Z') }),
      makeRun({ id: 3, workflowName: 'Deploy', createdAt: new Date('2024-01-15T08:00:00Z') }),
      makeRun({ id: 4, workflowName: 'CI', createdAt: new Date('2024-01-16T00:00:00Z') }),
    ]
    const result = aggregate(runs)
    expect(result).toHaveLength(3)
  })

  it('satisfies: successCount + failureCount + cancelledCount === totalRuns', () => {
    const runs: WorkflowRun[] = [
      makeRun({ id: 1, status: 'success' }),
      makeRun({ id: 2, status: 'failure' }),
      makeRun({ id: 3, status: 'cancelled' }),
      makeRun({ id: 4, status: 'success' }),
      makeRun({ id: 5, status: 'failure' }),
    ]
    const [result] = aggregate(runs)
    expect(result.successCount + result.failureCount + result.cancelledCount).toBe(result.totalRuns)
    expect(result.totalRuns).toBe(5)
    expect(result.successCount).toBe(2)
    expect(result.failureCount).toBe(2)
    expect(result.cancelledCount).toBe(1)
  })

  it('satisfies: 0.0 <= successRate <= 1.0', () => {
    const allSuccess: WorkflowRun[] = [
      makeRun({ id: 1, status: 'success' }),
      makeRun({ id: 2, status: 'success' }),
    ]
    const allFailure: WorkflowRun[] = [
      makeRun({ id: 3, status: 'failure', createdAt: new Date('2024-01-16T00:00:00Z') }),
    ]

    const [r1] = aggregate(allSuccess)
    const [r2] = aggregate(allFailure)

    expect(r1.successRate).toBe(1.0)
    expect(r2.successRate).toBe(0.0)
    expect(r1.successRate).toBeGreaterThanOrEqual(0.0)
    expect(r1.successRate).toBeLessThanOrEqual(1.0)
  })

  it('satisfies: medianDurationMs <= p95DurationMs <= maxDurationMs', () => {
    const runs: WorkflowRun[] = Array.from({ length: 10 }, (_, i) =>
      makeRun({ id: i + 1, durationMs: (i + 1) * 1000 }),
    )
    const [result] = aggregate(runs)
    expect(result.medianDurationMs).toBeLessThanOrEqual(result.p95DurationMs)
    expect(result.p95DurationMs).toBeLessThanOrEqual(result.maxDurationMs)
  })

  it('sets lowDataWarning=true when totalRuns < 5 (BR-09)', () => {
    const fewRuns = [makeRun({ id: 1 }), makeRun({ id: 2 }), makeRun({ id: 3 })]
    const manyRuns = Array.from({ length: 5 }, (_, i) =>
      makeRun({ id: i + 10, createdAt: new Date('2024-01-16T00:00:00Z') }),
    )

    const [r1] = aggregate(fewRuns)
    const [r2] = aggregate(manyRuns)

    expect(r1.lowDataWarning).toBe(true)
    expect(r2.lowDataWarning).toBe(false)
  })

  it('calculates correct median for odd count', () => {
    const runs: WorkflowRun[] = [
      makeRun({ id: 1, durationMs: 1000 }),
      makeRun({ id: 2, durationMs: 3000 }),
      makeRun({ id: 3, durationMs: 2000 }),
    ]
    const [result] = aggregate(runs)
    expect(result.medianDurationMs).toBe(2000)
  })

  it('calculates correct median for even count', () => {
    const runs: WorkflowRun[] = [
      makeRun({ id: 1, durationMs: 1000 }),
      makeRun({ id: 2, durationMs: 2000 }),
      makeRun({ id: 3, durationMs: 3000 }),
      makeRun({ id: 4, durationMs: 4000 }),
    ]
    const [result] = aggregate(runs)
    expect(result.medianDurationMs).toBe(2500)
  })

  it('returns results sorted by date then workflowName', () => {
    const runs: WorkflowRun[] = [
      makeRun({ id: 1, workflowName: 'Z-workflow', createdAt: new Date('2024-01-15T00:00:00Z') }),
      makeRun({ id: 2, workflowName: 'A-workflow', createdAt: new Date('2024-01-16T00:00:00Z') }),
      makeRun({ id: 3, workflowName: 'A-workflow', createdAt: new Date('2024-01-15T00:00:00Z') }),
    ]
    const result = aggregate(runs)
    expect(result[0].workflowName).toBe('A-workflow')
    expect(result[0].date).toBe('2024-01-15')
    expect(result[1].workflowName).toBe('Z-workflow')
    expect(result[2].date).toBe('2024-01-16')
  })

  it('handles single run correctly', () => {
    const runs = [makeRun({ id: 1, durationMs: 5000 })]
    const [result] = aggregate(runs)
    expect(result.medianDurationMs).toBe(5000)
    expect(result.p95DurationMs).toBe(5000)
    expect(result.maxDurationMs).toBe(5000)
    expect(result.lowDataWarning).toBe(true)
  })
})
