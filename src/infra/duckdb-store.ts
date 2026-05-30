import { DuckDBInstance } from '@duckdb/node-api'
import { ResultAsync, errAsync, okAsync } from 'neverthrow'
import type { DailyAggregation, DuckDbError, QueryOptions, WorkflowRun } from '../types.js'

// DuckDB returns BIGINT as BigInt and some numeric columns as number.
// This helper converts consistently for DailyAggregation.
function toNumber(v: bigint | number): number {
  return typeof v === 'bigint' ? Number(v) : v
}

export class DuckDbStore {
  private instance: InstanceType<typeof DuckDBInstance> | null = null
  private conn: Awaited<ReturnType<InstanceType<typeof DuckDBInstance>['connect']>> | null = null

  initialize(dbPath: string): ResultAsync<void, DuckDbError> {
    return ResultAsync.fromPromise(
      this.#init(dbPath),
      (e) => ({ type: 'init' as const, message: String(e) }),
    )
  }

  async #init(dbPath: string): Promise<void> {
    this.instance = await DuckDBInstance.create(dbPath)
    this.conn = await this.instance.connect()
    const tz = process.env.TZ ?? 'UTC'
    await this.conn.run(`SET TimeZone = '${tz}'`)
    await this.conn.run(`
      CREATE TABLE IF NOT EXISTS workflow_runs (
        id            BIGINT PRIMARY KEY,
        repo          VARCHAR     NOT NULL,
        workflow_name VARCHAR     NOT NULL,
        status        VARCHAR     NOT NULL,
        duration_ms   BIGINT      NOT NULL,
        created_at    TIMESTAMPTZ NOT NULL
      )
    `)
    await this.conn.run(`
      CREATE INDEX IF NOT EXISTS idx_workflow_runs_repo_created
        ON workflow_runs (repo, created_at)
    `)
    await this.conn.run(`
      CREATE INDEX IF NOT EXISTS idx_workflow_runs_workflow
        ON workflow_runs (workflow_name)
    `)
  }

  upsertWorkflowRuns(runs: WorkflowRun[]): ResultAsync<void, DuckDbError> {
    if (runs.length === 0) return okAsync(undefined)
    return ResultAsync.fromPromise(
      this.#upsert(runs),
      (e) => ({ type: 'write' as const, message: String(e) }),
    )
  }

  async #upsert(runs: WorkflowRun[]): Promise<void> {
    const conn = this.#requireConn()
    const stmt = await conn.prepare(
      'INSERT OR REPLACE INTO workflow_runs VALUES ($1::BIGINT, $2, $3, $4, $5::BIGINT, $6::TIMESTAMPTZ)',
    )
    for (const run of runs) {
      stmt.bindVarchar(1, String(run.id))
      stmt.bindVarchar(2, run.repo)
      stmt.bindVarchar(3, run.workflowName)
      stmt.bindVarchar(4, run.status)
      stmt.bindVarchar(5, String(run.durationMs))
      stmt.bindVarchar(6, run.createdAt.toISOString())
      await stmt.run()
    }
    stmt.destroySync()
  }

  queryWorkflowRuns(options: QueryOptions): ResultAsync<DailyAggregation[], DuckDbError> {
    return ResultAsync.fromPromise(
      this.#query(options),
      (e) => ({ type: 'query' as const, message: String(e) }),
    )
  }

  async #query(options: QueryOptions): Promise<DailyAggregation[]> {
    const conn = this.#requireConn()
    const { repo, workflow, from, to } = options

    const params: (string | number)[] = [from.toISOString(), to.toISOString()]
    const repoFilter = repo ? 'AND repo = $3' : ''
    if (repo) params.push(repo)

    const workflowParamIdx = repo ? 4 : 3
    const workflowFilter = workflow ? `AND workflow_name = $${workflowParamIdx}` : ''
    if (workflow) params.push(workflow)

    const sql = `
      SELECT
        strftime(created_at, '%Y-%m-%d')                                        AS date,
        workflow_name,
        PERCENTILE_CONT(0.5)  WITHIN GROUP (ORDER BY duration_ms)               AS median_duration_ms,
        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms)               AS p95_duration_ms,
        MAX(duration_ms)                                                          AS max_duration_ms,
        COUNT(*) FILTER (WHERE status = 'success')::DOUBLE / COUNT(*)            AS success_rate,
        COUNT(*)                                                                  AS total_runs,
        COUNT(*) FILTER (WHERE status = 'success')                               AS success_count,
        COUNT(*) FILTER (WHERE status = 'failure')                               AS failure_count,
        COUNT(*) FILTER (WHERE status = 'cancelled')                             AS cancelled_count
      FROM workflow_runs
      WHERE created_at >= $1::TIMESTAMPTZ
        AND created_at <= $2::TIMESTAMPTZ
        ${repoFilter}
        ${workflowFilter}
      GROUP BY date, workflow_name
      ORDER BY date ASC, workflow_name ASC
    `

    const result = await conn.runAndReadAll(sql, params)
    return result.getRowObjects().map((row) => ({
      date: row.date as string,
      workflowName: row.workflow_name as string,
      medianDurationMs: toNumber(row.median_duration_ms as bigint | number),
      p95DurationMs: toNumber(row.p95_duration_ms as bigint | number),
      maxDurationMs: toNumber(row.max_duration_ms as bigint | number),
      successRate: row.success_rate as number,
      totalRuns: toNumber(row.total_runs as bigint | number),
      successCount: toNumber(row.success_count as bigint | number),
      failureCount: toNumber(row.failure_count as bigint | number),
      cancelledCount: toNumber(row.cancelled_count as bigint | number),
      lowDataWarning: toNumber(row.total_runs as bigint | number) < 5,
    }))
  }

  close(): ResultAsync<void, DuckDbError> {
    return ResultAsync.fromPromise(
      this.#close(),
      (e) => ({ type: 'init' as const, message: String(e) }),
    )
  }

  async #close(): Promise<void> {
    this.conn?.disconnectSync()
    this.instance?.closeSync()
    this.conn = null
    this.instance = null
  }

  #requireConn() {
    if (!this.conn) throw new Error('DuckDbStore not initialized. Call initialize() first.')
    return this.conn
  }
}

export function makeDuckDbError(type: DuckDbError['type'], e: unknown): DuckDbError {
  return { type, message: String(e) }
}
