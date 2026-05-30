import { Command } from 'commander'
import { writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { FetchService } from '../services/fetch-service.js'
import { ReportService } from '../services/report-service.js'
import { UiService } from '../services/ui-service.js'
import type { AppError } from '../types.js'

const DEFAULT_DB = './gha-analytics.db'

function formatError(err: AppError): string {
  switch (err.kind) {
    case 'fetch':
      return err.cause.message
    case 'storage':
      return `Storage error: ${err.cause.message}`
    case 'notFound':
      return err.message
    case 'unavailable':
      return err.message
  }
}

export function buildProgram(): Command {
  const program = new Command()

  program
    .name('gha-report')
    .description('GitHub Actions analytics CLI')
    .version('0.1.0')

  program
    .command('fetch')
    .description('Fetch GitHub Actions workflow runs and store in DuckDB')
    .requiredOption('--repo <owner/repo>', 'Repository in owner/repo format')
    .option('--workflow <name>', 'Filter by workflow name')
    .option('--since <date>', 'Fetch runs created after this date (ISO 8601)')
    .option('--db <path>', 'Path to DuckDB database file', DEFAULT_DB)
    .action(async (opts) => {
      const service = new FetchService()
      const result = await service.run({
        repo: opts.repo,
        workflow: opts.workflow,
        since: opts.since ? new Date(opts.since) : undefined,
        dbPath: opts.db,
      })
      result.match(
        ({ fetchedCount, savedCount }) => {
          console.log(`Fetched ${fetchedCount} runs, saved ${savedCount} to ${opts.db}`)
        },
        (err) => {
          console.error(formatError(err))
          process.exit(1)
        },
      )
    })

  program
    .command('report')
    .description('Generate a report from stored workflow run data')
    .option('--db <path>', 'Path to DuckDB database file', DEFAULT_DB)
    .option('--workflow <name>', 'Filter by workflow name')
    .option('--from <date>', 'Start date (YYYY-MM-DD)')
    .option('--to <date>', 'End date (YYYY-MM-DD)')
    .option('--format <type>', 'Output format: html or json', 'html')
    .option('--output <path>', 'Output file path (default: stdout)')
    .action(async (opts) => {
      const service = new ReportService()
      const result = await service.run({
        dbPath: opts.db,
        workflow: opts.workflow,
        from: opts.from ? new Date(opts.from) : undefined,
        to: opts.to ? new Date(opts.to) : undefined,
        format: opts.format as 'html' | 'json',
        outputPath: opts.output,
      })
      result.match(
        ({ content }) => {
          if (opts.output) {
            writeFileSync(opts.output, content, 'utf8')
            console.log(`Report written to ${opts.output}`)
          } else {
            process.stdout.write(content)
          }
        },
        (err) => {
          console.error(formatError(err))
          process.exit(1)
        },
      )
    })

  program
    .command('ui')
    .description('Launch DuckDB UI in browser')
    .option('--db <path>', 'Path to DuckDB database file', DEFAULT_DB)
    .action(async (opts) => {
      const service = new UiService()
      const result = await service.launch({ dbPath: opts.db })
      result.match(
        () => {},
        (err) => {
          console.error(formatError(err))
          process.exit(1)
        },
      )
    })

  return program
}

async function main(): Promise<void> {
  const program = buildProgram()
  await program.parseAsync(process.argv)
}

// Only run when executed directly (not when imported by tests)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
