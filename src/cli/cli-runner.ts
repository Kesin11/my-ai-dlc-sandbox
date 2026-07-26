import { Command } from 'commander';
import type { Collector } from '../collector/collector.js';
import type { CollectError, RepoRef, ReportError } from '../domain/types.js';
import type { Reporter } from '../report/reporter.js';
import { ExitCode } from './exit-code.js';

export type CliRunnerDeps = {
  makeCollector: (repo: RepoRef) => { collector: Collector; close: () => Promise<void> };
  makeReporter: (repo: RepoRef) => { reporter: Reporter; close: () => Promise<void> };
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
};

const USAGE_LINE = 'Usage: ghworkflow collect --repo <owner/repo>';
const REPORT_USAGE_LINE = 'Usage: ghworkflow report --repo <owner/repo>';

/**
 * CliRunner — the sole place a `Result` is unwrapped to a process
 * `ExitCode` (project.md's neverthrow convention). Never logs
 * `GITHUB_TOKEN` in any exit path.
 */
export class CliRunner {
  private readonly stdout: (line: string) => void;
  private readonly stderr: (line: string) => void;

  constructor(private readonly deps: CliRunnerDeps) {
    this.stdout = deps.stdout ?? ((line) => process.stdout.write(`${line}\n`));
    this.stderr = deps.stderr ?? ((line) => process.stderr.write(`${line}\n`));
  }

  async run(argv: string[]): Promise<ExitCode> {
    const program = new Command();
    program.exitOverride();
    program.configureOutput({
      writeOut: (str) => this.stdout(str.replace(/\n$/, '')),
      writeErr: () => {},
    });
    program.name('ghworkflow');

    let parsedCommand: { name: 'collect' | 'report'; repo?: string; verbose?: boolean } | undefined;

    program
      .command('collect')
      .requiredOption('--repo <owner/repo>', 'target repository')
      .option('--verbose', 'print diagnostic output to stderr')
      .option('--debug', 'alias for --verbose')
      .exitOverride()
      .configureOutput({
        writeOut: (str) => this.stdout(str.replace(/\n$/, '')),
        writeErr: () => {},
      })
      .action((options: { repo: string; verbose?: boolean; debug?: boolean }) => {
        parsedCommand = {
          name: 'collect',
          repo: options.repo,
          verbose: options.verbose || options.debug,
        };
      });

    program
      .command('report')
      .requiredOption('--repo <owner/repo>', 'target repository')
      .option('--verbose', 'print diagnostic output to stderr')
      .option('--debug', 'alias for --verbose')
      .exitOverride()
      .configureOutput({
        writeOut: (str) => this.stdout(str.replace(/\n$/, '')),
        writeErr: () => {},
      })
      .action((options: { repo: string; verbose?: boolean; debug?: boolean }) => {
        parsedCommand = {
          name: 'report',
          repo: options.repo,
          verbose: options.verbose || options.debug,
        };
      });

    // BR15: argument validation failures are detected and mapped to the
    // usage exit code before Collector/Reporter is invoked at all.
    try {
      program.parse(argv, { from: 'user' });
    } catch (e) {
      // `--help`/`--version` are not argument-validation failures (BR15) —
      // commander already printed the help/version text via configureOutput
      // above; only exit non-zero here for a genuine parse error.
      const code = (e as { code?: string } | undefined)?.code;
      if (code === 'commander.helpDisplayed' || code === 'commander.version') {
        return ExitCode.Success;
      }
      return this.printUsageError(undefined, 'missing');
    }

    if (!parsedCommand) {
      return this.printUsageError(undefined, 'missing');
    }

    const repoResult = parseRepoRef(parsedCommand.repo);
    if (!repoResult) {
      return this.printUsageError(parsedCommand.name, parsedCommand.repo ? 'malformed' : 'missing');
    }

    if (parsedCommand.name === 'collect') {
      return this.handleCollect(repoResult, Boolean(parsedCommand.verbose));
    }
    return this.handleReport(repoResult);
  }

