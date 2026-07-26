import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import type * as DuckDbModule from 'duckdb';
import type {
  Connection,
  Database as DatabaseInstance,
  DuckDbError,
  RowData,
  TableData,
} from 'duckdb';
import { type Result, err, ok } from 'neverthrow';
import type { JobTiming, RepoRef, StorageError, WorkflowRun } from '../domain/types.js';

// `duckdb`'s CJS module does `module.exports = exports = duckdb` (a whole
// -object reassignment, not individual `exports.X = ...` assignments), so
// it is not statically analyzable by Node's CJS/ESM interop — a plain
// `import { Database } from 'duckdb'` resolves to `undefined` at runtime
// under NodeNext even though the package's own .d.ts declares named
// exports. Loading it via `createRequire` sidesteps that entirely; the
// import above is type-only.
const require = createRequire(import.meta.url);
const { Database } = require('duckdb') as typeof DuckDbModule;

/**
 * Storage layer — the only component that imports the DuckDB Node binding
 * or writes SQL (components.md). Exposes a repository-style interface
 * rather than leaking raw SQL or connection objects.
 *
 * Deviation note (documented interpretation, not a contract change):
 * `component-methods.md` fixes `saveRuns(runs: WorkflowRun[])` with no
 * `RepoRef` parameter, while `findExistingRunIds`/`queryRunsByRepo` both
 * take `repo`. Since `WorkflowRun` itself carries no owner/repo fields
 * (`domain-entities.md`), this repository is constructed bound to a single
 * `RepoRef` (one instance per `collect`/`report` invocation, matching
 * `RepoRef`'s documented role as "identity for the DuckDB store's scope" —
 * one logical dataset per (owner, repo) pair). `findExistingRunIds`/
 * `queryRunsByRepo` still accept `repo` as a defensive/interface-conformance
 * parameter and it is asserted to match the bound repo.
 */
export class WorkflowRunRepository {
  private readonly dbPath: string;
  private readonly repo: RepoRef;
  private db: DatabaseInstance | undefined;

  constructor(dbPath: string, repo: RepoRef) {
    this.dbPath = dbPath;
    this.repo = repo;
  }

  private async open(): Promise<Result<DatabaseInstance, StorageError>> {
    if (this.db) return ok(this.db);
    try {
      await mkdir(dirname(this.dbPath), { recursive: true });
    } catch (e) {
      return err(storageErr(`Could not create directory for DuckDB file: ${messageOf(e)}`));
    }
    return new Promise((resolve) => {
      const db = new Database(this.dbPath, (dbErr) => {
        if (dbErr) {
          resolve(err(mapDuckDbError(dbErr, 'open DuckDB database')));
          return;
        }
        this.db = db;
        resolve(ok(db));
      });
    });
  }

  private async withConnection<T>(
    fn: (conn: Connection) => Promise<Result<T, StorageError>>,
  ): Promise<Result<T, StorageError>> {
    const dbResult = await this.open();
    if (dbResult.isErr()) return err(dbResult.error);
    const conn = dbResult.value.connect();
    try {
      const ensured = await ensureSchema(conn);
      if (ensured.isErr()) return err(ensured.error);
      return await fn(conn);
    } finally {
      conn.close();
    }
  }

  /**
   * Returns the set of run IDs already stored for `repo` — empty set on
   * first-ever collection (US1 AC4), never an error in that case.
   */
  async findExistingRunIds(repo: RepoRef): Promise<Result<Set<number>, StorageError>> {
    assertSameRepo(this.repo, repo);
    return this.withConnection(
      (conn) =>
        new Promise((resolve) => {
          conn.all(
            'SELECT id FROM workflow_runs WHERE owner = ? AND repo = ?',
            repo.owner,
            repo.repo,
            (queryErr: DuckDbError | null, rows: TableData) => {
              if (queryErr) {
                resolve(err(mapDuckDbError(queryErr, 'query existing run IDs')));
                return;
              }
              resolve(ok(new Set(rows.map((row) => Number(row.id)))));
            },
          );
        }),
    );
  }

  /**
   * Persists new runs (and their nested job/step timing) in a single
   * transaction (BR5). Runs already present are never passed here —
   * `Collector` filters them out before calling this method (BR1/BR6), so
   * this method needs no upsert/conflict-handling logic.
   */
  async saveRuns(runs: WorkflowRun[]): Promise<Result<void, StorageError>> {
    if (runs.length === 0) return ok(undefined);
    return this.withConnection(
      (conn) =>
        new Promise((resolve) => {
          conn.exec('BEGIN TRANSACTION', (beginErr) => {
            if (beginErr) {
              resolve(err(mapDuckDbError(beginErr, 'begin transaction')));
              return;
            }
            insertRunsSequentially(conn, this.repo, runs, 0, (insertErr) => {
              if (insertErr) {
                conn.exec('ROLLBACK', () => {
                  resolve(err(insertErr));
                });
                return;
              }
              conn.exec('COMMIT', (commitErr) => {
                if (commitErr) {
                  resolve(err(mapDuckDbError(commitErr, 'commit transaction')));
                  return;
                }
                resolve(ok(undefined));
              });
            });
          });
        }),
    );
  }

