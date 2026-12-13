import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'master-prompt',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const
const ROUGH_PROMPT = 'fix the login bug where users get logged out after refreshing the page'

// Stands for the engine: one model call recorded per request, as the API would bill it.
const rig = (on: On) => {
  const calls: { model: string; prompt: string; maxTokens?: number; effort?: string; thinking?: boolean }[] = []
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('prompt.read', () => ({ value: { text: ROUGH_PROMPT, cursor: ROUGH_PROMPT.length } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('model.complete', async (_, e) => {
    calls.push({ model: e.model, prompt: e.prompt, maxTokens: e.maxTokens, effort: e.effort, thinking: e.thinking })
    for (let i = 0; i < 10; i++) await Promise.resolve() // a real call takes time: presses can overlap it
    return { value: { isAnswered: true, text: 'Rewritten.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
  })
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> }) // the engine's empty band
  return calls
}

test('one press: a light summary of the project, then one light rewrite; the next press reuses the summary', async ($, on) => {
  const calls = rig(on)
  // A one-file project: its first enhancement scans it and summarizes it once.
  on('session.root', () => ({ value: '/cost' }))
  on('fs.list', () => ({ value: [{ name: 'README.md', kind: 'file', size: 20, mtimeMs: 0, isLink: false }] as never }))
  on('fs.read', () => ({ value: '# Cost\nA login app.' as never }))
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(calls.length).toBe(2)
  for (const c of calls) {
    expect(c.model).toBe('sonnet')
    expect(c.effort).toBe('low')
    expect(c.thinking).toBe(false)
  }
  expect(calls[0]!.maxTokens! <= 1024).toBe(true) // the summary
  expect(calls[0]!.prompt.includes('=== README.md ===\n# Cost')).toBe(true)
  expect(calls[1]!.maxTokens! <= 2048).toBe(true) // the rewrite
  // The instruction, the summary and the prompt: no history or system prompt.
  expect(calls[1]!.prompt.length <= 900 + 'Rewritten.'.length + ROUGH_PROMPT.length + 50).toBe(true)
  await ui.press({ key: 'master' })
  expect(calls.length).toBe(3)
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

test('a call that throws is reported, the prompt kept, and the button usable again', async ($, on) => {
  const toasts: string[] = []
  let filled = false
  let tries = 0
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('prompt.read', () => ({ value: { text: ROUGH_PROMPT, cursor: ROUGH_PROMPT.length } }))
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
  let box = ROUGH_PROMPT
  const toasts: string[] = []
  let fills = 0
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => (fills++, (box = e.text), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('ui.toast', (_, e) => (toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', async () => {
    box = ROUGH_PROMPT + ' and add tests' // the person keeps typing while the model works
    return { value: { isAnswered: true, text: 'Rewritten.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
  })
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> })
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(fills).toBe(0)
  expect(box).toBe(ROUGH_PROMPT + ' and add tests')
  expect(toasts.some(t => t.includes('changed'))).toBe(true)
  await ui.unmount()
})

// A reply that used the whole token cap was cut off: it must never replace the prompt.
const capRig = (on: On, outputTokens: number, rough = ROUGH_PROMPT) => {
  const seen = { fills: 0, toasts: [] as string[], prompt: '' }
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('prompt.read', () => ({ value: { text: rough, cursor: rough.length } }))
  on('prompt.fill', (_, e) => (seen.fills++, { isFilled: true, text: e.text, cursor: e.text.length }))
  on('ui.toast', (_, e) => (seen.toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', (_, e) => ((seen.prompt = e.prompt), { value: { isAnswered: true, text: 'Rewritten, but cut', usage: { input_tokens: 1, output_tokens: outputTokens, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }))
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> })
  return seen
}

test('a reply cut off at the token cap keeps the prompt and says why', async ($, on) => {
  const seen = capRig(on, 2048)
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.fills).toBe(0)
  expect(seen.toasts.some(t => t.includes('too long'))).toBe(true)
  await ui.unmount()
})

test('a reply one token under the cap is used', async ($, on) => {
  const seen = capRig(on, 2047)
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.fills).toBe(1)
  await ui.unmount()
})

test('a non-ASCII prompt reaches the model whole', async ($, on) => {
  const rough = 'arregla el error de sesión 🔒 — ログアウトされる'
  const seen = capRig(on, 10, rough)
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.prompt.endsWith(rough)).toBe(true)
  expect(seen.fills).toBe(1)
  await ui.unmount()
})

// Prompts too long to rewrite within the cap are turned away before any tokens are spent.
const sizeRig = (on: On, rough: string) => {
  const seen = { calls: 0, toasts: [] as string[] }
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('prompt.read', () => ({ value: { text: rough, cursor: rough.length } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('ui.toast', (_, e) => (seen.toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', () => (seen.calls++, { value: { isAnswered: true, text: 'Rewritten.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }))
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> })
  return seen
}

test('a prompt at the length limit is rewritten', async ($, on) => {
  const seen = sizeRig(on, 'a'.repeat(4000))
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.calls).toBe(1)
  await ui.unmount()
})

test('a prompt one character over the limit makes no call and says why', async ($, on) => {
  const seen = sizeRig(on, 'a'.repeat(4001))
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.calls).toBe(0)
  expect(seen.toasts.some(t => t.includes('4,000'))).toBe(true)
  await ui.unmount()
})

test('the limit counts characters, not UTF-16 units: 4,000 emoji pass', async ($, on) => {
  const seen = sizeRig(on, '🔒'.repeat(4000))
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.calls).toBe(1)
  await ui.unmount()
})

