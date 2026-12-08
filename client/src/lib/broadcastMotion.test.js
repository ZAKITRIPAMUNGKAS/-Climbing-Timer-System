import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveStingerTiming, STINGER_STYLES, normalizeStingerSpeed } from './broadcastMotion.js'

const STYLES = [
  'diagonal-wipe',
  'vertical-shutter',
  'center-split',
  'kinetic-slam',
  'peak-reveal',
  'fade',
  'replay-wipe'
]

const SPEEDS = ['fast', 'normal', 'cinematic']

test('all 7 stinger styles x 3 speeds produce valid opaque cut windows', () => {
  for (const style of STYLES) {
    assert.ok(STINGER_STYLES[style], `Missing style metadata for ${style}`)
    for (const speed of SPEEDS) {
      const timing = resolveStingerTiming(style, speed)
      assert.equal(timing.normSpeed, speed)
      assert.ok(timing.coverMs > 0, `${style}/${speed} coverMs > 0`)
      assert.ok(timing.cutMs - timing.coverMs >= 50, `${style}/${speed} cutMs - coverMs >= 50ms`)
      assert.ok(timing.revealMs - timing.cutMs >= 80, `${style}/${speed} revealMs - cutMs >= 80ms`)
      assert.ok(timing.totalMs > timing.revealMs, `${style}/${speed} totalMs > revealMs`)
    }
  }
})

test('speed ordering: fast < normal < cinematic totalMs', () => {
  for (const style of STYLES) {
    const fast = resolveStingerTiming(style, 'fast')
    const normal = resolveStingerTiming(style, 'normal')
    const cinematic = resolveStingerTiming(style, 'cinematic')
    assert.ok(fast.totalMs < normal.totalMs, `${style}: fast < normal`)
    assert.ok(normal.totalMs < cinematic.totalMs, `${style}: normal < cinematic`)
  }
})

test('normalizeStingerSpeed maps dramatic to cinematic', () => {
  assert.equal(normalizeStingerSpeed('dramatic'), 'cinematic')
  assert.equal(normalizeStingerSpeed('unknown'), 'normal')
})
