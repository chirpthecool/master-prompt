import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import ExpandButton from './expand-button'

// Desktop's two layouts: the bar above the box, and the classic one (figures in the
// footer, Master prompt beside the box). Minimize and the ⌃ switch between them.

const USAGE = {
  startedAt: 0,
  context: { tokens: 50_000, window: 200_000, percent: 25 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 42 },
    { kind: 'seven_day', percentUsed: 91.5 },
  ],
  promptCache: { isWarm: true, expiresAt: 0, ttl: '1h' as const },
}
const BAND = {
  plugin: 'master-prompt',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const
const FOOTER = { plugin: 'master-prompt', component: 'SessionMode', surface: 'desktop', props: { modes: ['focus'] } } as const
const BESIDE = {
  plugin: 'master-prompt',
  component: 'BesidePrompt',
  surface: 'desktop',
  props: { maxColumns: 12, floatRows: 4, floatColumns: 12, isWorking: false, view: {} },
} as const
const USED = { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }

type Mounted = { find: (q: never) => Promise<unknown>; unmount: () => Promise<void> }
type Found = { type: string; key?: string; props: Record<string, unknown>; text?: string; children?: (Found | string)[] }
const all = (n: Found | undefined, type: string): Found[] =>
  n === undefined ? [] : [...(n.type === type ? [n] : []), ...(n.children ?? []).flatMap(c => (typeof c === 'object' ? all(c, type) : []))]

// The engine beneath: an empty band, its own footer and cell.
type Mounter = { ui: { mount: (site: never) => Promise<unknown> } }
const rig = ($: Mounter, on: On) => {
  on('ui.render', ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const { modes } = e.props as { modes?: readonly string[] }
    return modes === undefined ? <Box /> : <Text>{modes.join(' & ')}</Text>
  })
  const box = { text: 'add a login page' }
  const gate = { release: () => {}, called: false, onCall: () => {}, onFill: () => {} }
  const called = new Promise<void>(go => (gate.onCall = go))
  const filled = new Promise<void>(go => (gate.onFill = go))
  mock.clock(on, { now: 1_000_000 })
  on('session.usage', () => ({ value: USAGE }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.read', () => ({ value: { text: box.text, cursor: box.text.length } }))
  on('prompt.fill', (_, e) => ((box.text = e.text), gate.onFill(), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('model.complete', async () => {
    gate.called = true
    gate.onCall()
    await new Promise<void>(r => (gate.release = r))
    return { value: { isAnswered: true, text: 'Build a login page with tests.', usage: USED } }
  })
  const mountAll = async () => ({
    band: (await $.ui.mount(BAND as never)) as unknown as Mounted & { press: (q: { key: string }) => Promise<void>; post: (d: unknown, q: { in: string }) => Promise<void> },
    footer: (await $.ui.mount(FOOTER as never)) as unknown as Mounted,
    beside: (await $.ui.mount(BESIDE as never)) as unknown as Mounted & { post: (d: unknown, q: { in: string }) => Promise<void> },
  })
  return { box, gate, called, filled, mountAll }
}

const isBar = async (m: { band: Mounted; footer: Mounted; beside: Mounted }) => {
  const band = (await m.band.find({ type: 'Box' } as never)) as Found | undefined
  const bandClients = all(band, 'Client').length
  const footer5h = (await m.footer.find({ type: 'Text', text: /^5h$/ } as never)) !== undefined
  const besideClients = all((await m.beside.find({ type: 'Box' } as never)) as Found | undefined, 'Client').map(c => c.key ?? c.props.key)
  // The bar's two Clients: the cache with Compact, and the Master prompt pill.
  if (bandClients === 2 && !footer5h && besideClients.length === 0) return true
  if (bandClients === 0 && footer5h && besideClients.join() === 'expand,master') return false
  throw new Error(`half-switched: band ${bandClients} footer5h ${footer5h} beside ${besideClients.join()}`)
}

test('Minimize swaps to the classic layout, the ⌃ swaps back, again and again', async ($, on) => {
  const r = rig($, on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const m = await r.mountAll()
  expect(await isBar(m)).toBe(true)
  // The minimize control: last in the bar, a dim glyph with no children (children made the
  // app frame it), after a spacer that grows to push it to the bar's right edge.
  const band = (await m.band.find({ type: 'Box' } as never)) as Found
  const buttons = all(band, 'Button')
  expect(buttons.at(-1)?.props).toMatchObject({ key: 'minimize', label: '⌄', plain: true, dimColor: true })
  expect(buttons.at(-1)?.children ?? []).toEqual([])
  const bar = all(band, 'Box').find(b => b.props?.key === 'bar')!
  const row = bar.children!.filter((c): c is Found => typeof c === 'object')
  expect(row.at(-1)?.props.key).toBe('minimize')
  expect(row.at(-2)?.props).toMatchObject({ key: 'end', flexGrow: 1 })
  for (let i = 0; i < 5; i++) {
    await m.band.press({ key: 'minimize' })
    expect(await isBar(m)).toBe(false)
    await m.beside.post({ press: true }, { in: 'expand' })
    expect(await isBar(m)).toBe(true)
  }
  // Once pressed, each control is gone from the drawing: a double click cannot switch twice.
  await m.band.press({ key: 'minimize' })
  expect(all((await m.band.find({ type: 'Box' } as never)) as Found | undefined, 'Button').length).toBe(0)
  await m.beside.post({ press: true }, { in: 'expand' })
  expect(all((await m.beside.find({ type: 'Box' } as never)) as Found | undefined, 'Client').length).toBe(0)
  expect(await isBar(m)).toBe(true)
  for (const u of Object.values(m)) await u.unmount()
})

test('the classic layout is the earlier one: figures in the footer, ✦ beside the box', async ($, on) => {
  const r = rig($, on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const m = await r.mountAll()
  await m.band.press({ key: 'minimize' })
  const texts: string[] = []
  const walk = (n: Found | string | undefined) => {
    if (n === undefined || typeof n !== 'object') return
    if (n.type === 'Text') texts.push((n.children ?? []).join(''))
    else for (const c of n.children ?? []) walk(c)
  }
  walk((await m.footer.find({ type: 'Box' } as never)) as Found)
  expect(texts.slice(0, 5)).toEqual(['42%', '5h', '92%', '7d', '◷']) // text only: no rings, no "cache"
  expect(texts.at(-1)).toBe('focus') // the app's mode label kept, last
  const beside = (await m.beside.find({ type: 'Box' } as never)) as Found
  const master = all(beside, 'Client').find(c => (c.key ?? c.props.key) === 'master')!
  expect(master.props.props).toMatchObject({ iconOnly: true })
  // The ✦ floats level with the box; the ⌃ stands on the footer row.
  const floated = all(beside, 'Box').find(b => b.props?.position === 'absolute')!
  expect(floated.props.bottom).toBe(2.09)
  for (const u of Object.values(m)) await u.unmount()
})

test('switching keeps the box, an enhancement in flight, and Undo', async ($, on) => {
  const r = rig($, on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const m = await r.mountAll()
  // Start an enhancement from the bar, then switch while it runs.
  void m.band.post({ press: true }, { in: 'master' })
  await r.called
  expect(r.gate.called).toBe(true)
  await m.band.press({ key: 'minimize' })
  // The ✦ beside the box shows the same run (busy) and a second press starts nothing.
  const master = async () => all((await m.beside.find({ type: 'Box' } as never)) as Found, 'Client').find(c => (c.key ?? c.props.key) === 'master')
  expect(((await master())!.props.props as { busy: boolean }).busy).toBe(true)
  await m.beside.post({ press: true }, { in: 'master' })
  r.gate.release()
  await r.filled
  expect(r.box.text).toBe('Build a login page with tests.')
  for (let i = 0; i < 500 && ((await master())!.props.props as { busy: boolean }).busy; i++) await Promise.resolve()
  expect(((await master())!.props.props as { busy: boolean }).busy).toBe(false)
  // Back on the bar, Undo from that run is there and works.
  await m.beside.post({ press: true }, { in: 'expand' })
  await m.band.press({ key: 'undo' })
  expect(r.box.text).toBe('add a login page')
  for (const u of Object.values(m)) await u.unmount()
})

test('the chosen layout survives a mod reload; terminal and VS Code ignore it', async ($, on) => {
  const r = rig($, on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const m = await r.mountAll()
  await m.band.press({ key: 'minimize' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true }) // as a reload runs it
  expect(await isBar(m)).toBe(false)
  for (const u of Object.values(m)) await u.unmount()
  const vscode = await $.ui.mount({ ...BAND, surface: 'vscode' })
  expect(((await vscode.find({ type: 'Button' } as never)) as Found | undefined)?.props.label).toBe('✦ Master prompt')
  await vscode.unmount()
  const terminal = await $.ui.mount({ plugin: 'master-prompt', component: 'PromptHint', surface: 'terminal', props: { isDraft: false, isWorking: false, hint: '?' } })
  expect((await terminal.find({ type: 'Client' } as never)) !== undefined).toBe(true)
  await terminal.unmount()
  // Phones: the minimized look, plain figures and a bare ✦ that presses Master prompt.
  const phone = await $.ui.mount({ plugin: 'master-prompt', component: 'PromptHint', surface: 'mobile', props: { isDraft: false, isWorking: false, hint: '?' } })
  const star = (await phone.find({ type: 'Button' } as never)) as Found | undefined
  expect(star?.props.label).toBe('Master prompt')
  expect(star?.props.plain).toBe(true)
  expect(JSON.stringify(star)).toContain('✦')
  expect((await phone.find({ type: 'Client' } as never)) === undefined).toBe(true)
  await phone.unmount()
})

test('the ⌃: one row of dim text, no chip; Enter, Space and a click each post one press; hover lifts it', () => {
  let state: unknown
  let pointer: (e: { type: string; button?: string }) => void = () => {}
  let key: (e: { key: string }) => void = () => {}
  const posts: unknown[] = []
  const surface = {
    elements: { Box: 'Box', Text: 'Text' },
    get state() { return state },
    setState: (v: unknown) => { state = v },
    onPointer: (fn: typeof pointer) => ((pointer = fn), () => {}),
    onKey: (fn: typeof key) => ((key = fn), () => {}),
    post: (d: unknown) => posts.push(d),
  }
  type Node = { props: Record<string, unknown>; children: (Node | string)[] }
  const draw = () => ExpandButton({}, surface as never) as unknown as Node
  const rest = draw()
  expect((rest.children[0] as Node).children[0]).toBe('⌃')
  // No border or fill: a framed chip stood as tall as the ✦ and ran into it.
  expect(rest.props.borderStyle === undefined && rest.props.backgroundColor === undefined).toBe(true)
  expect((rest.children[0] as Node).props.color).toBe('inactive')
  key({ key: 'return' })
  key({ key: 'space' })
  key({ key: 'x' })
  pointer({ type: 'up', button: 'right' })
  pointer({ type: 'up', button: 'left' })
  expect(posts.length).toBe(3)
  pointer({ type: 'enter' })
  expect((draw().children[0] as Node).props.color).toBe('text')
  pointer({ type: 'leave' })
  expect((draw().children[0] as Node).props.color).toBe('inactive')
})
