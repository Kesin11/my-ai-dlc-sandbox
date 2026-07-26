import { Octokit } from '@octokit/rest';
import { type Result, err, ok } from 'neverthrow';
import type {
  AuthError,
  CollectError,
  CollectProgress,
  CollectSummary,
  JobTiming,
  RepoRef,
  StepTiming,
  WorkflowRun,
} from '../domain/types.js';
import type { WorkflowRunRepository } from '../store/workflow-run-repository.js';
import { type RetryAttemptEvent, withRetry } from './retry.js';

const PAGE_SIZE = 100;

export type CollectOptions = {
  onProgress: (progress: CollectProgress) => void;
  /** Diagnostic output sink for --verbose/--debug (reliability-requirements.md Q6). Defaults to stderr. */
  diagnostics?: (line: string) => void;
};

type FetchFailure =
  | { kind: 'fail-fast'; error: AuthError }
  | { kind: 'retryable'; message: string };

/**
 * Collection layer — the only component that imports `@octokit`
 * (components.md). Fetches GitHub Actions workflow run data and hands it
 * to Storage for persistence.
 */
export class Collector {
  constructor(
    private readonly repository: WorkflowRunRepository,
    private readonly dbPath: string,
  ) {}

  async collectRuns(
    repo: RepoRef,
    opts: CollectOptions,
  ): Promise<Result<CollectSummary, CollectError>> {
    const diagnostics = opts.diagnostics ?? ((line: string) => process.stderr.write(`${line}\n`));

    // Security-design.md steps 1-2: read the token once per call, into a
    // local variable scoped to this call, passed only to the octokit
    // client constructor — never logged, never included in any message.
    const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
    if (!token) {
      return err(authError());
    }
    const octokit = new Octokit({ auth: token });

    const existingIdsResult = await this.repository.findExistingRunIds(repo);
    if (existingIdsResult.isErr()) {
      // BR17: aborts before any page is fetched — no dedup state was ever built.
      return err(existingIdsResult.error);
    }
    const existingIds = existingIdsResult.value;

    const newRuns: WorkflowRun[] = [];
    let page = 1;
    let fetchedSoFar = 0;
    for (;;) {
      const pageOutcome = await withRetry(
        () => fetchPage(octokit, repo, page),
        (failure) => (failure.kind === 'fail-fast' ? 'fail-fast' : 'retry'),
        (event: RetryAttemptEvent) => {
          diagnostics(
            `[ghworkflow] page ${page}: retrying after failure (attempt ${event.attempt}, waiting ${event.waitMs}ms)`,
          );
        },
      );

      if (pageOutcome.kind === 'fail-fast') {
        const failure = pageOutcome.error;
        return err(failure.kind === 'fail-fast' ? failure.error : authError());
      }
      if (pageOutcome.kind === 'exhausted') {
        return err(retryExhaustedError());
      }

      const { runs: rawRuns, totalCount } = pageOutcome.value;
      diagnostics(`[ghworkflow] page ${page}: fetched ${rawRuns.length} raw runs before dedup`);

      const runsWithJobs = await attachJobs(octokit, repo, rawRuns, existingIds);
      for (const run of runsWithJobs) {
        newRuns.push(run);
      }

      opts.onProgress({ page, runningCount: newRuns.length });

      fetchedSoFar += rawRuns.length;
      // BR3: pagination is not complete until every available GitHub API
      // page has been fetched — determined from the API's own total_count,
      // not from an assumed fixed page size (also covers the last-page,
      // partial-page case correctly).
      if (rawRuns.length === 0 || fetchedSoFar >= totalCount) {
        break;
      }
      page += 1;
    }

    const saveResult = await this.repository.saveRuns(newRuns);
    if (saveResult.isErr()) {
      // BR17: saveRuns failed — the in-memory newRuns for this collection
      // is discarded, consistent with BR5's transactional guarantee.
      return err(saveResult.error);
    }

    return ok({ runCount: newRuns.length, dbPath: this.dbPath });
  }
}

function authError(): AuthError {
  return {
    kind: 'AuthError',
    message:
      'GitHub authentication failed. Set the GITHUB_TOKEN environment variable to a valid Personal Access Token with Actions read access.',
  };
}

function retryExhaustedError() {
  return {
    kind: 'RetryExhaustedError' as const,
    message: 'GitHub API request failed after repeated retries. Please try again later.',
  };
}

type RawRun = {
  id: number;
  name: string | null;
  event: string;
  status: string | null;
  conclusion: string | null;
  run_started_at?: string | null;
  updated_at: string;
  run_attempt?: number;
};

