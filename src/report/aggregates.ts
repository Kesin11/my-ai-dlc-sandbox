import type {
  ConclusionBreakdown,
  DailyDurationPoint,
  ReRunFrequency,
  ReportAggregates,
  TriggerBreakdown,
  WorkflowRun,
} from '../domain/types.js';

/**
 * Pure, independent aggregate computations over an already-loaded
 * `WorkflowRun[]` (business-logic-model.md's Workflow 2, steps 3a-3d).
 * Never called on an empty array — `Reporter` gates that case (BR7).
 */
export function computeAggregates(runs: WorkflowRun[]): ReportAggregates {
  const durationTrend = computeDurationTrend(runs);
  return {
    durationTrend,
    durationTrendP95Ms: percentile(
      durationTrend.map((p) => p.meanDurationMs),
      95,
    ),
    conclusionBreakdown: computeConclusionBreakdown(runs),
    reRunFrequency: computeReRunFrequency(runs),
    triggerBreakdown: computeTriggerBreakdown(runs),
  };
}

/** BR13: grouped by (date, workflowName), mean durationMs per group, over the full history (no rolling window). */
function computeDurationTrend(runs: WorkflowRun[]): DailyDurationPoint[] {
  const groups = new Map<
    string,
    { date: string; workflowName: string; total: number; count: number }
  >();
  for (const run of runs) {
    const date = dateKeyFromStartedAt(run);
    const key = `${date} ${run.workflowName}`;
    const existing = groups.get(key);
    if (existing) {
      existing.total += run.durationMs;
      existing.count += 1;
    } else {
      groups.set(key, { date, workflowName: run.workflowName, total: run.durationMs, count: 1 });
    }
  }
  return Array.from(groups.values())
    .map((g) => ({ date: g.date, workflowName: g.workflowName, meanDurationMs: g.total / g.count }))
    .sort((a, b) =>
      a.date === b.date
        ? a.workflowName.localeCompare(b.workflowName)
        : Date.parse(a.date) - Date.parse(b.date),
    );
}

/**
 * `WorkflowRun.startedAt` (reviewer finding 1) is an ISO-8601 timestamp;
 * the calendar-date portion (`YYYY-MM-DD`) is the grouping key BR13
 * requires — "grouped by (date, workflowName) pairs" — so two runs of the
 * same workflow started on the same UTC day are actually averaged
 * together, instead of the previous per-run-unique synthetic key under
 * which every group had exactly one member.
 */
function dateKeyFromStartedAt(run: WorkflowRun): string {
  return run.startedAt.slice(0, 10);
}

/** BR8/BR10: three distinct buckets, 0%-not-N/A per bucket, denominator is runs.length (> 0, guaranteed by BR7's gate). */
function computeConclusionBreakdown(runs: WorkflowRun[]): ConclusionBreakdown {
  const total = runs.length;
  const successCount = runs.filter((r) => r.conclusion === 'success').length;
  const failureCount = runs.filter((r) => r.conclusion === 'failure').length;
  const cancelledCount = runs.filter((r) => r.conclusion === 'cancelled').length;
  return {
    successPct: roundPct(successCount / total),
    failurePct: roundPct(failureCount / total),
    cancelledPct: roundPct(cancelledCount / total),
  };
}

/** BR11: proportion-of-runs-affected, not average-re-runs-per-run (Q3=A only). */
function computeReRunFrequency(runs: WorkflowRun[]): ReRunFrequency {
  const affected = runs.filter((r) => r.reRunCount > 0).length;
  return { reRunRatePct: roundPct(affected / runs.length) };
}

/** BR12: closed four-bucket set; any unmatched trigger value collapses into `other`. */
function computeTriggerBreakdown(runs: WorkflowRun[]): TriggerBreakdown {
  const breakdown: TriggerBreakdown = { push: 0, pull_request: 0, schedule: 0, other: 0 };
  for (const run of runs) {
    breakdown[run.trigger] += 1;
  }
  return breakdown;
}

/** BR14: fixed float formatting for deterministic output — rounded to 2 decimal places, expressed as a 0-100 percentage. */
function roundPct(fraction: number): number {
  return Math.round(fraction * 100 * 100) / 100;
}

/** Nearest-rank percentile over a copy of `values` (sorted ascending); 0 for an empty input. */
function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(Math.max(Math.ceil((p / 100) * sorted.length) - 1, 0), sorted.length - 1);
  return sorted[rank] ?? 0;
}
