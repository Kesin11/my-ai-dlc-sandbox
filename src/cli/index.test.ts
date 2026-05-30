import { describe, expect, it } from 'vitest'
import { buildProgram } from './index.js'

describe('CLI program structure', () => {
  it('has fetch command', () => {
    const program = buildProgram()
    const names = program.commands.map((c) => c.name())
    expect(names).toContain('fetch')
  })

  it('has report command', () => {
    const program = buildProgram()
    const names = program.commands.map((c) => c.name())
    expect(names).toContain('report')
  })

  it('has ui command', () => {
    const program = buildProgram()
    const names = program.commands.map((c) => c.name())
    expect(names).toContain('ui')
  })

  it('fetch command requires --repo option', () => {
    const program = buildProgram()
    const fetchCmd = program.commands.find((c) => c.name() === 'fetch')!
    const repoOpt = fetchCmd.options.find((o) => o.long === '--repo')
    expect(repoOpt).toBeDefined()
    expect(repoOpt!.mandatory).toBe(true)
  })

  it('fetch command has --workflow, --since, --db options', () => {
    const program = buildProgram()
    const fetchCmd = program.commands.find((c) => c.name() === 'fetch')!
    const optNames = fetchCmd.options.map((o) => o.long)
    expect(optNames).toContain('--workflow')
    expect(optNames).toContain('--since')
    expect(optNames).toContain('--db')
  })

  it('report command has --db, --workflow, --from, --to, --format, --output options', () => {
    const program = buildProgram()
    const reportCmd = program.commands.find((c) => c.name() === 'report')!
    const optNames = reportCmd.options.map((o) => o.long)
    expect(optNames).toContain('--db')
    expect(optNames).toContain('--workflow')
    expect(optNames).toContain('--from')
    expect(optNames).toContain('--to')
    expect(optNames).toContain('--format')
    expect(optNames).toContain('--output')
  })

  it('report --format defaults to html', () => {
    const program = buildProgram()
    const reportCmd = program.commands.find((c) => c.name() === 'report')!
    const formatOpt = reportCmd.options.find((o) => o.long === '--format')!
    expect(formatOpt.defaultValue).toBe('html')
  })

  it('--db defaults to ./gha-analytics.db', () => {
    const program = buildProgram()
    const fetchCmd = program.commands.find((c) => c.name() === 'fetch')!
    const dbOpt = fetchCmd.options.find((o) => o.long === '--db')!
    expect(dbOpt.defaultValue).toBe('./gha-analytics.db')
  })
})
