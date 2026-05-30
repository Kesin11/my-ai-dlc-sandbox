import { describe, expect, it } from 'vitest'
import { formatHtml, formatJson } from './report-formatter.js'
import type { DailyAggregation } from '../types.js'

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

describe('formatJson', () => {
  it('returns format json', () => {
    expect(formatJson([makeAgg()]).format).toBe('json')
  })

  it('returns empty array for empty input', () => {
    expect(JSON.parse(formatJson([]).content)).toEqual([])
  })

  it('JSON.parse result matches input aggregation values', () => {
    const agg = makeAgg()
    const parsed = JSON.parse(formatJson([agg]).content)
    expect(parsed).toHaveLength(1)
    expect(parsed[0].date).toBe(agg.date)
    expect(parsed[0].workflowName).toBe(agg.workflowName)
    expect(parsed[0].successRate).toBe(agg.successRate)
    expect(parsed[0].totalRuns).toBe(agg.totalRuns)
    expect(parsed[0].medianDurationMs).toBe(agg.medianDurationMs)
    expect(parsed[0].p95DurationMs).toBe(agg.p95DurationMs)
    expect(parsed[0].maxDurationMs).toBe(agg.maxDurationMs)
  })
})

describe('formatHtml', () => {
  it('returns format html', () => {
    expect(formatHtml([makeAgg()], '').format).toBe('html')
  })

  it('shows "No data found for this period." when empty', () => {
    expect(formatHtml([], '').content).toContain('No data found for this period.')
  })

  it('contains workflow name in output', () => {
    expect(formatHtml([makeAgg({ workflowName: 'MyWorkflow' })], '').content).toContain('MyWorkflow')
  })

  it('shows lowDataWarning note when fewer than 5 runs (BR-09)', () => {
    expect(formatHtml([makeAgg({ lowDataWarning: true })], '').content).toContain('fewer than 5 runs')
  })

  it('does not show lowDataWarning note when enough runs', () => {
    expect(formatHtml([makeAgg({ lowDataWarning: false })], '').content).not.toContain('fewer than 5 runs')
  })

  it('inlines chartJsSource in script tag', () => {
    expect(formatHtml([makeAgg()], 'CHART_JS_PLACEHOLDER').content).toContain('CHART_JS_PLACEHOLDER')
  })

  it('contains date in output', () => {
    expect(formatHtml([makeAgg({ date: '2024-01-15' })], '').content).toContain('2024-01-15')
  })

  it('contains duration values converted to seconds', () => {
    const content = formatHtml([makeAgg({ medianDurationMs: 60000 })], '').content
    expect(content).toContain('60.0s')
  })

  it('groups multiple workflows into separate sections', () => {
    const aggs = [
      makeAgg({ workflowName: 'CI' }),
      makeAgg({ workflowName: 'Deploy', date: '2024-01-15' }),
    ]
    const content = formatHtml(aggs, '').content
    expect(content).toContain('Workflow: CI')
    expect(content).toContain('Workflow: Deploy')
  })
})
