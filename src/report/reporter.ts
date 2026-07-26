import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { type Result, err, ok } from 'neverthrow';
import type {
  HtmlWriteError,
  JsonWriteError,
  RepoRef,
  ReportAggregates,
  ReportError,
  ReportOutcome,
  WorkflowRun,
} from '../domain/types.js';
import type { WorkflowRunRepository } from '../store/workflow-run-repository.js';
import { computeAggregates } from './aggregates.js';
import { renderHtmlReport } from './html-report.js';
import { buildJsonReport } from './json-report.js';

export type ReportPaths = {
  htmlPath: string;
  jsonPath: string;
};

/** Injectable clock so `generatedAt` is the only non-deterministic field (BR14) and is controllable in tests. */
export type Clock = () => Date;

const defaultClock: Clock = () => new Date();

/**
 * Reporting layer — never imports `@octokit` (FR2.3, component boundary).
 * Depends only on Storage's query interface.
 */
export class Reporter {
  constructor(
    private readonly repository: WorkflowRunRepository,
    private readonly paths: ReportPaths,
    private readonly clock: Clock = defaultClock,
  ) {}

  async generateReports(repo: RepoRef): Promise<Result<ReportOutcome, ReportError>> {
    const runsResult = await this.repository.queryRunsByRepo(repo);
    if (runsResult.isErr()) {
      // `ReportError` extended with `StorageError` (reviewer finding 2,
      // domain-entities.md), mirroring the `CollectError`/BR17 precedent:
      // a genuine storage failure propagates as its own honestly-named
      // variant instead of being relabeled as `EmptyStoreError`.
      return err(runsResult.error);
    }
    const runs = runsResult.value;

    // BR7: empty-store gate before any aggregate computation — avoids any
    // accidental divide-by-zero path entirely.
    if (runs.length === 0) {
      return err({
        kind: 'EmptyStoreError',
        message: `no collected data found for ${repo.owner}/${repo.repo}. Run \`ghworkflow collect --repo ${repo.owner}/${repo.repo}\` first.`,
      });
    }

    const aggregates = computeAggregates(runs);
    const generatedAt = this.clock().toISOString();

    const html = await this.writeHtml(repo, runs, aggregates, generatedAt);
    const json = await this.writeJson(runs, aggregates, generatedAt);

    // BR9: both writes are always attempted and both results always
    // populated — neither is skipped based on the other's outcome.
    return ok({ html, json });
  }

  private async writeHtml(
    repo: RepoRef,
    runs: WorkflowRun[],
    aggregates: ReportAggregates,
    generatedAt: string,
  ): Promise<Result<{ path: string }, HtmlWriteError>> {
    try {
      const content = renderHtmlReport(repo, runs, aggregates, generatedAt);
      await mkdir(dirname(this.paths.htmlPath), { recursive: true });
      await writeFile(this.paths.htmlPath, content, 'utf8');
      return ok({ path: this.paths.htmlPath });
    } catch (e) {
      return err({
        kind: 'HtmlWriteError',
        message: `Could not write HTML report to ${this.paths.htmlPath}: ${messageOf(e)}`,
      });
    }
  }

  private async writeJson(
    runs: WorkflowRun[],
    aggregates: ReportAggregates,
    generatedAt: string,
  ): Promise<Result<{ path: string }, JsonWriteError>> {
    try {
      const payload = buildJsonReport(runs, aggregates.conclusionBreakdown, generatedAt);
      await mkdir(dirname(this.paths.jsonPath), { recursive: true });
      await writeFile(this.paths.jsonPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
      return ok({ path: this.paths.jsonPath });
    } catch (e) {
      return err({
        kind: 'JsonWriteError',
        message: `Could not write JSON report to ${this.paths.jsonPath}: ${messageOf(e)}`,
      });
    }
  }
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
