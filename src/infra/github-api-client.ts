import { Octokit } from '@octokit/rest'
import { retry } from '@octokit/plugin-retry'
import { ResultAsync } from 'neverthrow'
import type { FetchRunsOptions, GitHubApiError, WorkflowRun } from '../types.js'

const OctokitWithRetry = Octokit.plugin(retry)

const MAX_RUNS = 10_000

const CONCLUSION_MAP: Record<string, WorkflowRun['status'] | null> = {
  success: 'success',
  neutral: 'success',
  failure: 'failure',
  timed_out: 'failure',
  cancelled: 'cancelled',
  skipped: 'cancelled',
}

function classifyError(e: unknown): GitHubApiError {
  if (e instanceof Error) {
    const status = (e as { status?: number }).status
    if (status === 401 || status === 403) {
      return { type: 'auth', message: e.message }
    }
    if (status === 429) {
      return { type: 'rateLimit', message: e.message }
    }
    if (status === 404) {
      return { type: 'notFound', message: e.message }
    }
    return { type: 'network', message: e.message }
  }
  return { type: 'network', message: String(e) }
}

export class GitHubApiClient {
  private octokit: InstanceType<typeof OctokitWithRetry>

  constructor(token: string) {
    this.octokit = new OctokitWithRetry({
      auth: token,
      retry: { retries: 3, retryAfterBaseValue: 60000 },
    })
  }

  fetchWorkflowRuns(
    repo: string,
    options: FetchRunsOptions = {},
  ): ResultAsync<WorkflowRun[], GitHubApiError> {
    return ResultAsync.fromPromise(
      this.#fetchAll(repo, options),
      classifyError,
    )
  }

  async #fetchAll(repo: string, options: FetchRunsOptions): Promise<WorkflowRun[]> {
    const [owner, repoName] = repo.split('/')
    const { workflow, since } = options

    const endpoint = workflow
      ? this.octokit.actions.listWorkflowRuns.endpoint.merge({
          owner,
          repo: repoName,
          workflow_id: workflow,
          per_page: 100,
          status: 'completed',
        })
      : this.octokit.actions.listWorkflowRunsForRepo.endpoint.merge({
          owner,
          repo: repoName,
          per_page: 100,
          status: 'completed',
        })

    const runs: WorkflowRun[] = []

    for await (const response of this.octokit.paginate.iterator(endpoint)) {
      const data = response.data as unknown
      const page =
        data !== null && typeof data === 'object' && 'workflow_runs' in data
          ? (data as { workflow_runs: unknown[] }).workflow_runs
          : (data as unknown[])

      const apiRuns = page as Array<{
        id: number
        name: string | null
        status: string | null
        conclusion: string | null
        created_at: string
        updated_at: string
      }>

      const mapped: WorkflowRun[] = []
      for (const run of apiRuns) {
        if (run.status !== 'completed' || run.conclusion === null) continue
        const status = CONCLUSION_MAP[run.conclusion] ?? null
        if (status === null) continue

        const durationMs = Math.max(
          0,
          new Date(run.updated_at).getTime() - new Date(run.created_at).getTime(),
        )

        mapped.push({
          id: run.id,
          repo,
          workflowName: run.name ?? 'unknown',
          status,
          durationMs,
          createdAt: new Date(run.created_at),
        })
      }

      runs.push(...mapped)

      if (runs.length >= MAX_RUNS) break

      // BR-06: stop pagination when all runs in this page are older than --since
      if (since && apiRuns.length > 0) {
        const allOlder = apiRuns.every((r) => new Date(r.created_at) < since)
        if (allOlder) break
      }
    }

    return runs.slice(0, MAX_RUNS)
  }
}
