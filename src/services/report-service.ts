import { ResultAsync } from 'neverthrow'
import { readFileSync } from 'fs'
import { createRequire } from 'module'
import { DuckDbStore } from '../infra/duckdb-store.js'
import { formatHtml, formatJson } from '../domain/report-formatter.js'
import type { AppError, ReportCommandOptions, ReportOutput } from '../types.js'

const require = createRequire(import.meta.url)

function loadChartJs(): string {
  try {
    const chartPath = require.resolve('chart.js/dist/chart.umd.js')
    return readFileSync(chartPath, 'utf8')
  } catch {
    return '/* chart.js not available */'
  }
}

function defaultFrom(): Date {
  const d = new Date()
  d.setDate(d.getDate() - 3)
  d.setHours(0, 0, 0, 0)
  return d
}

function defaultTo(): Date {
  const d = new Date()
  d.setHours(23, 59, 59, 999)
  return d
}

export class ReportService {
  constructor(private readonly store: DuckDbStore = new DuckDbStore()) {}

  run(options: ReportCommandOptions): ResultAsync<ReportOutput, AppError> {
    const from = options.from ?? defaultFrom()
    const to = options.to ?? defaultTo()

    return this.store
      .initialize(options.dbPath)
      .mapErr((e): AppError => ({ kind: 'storage', cause: e }))
      .andThen(() =>
        this.store
          .queryWorkflowRuns({ workflow: options.workflow, from, to })
          .mapErr((e): AppError => ({ kind: 'storage', cause: e })),
      )
      .map((aggregations) => {
        if (options.format === 'json') {
          return formatJson(aggregations)
        }
        return formatHtml(aggregations, loadChartJs())
      })
  }
}
