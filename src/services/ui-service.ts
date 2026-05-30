import { existsSync } from 'fs'
import { spawn } from 'child_process'
import { ResultAsync, errAsync, okAsync } from 'neverthrow'
import type { AppError, UiCommandOptions } from '../types.js'

export class UiService {
  launch(options: UiCommandOptions): ResultAsync<void, AppError> {
    // BR-10: DB file existence check
    if (!existsSync(options.dbPath)) {
      return errAsync<void, AppError>({
        kind: 'notFound',
        message: `Error: Database file not found: ${options.dbPath}. Run 'gha-report fetch' first.`,
      })
    }

    return ResultAsync.fromPromise(
      this.#spawnDuckDb(options.dbPath),
      (e): AppError => ({ kind: 'unavailable', message: String(e) }),
    )
  }

  #spawnDuckDb(dbPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn('duckdb', [dbPath, '-c', 'INSTALL ui; LOAD ui; CALL start_ui();'], {
        stdio: 'inherit',
      })

      child.on('error', (e) => {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
          reject(new Error("duckdb CLI not found. Please install DuckDB: https://duckdb.org/docs/installation/"))
        } else {
          reject(e)
        }
      })

      child.on('close', (code) => {
        if (code === 0 || code === null) {
          resolve()
        } else {
          reject(new Error(`duckdb exited with code ${code}. Try running 'INSTALL ui;' manually in DuckDB.`))
        }
      })
    })
  }
}
