// Domain types for gha-analytics

export type WorkflowRun = {
  id: number
  repo: string
  workflowName: string
  status: 'success' | 'failure' | 'cancelled'
  durationMs: number
  createdAt: Date
}

export type DailyAggregation = {
  date: string
  workflowName: string
  medianDurationMs: number
  p95DurationMs: number
  maxDurationMs: number
  successRate: number
  totalRuns: number
  successCount: number
  failureCount: number
  cancelledCount: number
  lowDataWarning: boolean
}

export type FetchCommandOptions = {
  repo: string
  workflow?: string
  since?: Date
  dbPath: string
}

export type ReportCommandOptions = {
  dbPath: string
  workflow?: string
  from?: Date
  to?: Date
  format: 'html' | 'json'
  outputPath?: string
}

export type UiCommandOptions = {
  dbPath: string
}

export type QueryOptions = {
  repo?: string
  workflow?: string
  from: Date
  to: Date
}

export type FetchRunsOptions = {
  workflow?: string
  since?: Date
}

export type GitHubApiError = {
  type: 'auth' | 'rateLimit' | 'notFound' | 'network'
  message: string
}

export type DuckDbError = {
  type: 'init' | 'query' | 'write' | 'notFound'
  message: string
}

export type AppError =
  | { kind: 'fetch'; cause: GitHubApiError }
  | { kind: 'storage'; cause: DuckDbError }
  | { kind: 'notFound'; message: string }
  | { kind: 'unavailable'; message: string }

export type ReportOutput = {
  content: string
  format: 'html' | 'json'
}

export type FetchResult = {
  fetchedCount: number
  savedCount: number
}
