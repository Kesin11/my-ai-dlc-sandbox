import type { ConclusionBreakdown, WorkflowRun } from '../domain/types.js';

/**
 * Builds the JSON report payload matching mockups.md Screen 4's shape
 * exactly: `runs` (id/trigger/conclusion/durationMs/reRunCount per run),
 * `summary` (rates expressed as 0-1 fractions, per the mockup), and
 * `generatedAt` (the only field expected to vary between otherwise
 * identical runs, per BR14).
 */
export function buildJsonReport(
  runs: WorkflowRun[],
  conclusionBreakdown: ConclusionBreakdown,
  generatedAt: string,
): unknown {
  const averageDurationMs =
    runs.length > 0 ? runs.reduce((sum, r) => sum + r.durationMs, 0) / runs.length : 0;

  return {
    runs: runs.map((r) => ({
      id: r.id,
      trigger: r.trigger,
      conclusion: r.conclusion,
      durationMs: r.durationMs,
      reRunCount: r.reRunCount,
    })),
    summary: {
      successRate: conclusionBreakdown.successPct / 100,
      failureRate: conclusionBreakdown.failurePct / 100,
      cancelledRate: conclusionBreakdown.cancelledPct / 100,
      averageDurationMs: Math.round(averageDurationMs),
    },
    generatedAt,
  };
}
