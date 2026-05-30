import type { DailyAggregation, WorkflowRun } from '../types.js'

type GroupKey = `${string}::${string}`

function groupKey(date: string, workflowName: string): GroupKey {
  return `${date}::${workflowName}`
}

function toLocalDateString(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Returns the value at the given percentile (0–1) from a sorted numeric array.
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  if (sorted.length === 1) return sorted[0]
  const idx = p * (sorted.length - 1)
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  const frac = idx - lo
  return sorted[lo] * (1 - frac) + sorted[hi] * frac
}

export function aggregate(runs: WorkflowRun[]): DailyAggregation[] {
  const groups = new Map<GroupKey, WorkflowRun[]>()

  for (const run of runs) {
    const date = toLocalDateString(run.createdAt)
    const key = groupKey(date, run.workflowName)
    const bucket = groups.get(key)
    if (bucket) {
      bucket.push(run)
    } else {
      groups.set(key, [run])
    }
  }

  const results: DailyAggregation[] = []

  for (const [key, bucket] of groups) {
    const [date, workflowName] = key.split('::') as [string, string]

    const sorted = bucket.map((r) => r.durationMs).sort((a, b) => a - b)
    const totalRuns = bucket.length
    const successCount = bucket.filter((r) => r.status === 'success').length
    const failureCount = bucket.filter((r) => r.status === 'failure').length
    const cancelledCount = bucket.filter((r) => r.status === 'cancelled').length

    results.push({
      date,
      workflowName,
      medianDurationMs: Math.round(percentile(sorted, 0.5)),
      p95DurationMs: Math.round(percentile(sorted, 0.95)),
      maxDurationMs: sorted[sorted.length - 1],
      successRate: totalRuns === 0 ? 0 : successCount / totalRuns,
      totalRuns,
      successCount,
      failureCount,
      cancelledCount,
      lowDataWarning: totalRuns < 5,
    })
  }

  results.sort((a, b) => a.date.localeCompare(b.date) || a.workflowName.localeCompare(b.workflowName))

  return results
}
