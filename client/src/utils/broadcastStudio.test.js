import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeStudioPatch, getCueScene, getStudioCommand, getObsOutputStatus } from './broadcastStudio.js'

test('staging a graphic preserves unrelated program layers without changing Program', () => {
  const program = { layoutMode: 'split-2', layers: { introSlate: { visible: true }, lowerThird: { visible: false, position: 'bottom' }, ticker: { visible: true } } }
  const preview = mergeStudioPatch(program, { layers: { introSlate: { visible: false }, lowerThird: { visible: true, variant: 'lt-simple' } } })
  assert.deepEqual(preview, { layoutMode: 'split-2', layers: { introSlate: { visible: false }, lowerThird: { visible: true, position: 'bottom', variant: 'lt-simple' }, ticker: { visible: true } } })
  assert.equal(program.layers.introSlate.visible, true)
  assert.equal(program.layers.lowerThird.visible, false)
})

test('cue aliases select usable scenes while a note never selects a program scene', () => {
  assert.equal(getCueScene('intro'), 'opening')
  assert.equal(getCueScene('scoreboard'), 'leaderboard')
  assert.equal(getCueScene('replay'), 'replay')
  assert.equal(getCueScene(''), null)
})

test('Space on a focused button never takes; Alt+T is reserved outside controls', () => {
  const focused = { closest: () => ({}) }
  assert.equal(getStudioCommand({ code: 'Space', target: focused }), null)
  assert.equal(getStudioCommand({ code: 'KeyT', altKey: true, target: focused }), null)
  assert.equal(getStudioCommand({ code: 'KeyT', altKey: true, target: { closest: () => null } }), 'take')
  assert.equal(getStudioCommand({ code: 'KeyT', altKey: true, repeat: true }), null)
})

test('Digit1-Digit7 select scenes 1-7 outside controls, blocked in controls or with modifiers', () => {
  const outside = { closest: () => null }
  const focused = { closest: () => ({}) }
  const editable = { isContentEditable: true, closest: () => null }
  assert.equal(getStudioCommand({ code: 'Digit1', target: outside }), 'scene:1')
  assert.equal(getStudioCommand({ code: 'Digit7', target: outside }), 'scene:7')
  assert.equal(getStudioCommand({ code: 'Digit8', target: outside }), null)
  assert.equal(getStudioCommand({ code: 'Digit2', target: focused }), null)
  assert.equal(getStudioCommand({ code: 'Digit2', target: editable }), null)
  assert.equal(getStudioCommand({ code: 'Digit2', altKey: true, target: outside }), 'camera:2')
  assert.equal(getStudioCommand({ code: 'Digit1', altKey: true, target: outside }), 'camera:1')
  assert.equal(getStudioCommand({ code: 'Digit3', altKey: true, target: outside }), null)
  assert.equal(getStudioCommand({ code: 'Digit2', altKey: true, target: focused }), null)
  assert.equal(getStudioCommand({ code: 'Digit2', ctrlKey: true, target: outside }), null)
  assert.equal(getStudioCommand({ code: 'Digit2', shiftKey: true, target: outside }), null)
  assert.equal(getStudioCommand({ code: 'Digit2', repeat: true, target: outside }), null)
})

test('record-only never signals on air and a dropped connection makes output unknown', () => {
  assert.deepEqual(getObsOutputStatus(true, false, true), { outputUnknown: false, streamActive: false, recordActive: true })
  assert.deepEqual(getObsOutputStatus(false, true, false), { outputUnknown: true, streamActive: false, recordActive: false })
  assert.deepEqual(getObsOutputStatus(true, null, false), { outputUnknown: true, streamActive: false, recordActive: false })
})