  private printUsageError(
    command: 'collect' | 'report' | undefined,
    reason: 'missing' | 'malformed',
  ): ExitCode {
    const usageLine = command === 'report' ? REPORT_USAGE_LINE : USAGE_LINE;
    if (reason === 'missing') {
      this.stderr('Error: missing required argument --repo <owner/repo>.');
    } else {
      this.stderr('Error: invalid --repo value; expected <owner/repo>.');
    }
    this.stderr(usageLine);
    return ExitCode.Usage;
  }

  private async handleCollect(repo: RepoRef, verbose: boolean): Promise<ExitCode> {
    const { collector, close } = this.deps.makeCollector(repo);
    try {
      let lastLineLength = 0;
      const result = await collector.collectRuns(repo, {
        onProgress: ({ page, runningCount }) => {
          const line = `Collecting… ${runningCount} runs (page ${page})`;
          this.renderProgress(line, lastLineLength);
          lastLineLength = line.length;
        },
        diagnostics: verbose ? (line) => this.stderr(line) : undefined,
      });

      if (lastLineLength > 0) this.stdout('');

      if (result.isErr()) {
        return this.printCollectError(result.error);
      }

      this.stdout(`Collected ${result.value.runCount} runs. Wrote to ${result.value.dbPath}`);
      return ExitCode.Success;
    } finally {
      await close();
    }
  }

  private renderProgress(line: string, previousLength: number): void {
    const padded = line.padEnd(previousLength, ' ');
    process.stdout.write(`\r${padded}`);
  }

  private printCollectError(error: CollectError): ExitCode {
    this.stderr(`Error: ${error.message}`);
    switch (error.kind) {
      case 'AuthError':
        return ExitCode.ApiError;
      case 'RetryExhaustedError':
        return ExitCode.ApiError;
      case 'StorageError':
        return ExitCode.StorageError;
      case 'UsageError':
        return ExitCode.Usage;
      default:
        return ExitCode.ApiError;
    }
  }

  private async handleReport(repo: RepoRef): Promise<ExitCode> {
    const { reporter, close } = this.deps.makeReporter(repo);
    try {
      const outcome = await reporter.generateReports(repo);
      if (outcome.isErr()) {
        return this.printReportOuterError(outcome.error);
      }

      let hasError = false;
      if (outcome.value.html.isOk()) {
        this.stdout(`Wrote ${outcome.value.html.value.path}`);
      } else {
        this.stderr(`Error: ${outcome.value.html.error.message}`);
        hasError = true;
      }

      if (outcome.value.json.isOk()) {
        this.stdout(`Wrote ${outcome.value.json.value.path}`);
      } else {
        this.stderr(`Error: ${outcome.value.json.error.message}`);
        hasError = true;
      }

      // BR16: success requires both formats to succeed, even though both are always attempted.
      return hasError ? ExitCode.ReportError : ExitCode.Success;
    } finally {
      await close();
    }
  }

  private printReportOuterError(error: ReportError): ExitCode {
    this.stderr(`Error: ${error.message}`);
    switch (error.kind) {
      case 'UsageError':
        return ExitCode.Usage;
      case 'StorageError':
        // Reviewer finding 2: a genuine storage failure is a distinct exit
        // code from the report-generation-error default, matching the
        // team.md exit-code convention (usage / API error / storage error /
        // report error) and the same mapping `printCollectError` already
        // uses for `CollectError`'s `StorageError` variant.
        return ExitCode.StorageError;
      default:
        return ExitCode.ReportError;
    }
  }
}

/** Validates and parses `owner/repo` into a `RepoRef`, or returns undefined on malformed input (BR15). */
export function parseRepoRef(value: string | undefined): RepoRef | undefined {
  if (!value) return undefined;
  const parts = value.split('/');
  if (parts.length !== 2) return undefined;
  const [owner, repo] = parts;
  if (!owner || !repo) return undefined;
  return { owner, repo };
}
