import { ResultAsync, errAsync } from 'neverthrow'
import { GitHubApiClient } from '../infra/github-api-client.js'
import { DuckDbStore } from '../infra/duckdb-store.js'
import type { AppError, FetchCommandOptions, FetchResult } from '../types.js'

export class FetchService {
  constructor(
    private readonly store: DuckDbStore = new DuckDbStore(),
    private readonly makeClient: (token: string) => GitHubApiClient = (t) => new GitHubApiClient(t),
  ) {}

  run(options: FetchCommandOptions): ResultAsync<FetchResult, AppError> {
    // BR-01: GITHUB_TOKEN validation
    const token = process.env.GITHUB_TOKEN
    if (!token) {
      return errAsync<FetchResult, AppError>({
        kind: 'fetch',
        cause: { type: 'auth', message: 'Error: GITHUB_TOKEN environment variable is not set.' },
      })
    }

    // BR-02: repo format validation
    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(options.repo)) {
      return errAsync<FetchResult, AppError>({
        kind: 'fetch',
        cause: { type: 'notFound', message: "Error: Repository must be in 'owner/repo' format." },
      })
    }

    const client = this.makeClient(token)

    return this.store
      .initialize(options.dbPath)
      .mapErr((e): AppError => ({ kind: 'storage', cause: e }))
      .andThen(() =>
        client
          .fetchWorkflowRuns(options.repo, { workflow: options.workflow, since: options.since })
          .mapErr((e): AppError => ({ kind: 'fetch', cause: e })),
      )
      .andThen((runs) => {
        const fetchedCount = runs.length
        return this.store
          .upsertWorkflowRuns(runs)
          .mapErr((e): AppError => ({ kind: 'storage', cause: e }))
          .map(() => ({ fetchedCount, savedCount: fetchedCount }))
      })
  }
}