type PageResult = { runs: RawRun[]; totalCount: number };

async function fetchPage(
  octokit: Octokit,
  repo: RepoRef,
  page: number,
): Promise<{ ok: true; value: PageResult } | { ok: false; error: FetchFailure }> {
  try {
    const response = await octokit.rest.actions.listWorkflowRunsForRepo({
      owner: repo.owner,
      repo: repo.repo,
      per_page: PAGE_SIZE,
      page,
    });
    return {
      ok: true,
      value: {
        runs: response.data.workflow_runs as unknown as RawRun[],
        totalCount: response.data.total_count,
      },
    };
  } catch (e) {
    const status = extractStatus(e);
    if (status === 401 || status === 403 || status === 404) {
      return { ok: false, error: { kind: 'fail-fast', error: authError() } };
    }
    // 429 and any other transient/network failure are retryable (BR2).
    return { ok: false, error: { kind: 'retryable', message: 'transient GitHub API failure' } };
  }
}

function extractStatus(e: unknown): number | undefined {
  if (e && typeof e === 'object' && 'status' in e) {
    const status = (e as { status: unknown }).status;
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

function mapTrigger(event: string): WorkflowRun['trigger'] {
  if (event === 'push' || event === 'pull_request' || event === 'schedule') return event;
  return 'other';
}

function mapConclusion(conclusion: string | null): WorkflowRun['conclusion'] | null {
  if (conclusion === 'success') return 'success';
  if (conclusion === 'cancelled') return 'cancelled';
  if (conclusion === null) return null; // still in progress — not yet terminal, excluded from collection
  // failure, timed_out, action_required, stale, skipped, neutral all collapse to 'failure'
  // (this tool models only success/failure/cancelled, per domain-entities.md's lifecycle: terminal only).
  return 'failure';
}

async function attachJobs(
  octokit: Octokit,
  repo: RepoRef,
  rawRuns: RawRun[],
  existingIds: Set<number>,
): Promise<WorkflowRun[]> {
  const results: WorkflowRun[] = [];
  for (const raw of rawRuns) {
    if (existingIds.has(raw.id)) continue; // BR1: dedup
    const conclusion = mapConclusion(raw.conclusion);
    if (conclusion === null) continue; // not yet terminal — skip (lifecycle model)

    const jobs = await fetchJobs(octokit, repo, raw.id);
    const startedAtRaw = raw.run_started_at ?? raw.updated_at;
    const startedAtMs = Date.parse(startedAtRaw);
    const durationMs = Math.max(0, Date.parse(raw.updated_at) - startedAtMs);

    results.push({
      id: raw.id,
      workflowName: raw.name ?? 'unknown',
      trigger: mapTrigger(raw.event),
      conclusion,
      durationMs,
      reRunCount: Math.max(0, (raw.run_attempt ?? 1) - 1),
      jobs,
      // Persisted alongside durationMs (reviewer finding 1) — the raw
      // timestamp value, normalized to a real ISO-8601 string via
      // Date.parse + toISOString so downstream date-bucketing (BR13) is
      // reliable regardless of the source payload's exact string format.
      startedAt: new Date(startedAtMs).toISOString(),
    });
  }
  return results;
}

async function fetchJobs(octokit: Octokit, repo: RepoRef, runId: number): Promise<JobTiming[]> {
  try {
    const response = await octokit.rest.actions.listJobsForWorkflowRun({
      owner: repo.owner,
      repo: repo.repo,
      run_id: runId,
      per_page: 100,
    });
    return response.data.jobs.map((job): JobTiming => {
      const jobStart = job.started_at ? Date.parse(job.started_at) : undefined;
      const jobEnd = job.completed_at ? Date.parse(job.completed_at) : undefined;
      const jobDurationMs =
        jobStart !== undefined && jobEnd !== undefined ? Math.max(0, jobEnd - jobStart) : 0;
      const steps: StepTiming[] = (job.steps ?? []).map((step) => {
        const stepStart = step.started_at ? Date.parse(step.started_at) : undefined;
        const stepEnd = step.completed_at ? Date.parse(step.completed_at) : undefined;
        const stepDurationMs =
          stepStart !== undefined && stepEnd !== undefined ? Math.max(0, stepEnd - stepStart) : 0;
        return { name: step.name, durationMs: stepDurationMs };
      });
      return { name: job.name, durationMs: jobDurationMs, steps };
    });
  } catch {
    // Job/step timing is supplementary detail; a failure fetching it must
    // not abort the whole collection (BR2's fail-fast/retry scope covers
    // the primary run-listing call, not this best-effort enrichment).
    return [];
  }
}
