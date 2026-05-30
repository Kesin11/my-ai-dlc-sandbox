import { describe, expect, it, vi } from 'vitest'
import { UiService } from './ui-service.js'

describe('UiService', () => {
  it('returns notFound err when DB file does not exist (BR-10)', async () => {
    const service = new UiService()
    const result = await service.launch({ dbPath: '/nonexistent/path/db.duckdb' })
    expect(result.isErr()).toBe(true)
    const error = result._unsafeUnwrapErr()
    expect(error.kind).toBe('notFound')
    if (error.kind === 'notFound') {
      expect(error.message).toContain('/nonexistent/path/db.duckdb')
      expect(error.message).toContain("gha-report fetch")
    }
  })

  it('error message includes db path (BR-10)', async () => {
    const service = new UiService()
    const result = await service.launch({ dbPath: './missing.db' })
    const error = result._unsafeUnwrapErr()
    if (error.kind === 'notFound') {
      expect(error.message).toContain('./missing.db')
    }
  })
})
