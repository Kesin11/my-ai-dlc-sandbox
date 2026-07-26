#!/usr/bin/env node
import { Collector } from '../collector/collector.js';
import type { RepoRef } from '../domain/types.js';
import { Reporter } from '../report/reporter.js';
import { WorkflowRunRepository } from '../store/workflow-run-repository.js';
import { CliRunner } from './cli-runner.js';

const DB_PATH = '.ghworkflow/data.duckdb';
const HTML_REPORT_PATH = 'report/index.html';
const JSON_REPORT_PATH = 'report/data.json';

const runner = new CliRunner({
  makeCollector: (repo: RepoRef) => {
    const repository = new WorkflowRunRepository(DB_PATH, repo);
    const collector = new Collector(repository, DB_PATH);
    return { collector, close: () => repository.close() };
  },
  makeReporter: (repo: RepoRef) => {
    const repository = new WorkflowRunRepository(DB_PATH, repo);
    const reporter = new Reporter(repository, {
      htmlPath: HTML_REPORT_PATH,
      jsonPath: JSON_REPORT_PATH,
    });
    return { reporter, close: () => repository.close() };
  },
});

runner.run(process.argv.slice(2)).then((exitCode) => {
  process.exitCode = exitCode;
});
