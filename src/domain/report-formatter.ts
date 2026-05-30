import type { DailyAggregation, ReportOutput } from '../types.js'

function groupByWorkflow(aggregations: DailyAggregation[]): Map<string, DailyAggregation[]> {
  const map = new Map<string, DailyAggregation[]>()
  for (const agg of aggregations) {
    const bucket = map.get(agg.workflowName)
    if (bucket) {
      bucket.push(agg)
    } else {
      map.set(agg.workflowName, [agg])
    }
  }
  return map
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeJs(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

function buildWorkflowSection(workflowName: string, data: DailyAggregation[], baseIdx: number): string {
  const rows = data
    .map((d) => {
      const warning = d.lowDataWarning
        ? ' <span class="warning">(Note: fewer than 5 runs)</span>'
        : ''
      return `    <tr>
      <td>${escapeHtml(d.date)}${warning}</td>
      <td>${d.totalRuns}</td>
      <td>${(d.successRate * 100).toFixed(1)}%</td>
      <td>${(d.medianDurationMs / 1000).toFixed(1)}s</td>
      <td>${(d.p95DurationMs / 1000).toFixed(1)}s</td>
      <td>${(d.maxDurationMs / 1000).toFixed(1)}s</td>
    </tr>`
    })
    .join('\n')

  return `<section>
  <h2>Workflow: ${escapeHtml(workflowName)}</h2>
  <canvas id="duration-chart-${baseIdx}"></canvas>
  <canvas id="success-chart-${baseIdx + 1}"></canvas>
  <table>
    <thead>
      <tr><th>Date</th><th>Total</th><th>Success Rate</th><th>Median</th><th>p95</th><th>Max</th></tr>
    </thead>
    <tbody>
${rows}
    </tbody>
  </table>
</section>`
}

function buildChartScript(byWorkflow: Map<string, DailyAggregation[]>): string {
  const scripts: string[] = []
  let idx = 0

  for (const [workflowName, data] of byWorkflow) {
    const labels = JSON.stringify(data.map((d) => d.date))
    const medians = JSON.stringify(data.map((d) => +(d.medianDurationMs / 1000).toFixed(2)))
    const p95s = JSON.stringify(data.map((d) => +(d.p95DurationMs / 1000).toFixed(2)))
    const maxs = JSON.stringify(data.map((d) => +(d.maxDurationMs / 1000).toFixed(2)))
    const successRates = JSON.stringify(data.map((d) => +(d.successRate * 100).toFixed(1)))
    const safe = escapeJs(workflowName)

    scripts.push(`new Chart(document.getElementById('duration-chart-${idx}'), {
  type: 'line',
  data: {
    labels: ${labels},
    datasets: [
      { label: 'Median (s)', data: ${medians}, borderColor: '#3b82f6', fill: false },
      { label: 'p95 (s)',    data: ${p95s},    borderColor: '#f59e0b', fill: false },
      { label: 'Max (s)',    data: ${maxs},    borderColor: '#ef4444', fill: false }
    ]
  },
  options: { responsive: true, plugins: { title: { display: true, text: 'Duration: ${safe}' } } }
});`)

    scripts.push(`new Chart(document.getElementById('success-chart-${idx + 1}'), {
  type: 'bar',
  data: {
    labels: ${labels},
    datasets: [{ label: 'Success Rate (%)', data: ${successRates}, backgroundColor: '#22c55e' }]
  },
  options: {
    responsive: true,
    plugins: { title: { display: true, text: 'Success Rate: ${safe}' } },
    scales: { y: { min: 0, max: 100 } }
  }
});`)
    idx += 2
  }

  return scripts.join('\n\n')
}

export function formatJson(aggregations: DailyAggregation[]): ReportOutput {
  return {
    content: JSON.stringify(aggregations, null, 2),
    format: 'json',
  }
}

export function formatHtml(aggregations: DailyAggregation[], chartJsSource: string): ReportOutput {
  if (aggregations.length === 0) {
    return {
      content: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>GitHub Actions Report</title></head>
<body><h1>GitHub Actions Report</h1><p>No data found for this period.</p></body>
</html>`,
      format: 'html',
    }
  }

  const byWorkflow = groupByWorkflow(aggregations)
  const sections: string[] = []
  let idx = 0

  for (const [workflowName, data] of byWorkflow) {
    sections.push(buildWorkflowSection(workflowName, data, idx))
    idx += 2
  }

  const content = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>GitHub Actions Report</title>
<script>${chartJsSource}</script>
<style>
  body { font-family: sans-serif; margin: 2rem; }
  section { margin-bottom: 3rem; border-top: 1px solid #ccc; padding-top: 1rem; }
  canvas { max-width: 800px; margin-bottom: 1rem; display: block; }
  table { border-collapse: collapse; margin-top: 1rem; }
  th, td { border: 1px solid #ddd; padding: 0.4rem 0.8rem; text-align: right; }
  th { background: #f5f5f5; text-align: left; }
  .warning { color: #b45309; font-size: 0.85rem; }
</style>
</head>
<body>
<h1>GitHub Actions Report</h1>
${sections.join('\n')}
<script>
${buildChartScript(byWorkflow)}
</script>
</body>
</html>`

  return { content, format: 'html' }
}
