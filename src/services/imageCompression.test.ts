import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  calculateTargetDimensions,
  estimateDataUrlBytes,
  formatByteSize,
} from './imageCompression.ts'

describe('imageCompression service', () => {
  it('preserves aspect ratio and never upscales smaller images', () => {
    // Landscape image larger than max
    assert.deepEqual(calculateTargetDimensions(4000, 3000, 1280, 1280), {
      width: 1280,
      height: 960,
    })

    // Portrait book cover larger than cover bounds
    assert.deepEqual(calculateTargetDimensions(1200, 1800, 360, 540), {
      width: 360,
      height: 540,
    })

    // Smaller image should NOT upscale
    assert.deepEqual(calculateTargetDimensions(600, 400, 1280, 1280), {
      width: 600,
      height: 400,
    })
  })

  it('estimates byte size from base64 data URLs accurately', () => {
    // "hello" in base64 is "aGVsbG8=" (8 chars, 1 padding -> 5 bytes)
    const sample = 'data:text/plain;base64,aGVsbG8='
    assert.equal(estimateDataUrlBytes(sample), 5)
    assert.equal(estimateDataUrlBytes('not-a-data-url'), 0)
  })

  it('formats byte sizes in human-readable B / KB / MB', () => {
    assert.equal(formatByteSize(512), '512 B')
    assert.equal(formatByteSize(2048), '2 KB')
    assert.equal(formatByteSize(1.5 * 1024 * 1024), '1.50 MB')
  })
})
