import { createRequire } from 'node:module';
import type { RepoRef, ReportAggregates, WorkflowRun } from '../domain/types.js';

/**
 * Renders the dashboard-grid HTML report (mockups.md Screen 3): banner,
 * 2x2 chart.js metric grid, and a runs table below it. chart.js's UMD
 * bundle is inlined so the generated file works standalone (no network
 * dependency, no relative node_modules reference from the output
 * directory).
 */
export function renderHtmlReport(
  repo: RepoRef,
  runs: WorkflowRun[],
  aggregates: ReportAggregates,
  generatedAt: string,
): string {
  const chartJsSource = loadChartJsSource();
  const chartData = buildChartData(aggregates);
  const rows = runs
    .map(
      (r) =>
        `<tr><td>${r.id}</td><td>${escapeHtml(r.trigger)}</td><td>${escapeHtml(r.conclusion)}</td><td>${r.durationMs}</td><td>${r.reRunCount}</td></tr>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>GitHub Actions Workflow Run Analyzer — ${escapeHtml(repo.owner)}/${escapeHtml(repo.repo)}</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem; }
  header { margin-bottom: 1.5rem; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
  .cell { border: 1px solid #ccc; padding: 1rem; }
  table { border-collapse: collapse; width: 100%; margin-top: 1.5rem; }
  th, td { border: 1px solid #ccc; padding: 0.4rem 0.6rem; text-align: left; }
  .note { color: #666; font-size: 0.85rem; margin: 0.5rem 0 0; }
</style>
</head>
<body>
<header>
  <h1>GitHub Actions Workflow Run Analyzer — ${escapeHtml(repo.owner)}/${escapeHtml(repo.repo)}</h1>
  <p>Generated: ${generatedAt}</p>
</header>
<div class="grid">
  <div class="cell"><canvas id="durationTrend"></canvas><p id="durationTrendNote" class="note"></p></div>
  <div class="cell"><canvas id="conclusionBreakdown"></canvas></div>
  <div class="cell"><canvas id="reRunFrequency"></canvas></div>
  <div class="cell"><canvas id="triggerBreakdown"></canvas></div>
</div>
<h2>Runs</h2>
<table>
  <thead><tr><th>Run ID</th><th>Trigger</th><th>Conclusion</th><th>Duration (ms)</th><th>Re-runs</th></tr></thead>
  <tbody>
${rows}
  </tbody>
</table>
<script>${chartJsSource}</script>
<script>
const chartData = ${JSON.stringify(chartData)};

new Chart(document.getElementById('durationTrend'), {
  type: 'line',
  data: {
    labels: chartData.durationTrend.labels,
    datasets: chartData.durationTrend.datasets,
  },
  options: {
    responsive: true,
    plugins: { title: { display: true, text: 'Duration Trend' } },
    scales: { y: { title: { display: true, text: 'Duration (s)' } } },
  },
});
if (chartData.durationTrendExcludedCount > 0) {
  document.getElementById('durationTrendNote').textContent =
    chartData.durationTrendExcludedCount +
    ' point(s) above the p95 threshold (' +
    Math.round(chartData.durationTrendP95Ms) +
    ' s) are omitted from this chart as outliers.';
}

new Chart(document.getElementById('conclusionBreakdown'), {
  type: 'pie',
  data: {
    labels: ['Success', 'Failure', 'Cancelled'],
    datasets: [{ data: chartData.conclusionBreakdown, backgroundColor: ['#2e7d32', '#c62828', '#757575'] }],
  },
  options: { responsive: true, plugins: { title: { display: true, text: 'Success / Failure Rate' } } },
});

new Chart(document.getElementById('reRunFrequency'), {
  type: 'bar',
  data: {
    labels: ['Re-run rate %'],
    datasets: [{ label: 'Re-run rate %', data: [chartData.reRunRatePct], backgroundColor: '#f9a825' }],
  },
  options: { responsive: true, plugins: { title: { display: true, text: 'Re-run Frequency' } } },
});

new Chart(document.getElementById('triggerBreakdown'), {
  type: 'doughnut',
  data: {
    labels: ['push', 'pull_request', 'schedule', 'other'],
    datasets: [{ data: chartData.triggerBreakdown, backgroundColor: ['#1565c0', '#6a1b9a', '#00838f', '#9e9e9e'] }],
  },
  options: { responsive: true, plugins: { title: { display: true, text: 'Trigger Type Breakdown' } } },
});
</script>
</body>
</html>
`;
}

function buildChartData(aggregates: ReportAggregates) {
  const workflowNames = Array.from(
    new Set(aggregates.durationTrend.map((p) => p.workflowName)),
  ).sort();
  // `date` is now a real `YYYY-MM-DD` calendar date derived from
  // `WorkflowRun.startedAt` (reviewer finding 1), so labels are sorted
  // chronologically via `Date.parse` rather than the previous lexicographic
  // `.sort()` over synthetic `run-<id>` strings (which broke ordering once
  // IDs reached two/three digits, e.g. "run-100" < "run-99").
  const dates = Array.from(new Set(aggregates.durationTrend.map((p) => p.date))).sort(
    (a, b) => Date.parse(a) - Date.parse(b),
  );
  // Points above p95 are dropped (rendered as a gap, not clipped flush
  // against the y-axis) — a chart flattened at a hard ceiling reads worse
  // than a chart with a rare missing point, and the caption below the
  // canvas discloses how many points were omitted (no silent truncation).
  let excludedCount = 0;
  const datasets = workflowNames.map((workflowName) => ({
    label: workflowName,
    data: dates.map((date) => {
      const point = aggregates.durationTrend.find(
        (p) => p.date === date && p.workflowName === workflowName,
      );
      if (!point) return null;
      if (point.meanDurationMs > aggregates.durationTrendP95Ms) {
        excludedCount += 1;
        return null;
      }
      return msToSec(point.meanDurationMs);
    }),
  }));
  return {
    durationTrend: { labels: dates, datasets },
    durationTrendP95Ms: msToSec(aggregates.durationTrendP95Ms),
    durationTrendExcludedCount: excludedCount,
    conclusionBreakdown: [
      aggregates.conclusionBreakdown.successPct,
      aggregates.conclusionBreakdown.failurePct,
      aggregates.conclusionBreakdown.cancelledPct,
    ],
    reRunRatePct: aggregates.reRunFrequency.reRunRatePct,
    triggerBreakdown: [
      aggregates.triggerBreakdown.push,
      aggregates.triggerBreakdown.pull_request,
      aggregates.triggerBreakdown.schedule,
      aggregates.triggerBreakdown.other,
    ],
  };
}

function msToSec(ms: number): number {
  return Math.round((ms / 1000) * 100) / 100;
}

let cachedChartJsSource: string | undefined;

function loadChartJsSource(): string {
  if (cachedChartJsSource) return cachedChartJsSource;
  const require = createRequire(import.meta.url);
  const fs = require('node:fs') as typeof import('node:fs');
  const path = require('node:path') as typeof import('node:path');
  // chart.js's package.json `exports` map only exposes "." / "./auto" /
  // "./helpers" (not "./package.json" or the UMD bundle as declared
  // subpaths) — so we resolve the package's main entry (a declared
  // export) and derive the dist directory from it rather than resolving
  // the UMD file or the manifest directly.
  const mainEntryPath = require.resolve('chart.js');
  const distDir = path.dirname(mainEntryPath);
  const chartJsEntry = path.join(distDir, 'chart.umd.js');
  cachedChartJsSource = fs.readFileSync(chartJsEntry, 'utf8');
  return cachedChartJsSource;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
