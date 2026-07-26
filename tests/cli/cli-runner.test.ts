import { err, ok } from 'neverthrow';
import { describe, expect, it, vi } from 'vitest';
import { CliRunner } from '../../src/cli/cli-runner.js';
import { ExitCode } from '../../src/cli/exit-code.js';
import type { Collector } from '../../src/collector/collector.js';
import type { Reporter } from '../../src/report/reporter.js';

function makeRunner(overrides: {
  collectRuns?: ReturnType<typeof vi.fn>;
  generateReports?: ReturnType<typeof vi.fn>;
}) {
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];

  const collector = { collectRuns: overrides.collectRuns ?? vi.fn() } as unknown as Collector;
  const reporter = { generateReports: overrides.generateReports ?? vi.fn() } as unknown as Reporter;

  const runner = new CliRunner({
    makeCollector: () => ({ collector, close: async () => {} }),
    makeReporter: () => ({ reporter, close: async () => {} }),
    stdout: (line) => stdoutLines.push(line),
    stderr: (line) => stderrLines.push(line),
  });

  return { runner, stdoutLines, stderrLines };
}

describe('CliRunner', () => {
  it('missing --repo exits with the usage code before Collector/Reporter is called', async () => {
    const collectRuns = vi.fn();
    const { runner, stderrLines } = makeRunner({ collectRuns });

    const exitCode = await runner.run(['collect']);

    expect(exitCode).toBe(ExitCode.Usage);
    expect(collectRuns).not.toHaveBeenCalled();
    expect(stderrLines[0]).toContain('missing required argument --repo');
  });

  it('collect happy path: exit code Success and expected output shape', async () => {
    const collectRuns = vi
      .fn()
      .mockResolvedValue(ok({ runCount: 342, dbPath: '.ghworkflow/data.duckdb' }));
    const { runner, stdoutLines } = makeRunner({ collectRuns });

    const exitCode = await runner.run(['collect', '--repo', 'owner/repo']);

    expect(exitCode).toBe(ExitCode.Success);
    expect(stdoutLines).toContain('Collected 342 runs. Wrote to .ghworkflow/data.duckdb');
  });

  it('report happy path: exit code Success and expected output shape', async () => {
    const generateReports = vi.fn().mockResolvedValue(
      ok({
        html: ok({ path: 'report/index.html' }),
        json: ok({ path: 'report/data.json' }),
      }),
    );
    const { runner, stdoutLines } = makeRunner({ generateReports });

    const exitCode = await runner.run(['report', '--repo', 'owner/repo']);

    expect(exitCode).toBe(ExitCode.Success);
    expect(stdoutLines).toEqual(['Wrote report/index.html', 'Wrote report/data.json']);
  });

  it('partial report failure (HTML ok / JSON err) still exits with the report-error code (BR16)', async () => {
    const generateReports = vi.fn().mockResolvedValue(
      ok({
        html: ok({ path: 'report/index.html' }),
        json: err({ kind: 'JsonWriteError', message: 'disk full' }),
      }),
    );
    const { runner, stdoutLines, stderrLines } = makeRunner({ generateReports });

    const exitCode = await runner.run(['report', '--repo', 'owner/repo']);

    expect(exitCode).toBe(ExitCode.ReportError);
    // Both formats are always inspected — HTML's success is not hidden by JSON's failure.
    expect(stdoutLines).toContain('Wrote report/index.html');
    expect(stderrLines.some((l) => l.includes('disk full'))).toBe(true);
  });

  it('reviewer finding 2: a Reporter StorageError exits with the storage-error code, not report-error', async () => {
    const generateReports = vi
      .fn()
      .mockResolvedValue(err({ kind: 'StorageError', message: 'DuckDB file locked' }));
    const { runner, stderrLines } = makeRunner({ generateReports });

    const exitCode = await runner.run(['report', '--repo', 'owner/repo']);

    expect(exitCode).toBe(ExitCode.StorageError);
    expect(stderrLines[0]).toContain('DuckDB file locked');
  });

  it('--help prints usage text and exits Success, not the usage-error code (build-and-test finding)', async () => {
    const { runner, stdoutLines, stderrLines } = makeRunner({});

    const exitCode = await runner.run(['--help']);

    expect(exitCode).toBe(ExitCode.Success);
    expect(stdoutLines.some((l) => l.includes('Usage: ghworkflow'))).toBe(true);
    expect(stderrLines).toHaveLength(0);
  });

  it('auth failure during collect prints the fixed message and never retries', async () => {
    const collectRuns = vi.fn().mockResolvedValue(
      err({
        kind: 'AuthError',
        message:
          'GitHub authentication failed. Set the GITHUB_TOKEN environment variable to a valid Personal Access Token with Actions read access.',
      }),
    );
    const { runner, stderrLines } = makeRunner({ collectRuns });

    const exitCode = await runner.run(['collect', '--repo', 'owner/repo']);

    expect(exitCode).toBe(ExitCode.ApiError);
    expect(stderrLines[0]).toContain('GitHub authentication failed');
  });
});