  /**
   * Returns all stored runs for `repo`, most recent first (GitHub run IDs
   * are monotonically increasing, used here as the recency ordering key —
   * simpler than a secondary `ORDER BY started_at` and equivalent in
   * practice since run IDs are assigned in creation order). An empty array
   * is a valid (non-error) result.
   */
  async queryRunsByRepo(repo: RepoRef): Promise<Result<WorkflowRun[], StorageError>> {
    assertSameRepo(this.repo, repo);
    return this.withConnection(
      (conn) =>
        new Promise((resolve) => {
          conn.all(
            'SELECT * FROM workflow_runs WHERE owner = ? AND repo = ? ORDER BY id DESC',
            repo.owner,
            repo.repo,
            (queryErr: DuckDbError | null, rows: TableData) => {
              if (queryErr) {
                resolve(err(mapDuckDbError(queryErr, 'query runs by repo')));
                return;
              }
              try {
                resolve(ok(rows.map(rowToWorkflowRun)));
              } catch (parseErr) {
                resolve(
                  err(storageErr(`Schema mismatch reading stored runs: ${messageOf(parseErr)}`)),
                );
              }
            },
          );
        }),
    );
  }

  async close(): Promise<void> {
    if (!this.db) return;
    const db = this.db;
    this.db = undefined;
    await new Promise<void>((resolve) => {
      db.close(() => resolve());
    });
  }
}

function assertSameRepo(bound: RepoRef, requested: RepoRef): void {
  if (bound.owner !== requested.owner || bound.repo !== requested.repo) {
    throw new Error(
      `WorkflowRunRepository is bound to ${bound.owner}/${bound.repo}, but was called with ${requested.owner}/${requested.repo}`,
    );
  }
}

function insertRunsSequentially(
  conn: Connection,
  repo: RepoRef,
  runs: WorkflowRun[],
  index: number,
  done: (insertErr: StorageError | null) => void,
): void {
  if (index >= runs.length) {
    done(null);
    return;
  }
  const run = runs[index] as WorkflowRun;
  conn.run(
    `INSERT INTO workflow_runs
       (id, owner, repo, workflow_name, trigger, conclusion, duration_ms, re_run_count, jobs_json, started_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    run.id,
    repo.owner,
    repo.repo,
    run.workflowName,
    run.trigger,
    run.conclusion,
    run.durationMs,
    run.reRunCount,
    JSON.stringify(run.jobs),
    run.startedAt,
    (insertErr: DuckDbError | null) => {
      if (insertErr) {
        done(mapDuckDbError(insertErr, 'insert workflow run'));
        return;
      }
      insertRunsSequentially(conn, repo, runs, index + 1, done);
    },
  );
}

function rowToWorkflowRun(row: RowData): WorkflowRun {
  return {
    id: Number(row.id),
    workflowName: String(row.workflow_name),
    trigger: row.trigger as WorkflowRun['trigger'],
    conclusion: row.conclusion as WorkflowRun['conclusion'],
    durationMs: Number(row.duration_ms),
    reRunCount: Number(row.re_run_count),
    jobs: JSON.parse(String(row.jobs_json)) as JobTiming[],
    startedAt: String(row.started_at),
  };
}

async function ensureSchema(conn: Connection): Promise<Result<void, StorageError>> {
  return new Promise((resolve) => {
    conn.exec(
      `CREATE TABLE IF NOT EXISTS workflow_runs (
         id BIGINT PRIMARY KEY,
         owner VARCHAR NOT NULL,
         repo VARCHAR NOT NULL,
         workflow_name VARCHAR NOT NULL,
         trigger VARCHAR NOT NULL,
         conclusion VARCHAR NOT NULL,
         duration_ms BIGINT NOT NULL,
         re_run_count INTEGER NOT NULL,
         jobs_json VARCHAR NOT NULL,
         started_at VARCHAR NOT NULL
       )`,
      (schemaErr) => {
        if (schemaErr) {
          resolve(err(mapDuckDbError(schemaErr, 'create schema')));
          return;
        }
        resolve(ok(undefined));
      },
    );
  });
}

function storageErr(message: string): StorageError {
  return { kind: 'StorageError', message };
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Maps a raw DuckDB error to a `StorageError` with a distinct, actionable
 * message for disk-full/permission/schema-mismatch categories (team.md's
 * error-handling guidance) without ever including raw driver internals
 * beyond the error's own message text.
 */
function mapDuckDbError(dbErr: DuckDbError, action: string): StorageError {
  const raw = dbErr.message ?? String(dbErr);
  const lower = raw.toLowerCase();
  if (lower.includes('no space left') || lower.includes('disk')) {
    return storageErr(`Disk full while trying to ${action}: ${raw}`);
  }
  if (
    lower.includes('permission') ||
    lower.includes('denied') ||
    dbErr.errorType === 'Permission'
  ) {
    return storageErr(`Permission denied while trying to ${action}: ${raw}`);
  }
  if (lower.includes('lock')) {
    return storageErr(`DuckDB file locked by another process while trying to ${action}: ${raw}`);
  }
  if (
    lower.includes('schema') ||
    lower.includes('column') ||
    lower.includes('type') ||
    dbErr.errorType === 'Binder' ||
    dbErr.errorType === 'Catalog'
  ) {
    return storageErr(`Schema mismatch while trying to ${action}: ${raw}`);
  }
  return storageErr(`Storage error while trying to ${action}: ${raw}`);
}
