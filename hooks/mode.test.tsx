import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

// The mode selector beside Master prompt: light, standard, deep (the `budget` levels) or deep + images,
// in Desktop's bar and in VS Code's band, kept between sessions in $.store.

const USAGE = {
  startedAt: 0,
  context: { tokens: 50_000, window: 200_000, percent: 25 },
  rateLimits: [{ kind: 'five_hour', percentUsed: 42 }],
  promptCache: { isWarm: false, ttl: '1h' as const },
}
const BAND = {
  plugin: 'master-prompt',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const
const USED = { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }

type Btn = { key?: string; props: { key?: string; label?: string; autoFocus?: boolean; dimColor?: boolean } }
type Ui = { find: (q: never) => Promise<unknown>; press: (q: { key: string }) => Promise<void>; unmount: () => Promise<void> }

const rig = (on: On, store: Record<string, unknown> | 'locked' = {}) => {
  on('ui.render', ($, e) => $.ui.resolve(e).Box({}))
  mock.clock(on, { now: 1_000_000 })
  if (store === 'locked') {
    on('store.get', () => ({ value: undefined }))
    on('store.set', () => {
      throw new Error('store locked')
    })
  } else mock.store(on, store)
  const box = { text: 'add a login page' }
  const calls: { model: string; effort?: string; maxTokens?: number }[] = []
  const toasts: string[] = []
  const sent: string[] = []
  const gate = { hold: false, release: () => {}, onCall: () => {} }
  on('session.usage', () => ({ value: USAGE }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => (sent.push(e.text), { text: e.text }))
  on('prompt.read', () => ({ value: { text: box.text, cursor: box.text.length } }))
  on('prompt.fill', (_, e) => ((box.text = e.text), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('ui.toast', (_, e) => (toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', async (_, e) => {
    calls.push({ model: e.model as string, effort: e.effort as string | undefined, maxTokens: e.maxTokens as number | undefined })
    gate.onCall()
    if (gate.hold) await new Promise<void>(r => (gate.release = r))
    return { value: { isAnswered: true, text: `Enhanced ${calls.length}.`, usage: USED } }
  })
  return { box, calls, toasts, sent, gate }
}
const modeButton = async (ui: Ui) => (await ui.find({ type: 'Button', key: 'mode' } as never)) as (Btn & { children?: unknown[] }) | undefined
const modeLabel = async (ui: Ui) => (await modeButton(ui))?.props.label
// Press Master prompt on either surface: the Desktop pill is a Client, VS Code's a Button.
const pressMaster = async (ui: Ui & { post?: (d: unknown, q: { in: string }) => Promise<void> }, surface: string) =>
  surface === 'desktop' ? ui.post!({ press: true }, { in: 'master' }) : ui.press({ key: 'master' })
const buttonCount = async (ui: Ui) => {
  type N = { type?: string; children?: unknown[] }
  const count = (n: N | undefined): number => (n === undefined ? 0 : (n.type === 'Button' ? 1 : 0) + (n.children ?? []).reduce<number>((a, c) => a + (typeof c === 'object' ? count(c as N) : 0), 0))
  return count((await ui.find({ type: 'Box' } as never)) as N | undefined)
}

for (const surface of ['desktop', 'vscode'] as const) {
  test(`${surface}: one dim word names the mode and cycles light, standard, deep, deep + images on each press; the pick is used`, async ($, on) => {
    const r = rig(on)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    const ui = (await $.ui.mount({ ...BAND, surface })) as unknown as Ui
    const b = await modeButton(ui)
    // A plain, dim label alone (as Compact): no frame, no children; the label is its accessible name.
    expect(b?.props).toMatchObject({ label: 'light', plain: true, dimColor: true })
    expect(b?.children ?? []).toEqual([])
    const before = await buttonCount(ui)

    await ui.press({ key: 'mode' })
    expect(await modeLabel(ui)).toBe('standard')
    expect(await buttonCount(ui)).toBe(before) // no menu: nothing opens, so the row never grows or wraps
    await ui.press({ key: 'mode' })
    expect(await modeLabel(ui)).toBe('deep')
    await pressMaster(ui as never, surface)
    expect(r.calls.at(-1)).toMatchObject({ model: 'opus', effort: 'high', maxTokens: 8192 }) // deep reached the call
    await ui.press({ key: 'mode' })
    expect(await modeLabel(ui)).toBe('deep + images')
    await ui.press({ key: 'mode' })
    expect(await modeLabel(ui)).toBe('light') // round again
    r.box.text = 'add a signup page' // a new prompt (pressing on the same enhanced text steps up instead)
    await pressMaster(ui as never, surface)
    expect(r.calls.at(-1)).toMatchObject({ model: 'sonnet', effort: 'low', maxTokens: 2048 })
    await ui.unmount()
  })
}

test('two quick presses move two steps', async ($, on) => {
  rig(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'vscode' })) as unknown as Ui
  await Promise.all([ui.press({ key: 'mode' }), ui.press({ key: 'mode' })])
  expect(await modeLabel(ui)).toBe('deep')
  await ui.unmount()
})

test('the pick is kept between sessions and comes back on start', async ($, on) => {
  const r = rig(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'desktop' })) as unknown as Ui
  await ui.press({ key: 'mode' })
  // A new session (or a restart) reads it back from the store.
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await modeLabel(ui)).toBe('standard')
  await (ui as unknown as { post: (d: unknown, q: { in: string }) => Promise<void> }).post({ press: true }, { in: 'master' })
  expect(r.calls.at(-1)).toMatchObject({ model: 'sonnet', effort: 'medium' })
  await ui.unmount()
})

