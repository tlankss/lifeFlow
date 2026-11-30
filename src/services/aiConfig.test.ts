import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeAIConfig,
  validateAIConfigForTest,
  DEFAULT_AI_BASE_URL,
  DEFAULT_AI_MODEL,
} from './aiConfig.ts'

describe('aiConfig service', () => {
  it('normalizes trailing slashes and fills defaults', () => {
    const cfg = normalizeAIConfig({
      apiKey: '  sk-test-123  ',
      baseUrl: ' https://api.deepseek.com/v1/// ',
      model: '  ',
    })
    assert.equal(cfg.apiKey, 'sk-test-123')
    assert.equal(cfg.baseUrl, DEFAULT_AI_BASE_URL)
    assert.equal(cfg.model, DEFAULT_AI_MODEL)
  })

  it('requires API key for remote endpoints but allows empty key for localhost Ollama', () => {
    const remoteErr = validateAIConfigForTest({
      apiKey: '',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
    })
    assert.ok(remoteErr && remoteErr.includes('API Key'))

    const localErr = validateAIConfigForTest({
      apiKey: '',
      baseUrl: 'http://localhost:11434/v1',
      model: 'qwen2.5:7b',
    })
    assert.equal(localErr, null)
  })
})