// Spending more: a budget setting, and a repeat press on the mod's own rewrite going one level up.
const budgetRig = (on: On) => {
  let box = ROUGH_PROMPT
  const calls: { model: string; maxTokens?: number; effort?: string }[] = []
  const toasts: string[] = []
  on('session.usage', () => ({ value: { context: { percent: 1 }, rateLimits: [] } as never }))
  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => ((box = e.text), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('ui.toast', (_, e) => (toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', (_, e) => (calls.push({ model: e.model, maxTokens: e.maxTokens, effort: e.effort }), { value: { isAnswered: true, text: `Rewrite ${calls.length}`, usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }))
  on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box /> })
  return { calls, toasts, type: (t: string) => { box = t } }
}

test('pressing again on the unchanged rewrite steps up: light, standard, deep, then stays deep', async ($, on) => {
  const r = budgetRig(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  for (let i = 0; i < 4; i++) await ui.press({ key: 'master' })
  expect(r.calls.map(c => `${c.model}/${c.effort}/${c.maxTokens}`)).toEqual(['sonnet/low/2048', 'sonnet/medium/4096', 'opus/high/8192', 'opus/high/8192'])
  expect(r.toasts.some(t => t.includes('more effort'))).toBe(true)
  await ui.unmount()
})

test('a new or edited prompt starts again at the set budget', async ($, on) => {
  const r = budgetRig(on)
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  r.type('a new prompt')
  await ui.press({ key: 'master' })
  expect(r.calls.map(c => c.effort)).toEqual(['low', 'low'])
  await ui.unmount()
})

test('the budget setting picks the first press level and the length limit', { options: { budget: 'deep' } }, async ($, on) => {
  const r = budgetRig(on)
  r.type('a'.repeat(16000))
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(r.calls.map(c => `${c.model}/${c.effort}/${c.maxTokens}`)).toEqual(['opus/high/8192'])
  await ui.unmount()
})

test('wording: the instruction and the messages say prompt, never draft', async ($, on) => {
  const seen = capRig(on, 2048) // cut off: shows a message
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.prompt.includes('Rough prompt:\n')).toBe(true)
  expect(seen.prompt.endsWith(ROUGH_PROMPT)).toBe(true)
  expect(seen.toasts.length > 0).toBe(true)
  for (const text of [seen.prompt, ...seen.toasts]) expect(/draft/i.test(text)).toBe(false)
  await ui.unmount()
})

test('wording: the over-limit message says prompt, never draft', async ($, on) => {
  const seen = sizeRig(on, 'a'.repeat(4001))
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  await ui.press({ key: 'master' })
  expect(seen.toasts.some(t => t.includes('Your prompt is over'))).toBe(true)
  expect(seen.toasts.some(t => /draft/i.test(t))).toBe(false)
  await ui.unmount()
})