test('a stored mode from an earlier session is used from the start', async ($, on) => {
  const r = rig(on, { budget: 'deep' })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'vscode' })) as unknown as Ui
  expect(await modeLabel(ui)).toBe('deep')
  await ui.press({ key: 'master' })
  expect(r.calls.at(-1)?.model).toBe('opus')
  await ui.unmount()
})

for (const [name, stored] of [['nothing', {}], ['an unknown name', { budget: 'turbo' }], ['a number', { budget: 3 }]] as const) {
  test(`with ${name} stored, the budget setting's mode is used, and the cycle starts from it`, { options: { budget: 'standard' } }, async ($, on) => {
    const r = rig(on, stored)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = (await $.ui.mount({ ...BAND, surface: 'desktop' })) as unknown as Ui
    expect(await modeLabel(ui)).toBe('standard')
    await (ui as unknown as { post: (d: unknown, q: { in: string }) => Promise<void> }).post({ press: true }, { in: 'master' })
    expect(r.calls.at(-1)).toMatchObject({ model: 'sonnet', effort: 'medium' })
    await ui.press({ key: 'mode' })
    expect(await modeLabel(ui)).toBe('deep')
    await ui.unmount()
  })
}

test('changing the mode during an enhancement leaves the request already sent alone', async ($, on) => {
  const r = rig(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'vscode' })) as unknown as Ui
  r.gate.hold = true
  const called = new Promise<void>(go => (r.gate.onCall = go))
  const run = ui.press({ key: 'master' })
  await called
  await ui.press({ key: 'mode' })
  await ui.press({ key: 'mode' })
  r.gate.release()
  await run
  expect(r.calls).toHaveLength(1)
  expect(r.calls[0]).toMatchObject({ model: 'sonnet', effort: 'low', maxTokens: 2048 }) // as sent: light
  expect(r.box.text).toBe('Enhanced 1.')
  // The next new prompt uses the new pick.
  r.gate.hold = false
  r.box.text = 'add a signup page'
  await ui.press({ key: 'master' })
  expect(r.calls[1]?.model).toBe('opus')
  await ui.unmount()
})

test('a store that cannot be written says so and keeps the pick for the session', async ($, on) => {
  const r = rig(on, 'locked')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'desktop' })) as unknown as Ui
  await ui.press({ key: 'mode' })
  expect(await modeLabel(ui)).toBe('standard')
  expect(r.toasts.some(t => t.includes("Couldn't save the mode"))).toBe(true)
  await ui.unmount()
})

const send = ($: { prompt: { submit: (a: never) => Promise<unknown> } }, text: string, images = 0) =>
  $.prompt.submit({ text, wait: false, origin: { kind: 'composer' }, ...(images > 0 ? { attachments: Array.from({ length: images }, (_, i) => ({ type: 'image', mediaType: 'image/png', id: `img${i}` })) } : {}) } as never)

test('deep + images: a press on pasted images arms; Enter enhances with deep and sends that; the next send is as typed', async ($, on) => {
  const r = rig(on, { budget: 'deep + images' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'desktop' })) as unknown as Ui & { post: (d: unknown, q: { in: string }) => Promise<void> }
  r.box.text = '[Image #1] fix this layout'
  await pressMaster(ui, 'desktop')
  expect(r.calls).toHaveLength(0) // nothing to read until it is sent
  expect(r.box.text).toBe('[Image #1] fix this layout')
  expect(r.toasts.some(t => t.includes('Press Enter to send'))).toBe(true)
  await send($ as never, r.box.text, 1)
  expect(r.calls).toEqual([{ model: 'opus', effort: 'high', maxTokens: 8192 }])
  expect(r.sent.at(-1)).toBe('Enhanced 1.')
  // The pasted image was looked up by its handle; a test engine holds no bytes, so it is named back.
  expect(r.toasts.some(t => t.includes('Not inspected: [Image #1]'))).toBe(true)
  await send($ as never, 'thanks')
  expect(r.sent.at(-1)).toBe('thanks')
  expect(r.calls).toHaveLength(1)
  await ui.unmount()
})

test('deep + images: a second press disarms, and without pasted images a press rewrites the box as deep does', async ($, on) => {
  const r = rig(on, { budget: 'deep + images' })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'vscode' })) as unknown as Ui
  r.box.text = '[Image #1] fix this'
  await ui.press({ key: 'master' })
  await ui.press({ key: 'master' })
  await send($ as never, r.box.text, 1)
  expect(r.sent.at(-1)).toBe('[Image #1] fix this')
  expect(r.calls).toHaveLength(0)
  r.box.text = 'add a login page'
  await ui.press({ key: 'master' })
  expect(r.calls).toEqual([{ model: 'opus', effort: 'high', maxTokens: 8192 }])
  expect(r.box.text).toBe('Enhanced 1.')
  // Pressing again on its own result stays at this level: it never steps past deep.
  await ui.press({ key: 'master' })
  expect(r.calls[1]).toMatchObject({ model: 'opus', effort: 'high' })
  await ui.unmount()
})

test('changing the mode after arming disarms', async ($, on) => {
  const r = rig(on, { budget: 'deep + images' })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'vscode' })) as unknown as Ui
  r.box.text = '[Image #1] fix this'
  await ui.press({ key: 'master' })
  await ui.press({ key: 'mode' })
  await send($ as never, r.box.text, 1)
  expect(r.sent.at(-1)).toBe('[Image #1] fix this')
  expect(r.calls).toHaveLength(0)
  await ui.unmount()
})
