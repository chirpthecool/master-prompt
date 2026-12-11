import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

// The mode selector beside Master prompt: light, standard or deep (the `budget` levels),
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
  const gate = { hold: false, release: () => {}, onCall: () => {} }
  on('session.usage', () => ({ value: USAGE }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('prompt.read', () => ({ value: { text: box.text, cursor: box.text.length } }))
  on('prompt.fill', (_, e) => ((box.text = e.text), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('ui.toast', (_, e) => (toasts.push(JSON.stringify(e)), { value: undefined }))
  on('model.complete', async (_, e) => {
    calls.push({ model: e.model as string, effort: e.effort as string | undefined, maxTokens: e.maxTokens as number | undefined })
    gate.onCall()
    if (gate.hold) await new Promise<void>(r => (gate.release = r))
    return { value: { isAnswered: true, text: `Enhanced ${calls.length}.`, usage: USED } }
  })
  return { box, calls, toasts, gate }
}
const modeLabel = async (ui: Ui) => ((await ui.find({ type: 'Button', key: 'mode' } as never)) as Btn | undefined)?.props.label
const options = async (ui: Ui) =>
  (await Promise.all(['light', 'standard', 'deep'].map(n => ui.find({ type: 'Button', key: `mode-${n}` } as never)))) as (Btn | undefined)[]
// Press Master prompt on either surface: the Desktop pill is a Client, VS Code's a Button.
const pressMaster = async (ui: Ui & { post?: (d: unknown, q: { in: string }) => Promise<void> }, surface: string) =>
  surface === 'desktop' ? ui.post!({ press: true }, { in: 'master' }) : ui.press({ key: 'master' })

for (const surface of ['desktop', 'vscode'] as const) {
  test(`${surface}: the selector opens a menu with the current mode ticked; a pick closes it and is used`, async ($, on) => {
    const r = rig(on)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    const ui = (await $.ui.mount({ ...BAND, surface })) as unknown as Ui
    expect(await modeLabel(ui)).toBe('light ▾') // its label, and so its accessible name, names the mode
    expect((await options(ui)).every(o => o === undefined)).toBe(true) // closed

    await ui.press({ key: 'mode' })
    const [light, standard, deep] = await options(ui)
    expect(light?.props).toMatchObject({ label: '✓ light', autoFocus: true }) // the current one ticked, focus starts there
    expect(standard?.props.label).toBe('standard')
    expect(deep?.props.label).toBe('deep')

    await ui.press({ key: 'mode-deep' })
    expect((await options(ui)).every(o => o === undefined)).toBe(true) // closed by the pick
    expect(await modeLabel(ui)).toBe('deep ▾')

    await pressMaster(ui as never, surface)
    expect(r.calls.at(-1)).toMatchObject({ model: 'opus', effort: 'high', maxTokens: 8192 }) // deep reached the call

    // Pressing the selector again closes an open menu.
    await ui.press({ key: 'mode' })
    await ui.press({ key: 'mode' })
    expect((await options(ui)).every(o => o === undefined)).toBe(true)
    await ui.unmount()
  })
}

test('the pick is kept between sessions and comes back on start', async ($, on) => {
  const r = rig(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'desktop' })) as unknown as Ui
  await ui.press({ key: 'mode' })
  await ui.press({ key: 'mode-standard' })
  // A new session (or a restart) reads it back from the store.
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await modeLabel(ui)).toBe('standard ▾')
  await (ui as unknown as { post: (d: unknown, q: { in: string }) => Promise<void> }).post({ press: true }, { in: 'master' })
  expect(r.calls.at(-1)).toMatchObject({ model: 'sonnet', effort: 'medium' })
  await ui.unmount()
})

test('a stored mode from an earlier session is used from the start', async ($, on) => {
  const r = rig(on, { budget: 'deep' })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'vscode' })) as unknown as Ui
  expect(await modeLabel(ui)).toBe('deep ▾')
  await ui.press({ key: 'master' })
  expect(r.calls.at(-1)?.model).toBe('opus')
  await ui.unmount()
})

for (const [name, stored] of [['nothing', {}], ['an unknown name', { budget: 'turbo' }], ['a number', { budget: 3 }]] as const) {
  test(`with ${name} stored, the budget setting's mode is used`, { options: { budget: 'standard' } }, async ($, on) => {
    const r = rig(on, stored)
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    const ui = (await $.ui.mount({ ...BAND, surface: 'desktop' })) as unknown as Ui
    expect(await modeLabel(ui)).toBe('standard ▾')
    await (ui as unknown as { post: (d: unknown, q: { in: string }) => Promise<void> }).post({ press: true }, { in: 'master' })
    expect(r.calls.at(-1)).toMatchObject({ model: 'sonnet', effort: 'medium' })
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
  await ui.press({ key: 'mode-deep' })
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

test('sending the prompt closes the menu; a store that cannot be written says so and keeps the pick', async ($, on) => {
  const r = rig(on, 'locked')
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({ ...BAND, surface: 'desktop' })) as unknown as Ui
  await ui.press({ key: 'mode' })
  await $.prompt.submit({ text: 'hi', wait: false, origin: { kind: 'composer' } })
  expect((await options(ui)).every(o => o === undefined)).toBe(true)

  await ui.press({ key: 'mode' })
  await ui.press({ key: 'mode-deep' })
  expect(await modeLabel(ui)).toBe('deep ▾') // used for this session
  expect(r.toasts.some(t => t.includes("Couldn't save the mode"))).toBe(true)
  await ui.unmount()
})
