import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'prompt-gauges',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const
const DRAFT = 'fix the login bug where users get logged out after refreshing the page'

// Stands for the engine: one model call recorded per request, as the API would bill it.
const rig = (on: On) => {
  const calls: { model: string; prompt: string; maxTokens?: number; effort?: string; thinking?: boolean }[] = []
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('prompt.read', () => ({ value: { text: DRAFT, cursor: DRAFT.length } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('model.complete', async (_, e) => {
    calls.push({ model: e.model, prompt: e.prompt, maxTokens: e.maxTokens, effort: e.effort, thinking: e.thinking })
    for (let i = 0; i < 10; i++) await Promise.resolve() // a real call takes time: presses can overlap it
    return { value: { isAnswered: true, text: 'Rewritten.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
  })
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> }) // the engine's empty band
  return calls
}

test('one press: exactly one light call, prompt holds only the instruction and the draft', async ($, on) => {
  const calls = rig(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(calls.length).toBe(1)
  expect(calls[0]!.model).toBe('sonnet')
  expect(calls[0]!.effort).toBe('low')
  expect(calls[0]!.thinking).toBe(false)
  expect(calls[0]!.maxTokens! <= 2048).toBe(true)
  expect(calls[0]!.prompt.length <= 600 + DRAFT.length).toBe(true) // no history, files or system prompt
  await ui.unmount()
})

test('rapid double and triple presses still make one call', async ($, on) => {
  const calls = rig(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await Promise.all([ui.press({ key: 'master' }), ui.press({ key: 'master' }), ui.press({ key: 'master' })])
  expect(calls.length).toBe(1)
  await ui.press({ key: 'master' }) // once done, the next press works again
  expect(calls.length).toBe(2)
  await ui.unmount()
})

test('no model call without a press: start, renders, measurements, clock', async ($, on) => {
  const calls = rig(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.now', () => ({ value: 1_800_000_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of ['vscode', 'desktop', 'terminal'] as const) await (await $.ui.mount({ ...BAND, surface })).unmount()
  expect(calls.length).toBe(0)
})

test('a call that throws is reported, the draft kept, and the button usable again', async ($, on) => {
  const toasts: string[] = []
  let filled = false
  let tries = 0
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('prompt.read', () => ({ value: { text: DRAFT, cursor: DRAFT.length } }))
  on('prompt.fill', () => ((filled = true), { isFilled: true, text: '', cursor: 0 }))
  on('ui.toast', (_, e) => (toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', () => { tries++; throw new Error('network down') })
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> })
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(filled).toBe(false)
  expect(toasts.some(t => t.includes('Master prompt failed'))).toBe(true)
  await ui.press({ key: 'master' }) // not stuck "rewriting"
  expect(tries).toBe(2)
  await ui.unmount()
})

test('edits made while a rewrite runs are never overwritten', async ($, on) => {
  let box = DRAFT
  const toasts: string[] = []
  let fills = 0
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => (fills++, (box = e.text), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('ui.toast', (_, e) => (toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', async () => {
    box = DRAFT + ' and add tests' // the person keeps typing while the model works
    return { value: { isAnswered: true, text: 'Rewritten.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
  })
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> })
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(fills).toBe(0)
  expect(box).toBe(DRAFT + ' and add tests')
  expect(toasts.some(t => t.includes('changed'))).toBe(true)
  await ui.unmount()
})
