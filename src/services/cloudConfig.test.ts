import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeSupabaseConfig,
  isSupabaseConfigValid,
  classifyAuthError,
} from './cloudConfig.ts'

describe('cloudConfig service', () => {
  it('normalizes trailing slashes and validates real project URLs', () => {
    const cfg = normalizeSupabaseConfig(' https://abc.supabase.co/// ', ' eyJ123 ')
    assert.equal(cfg.url, 'https://abc.supabase.co')
    assert.equal(cfg.key, 'eyJ123')
    assert.equal(isSupabaseConfigValid(cfg), true)

    assert.equal(isSupabaseConfigValid({ url: 'https://your-project-ref.supabase.co', key: 'abc' }), false)
    assert.equal(isSupabaseConfigValid({ url: '', key: 'abc' }), false)
  })

  it('classifies auth errors accurately instead of always showing email-confirm guide', () => {
    const emailConfirm = classifyAuthError('Email not confirmed (400)')
    assert.equal(emailConfirm.category, 'email_unconfirmed')

    const badCreds = classifyAuthError('Invalid login credentials')
    assert.equal(badCreds.category, 'invalid_credentials')

    const netErr = classifyAuthError('Failed to fetch')
    assert.equal(netErr.category, 'network')
  })
})
