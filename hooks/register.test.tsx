import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import MasterButton from './master-button'
import { usageColor } from './usage'

const BAND = {
  plugin: 'master-prompt',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

// Stands for the engine beneath the plugin: its hint line, or an empty band.
const engine = (on: On) =>
  on('ui.render', ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const { hint, modes } = e.props as { hint?: string; modes?: readonly string[] }
    const text = hint ?? modes?.join(' & ')
    return text === undefined ? <Box /> : <Text>{text}</Text>
  })

// The row under the prompt, where terminal and desktop now draw the bar.
const HINT = {
  plugin: 'master-prompt',
  component: 'PromptHint',
  props: { isDraft: false, isWorking: false, hint: '? for shortcuts' },
} as const

// Desktop's footer, left of the model name.
const FOOTER = {
  plugin: 'master-prompt',
  component: 'SessionMode',
  props: { modes: ['focus'] },
} as const

const USAGE = {
  startedAt: 0,
  context: { tokens: 50_000, window: 200_000, percent: 25 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 42 },
    { kind: 'seven_day', percentUsed: 91.5 },
  ],
  promptCache: { isWarm: true, expiresAt: 0, ttl: '1h' as const },
}

for (const surface of ['terminal', 'desktop'] as const) {
  test(`gauges, cache and Master prompt on ${surface}`, async ($, on) => {
    engine(on)
    const clock = mock.clock(on, { now: 1_000_000 })
    const t0 = clock.now()
    let rough = 'add a login page'
    const sent: string[] = []

    on('session.usage', () => ({
      value: { ...USAGE, promptCache: { ...USAGE.promptCache, expiresAt: t0 + 42 * 60_000 } },
    }))
    on('session.model', () => ({ value: 'claude-opus-5-5' }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('prompt.read', () => ({ value: { text: rough, cursor: rough.length } }))
    on('model.complete', (_, e) => {
      sent.push(e.prompt)
      return { value: { isAnswered: true, text: 'Build a login page with tests.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
    })
    on('prompt.fill', (_, e) => {
      rough = e.text
      return { isFilled: true, text: e.text, cursor: e.text.length }
    })

    await $.session.start({ cwd: '/', surface, isInteractive: true })
    // Desktop: the figures are in the footer. Its button sits beside the message box,
    // a cell this kit cannot mount; the button is the same module the terminal mounts.
    const figures = surface === 'desktop' ? await $.ui.mount({ ...FOOTER, surface }) : await $.ui.mount({ ...HINT, surface: 'terminal' })
    const ui = await $.ui.mount({ ...HINT, surface: 'terminal' })

    expect(await figures.find({ type: 'Text', text: /^ctx$/ })).toBeUndefined() // the ctx pill is gone
    expect((await figures.find({ type: 'Text', text: /^42%$/ }))?.text).toBe('42%')
    expect((await figures.find({ type: 'Text', text: /^92%$/ }))?.text).toBe('92%')
    expect((await figures.find({ type: 'Text', text: /^42m$/ })) !== undefined).toBe(true)

    await clock.advance(30 * 60_000)
    expect((await figures.find({ type: 'Text', text: /^12m$/ })) !== undefined).toBe(true)
    await clock.advance(13 * 60_000)
    expect((await figures.find({ type: 'Text', text: /^cold$/ })) !== undefined).toBe(true)

    const frame = async () => JSON.stringify(await ui.find({ type: 'Box', in: 'master' } as never))
    const before = await frame()
    await ui.advance(400)
    expect(await frame()).not.toBe(before) // the outline's colour moved

    await ui.pointer({ type: 'down', x: 2, y: 1, button: 'left' })
    await ui.pointer({ type: 'up', x: 2, y: 1, button: 'left' })
    expect(sent[0]).toContain('add a login page')
    expect(rough).toBe('Build a login page with tests.')
    await ui.unmount()
  })
}

test('cache reads cold once expired, and an empty prompt calls no model', async ($, on) => {
    engine(on)
  let calls = 0
  mock.clock(on)
  on('session.usage', () => ({ value: { ...USAGE, promptCache: { isWarm: false, ttl: '1h' as const } } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.read', () => ({ value: { text: '  ', cursor: 0 } }))
  on('model.complete', () => {
    calls += 1
    return { value: { isAnswered: false, reason: 'empty-reply', usage: { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...HINT, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /^cold$/ })) !== undefined).toBe(true)
  await ui.post({ press: true }, { in: 'master' })
  expect(calls).toBe(0)
  await ui.unmount()
})

test('Master prompt states: hover eases in, Enter presses, busy shows and blocks a second press', async ($, on) => {
    engine(on)
  let calls = 0
  let release: () => void = () => {}
  on('session.usage', () => ({ value: USAGE }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.read', () => ({ value: { text: 'rough', cursor: 5 } }))
  on('prompt.fill', (_, e) => ({ isFilled: true, text: e.text, cursor: e.text.length }))
  on('model.complete', async () => {
    calls += 1
    await new Promise<void>(r => (release = r))
    return { value: { isAnswered: true, text: 'better', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...HINT, surface: 'terminal' })
  const box = async () => (await ui.find({ type: 'Box', in: 'master' } as never)) as { props: { backgroundColor: string } } | undefined

  const rest = (await box())?.props.backgroundColor
  await ui.pointer({ type: 'enter', x: 1, y: 1 })
  await ui.advance(80)
  const mid = (await box())?.props.backgroundColor
  await ui.advance(200)
  const full = (await box())?.props.backgroundColor
  expect(rest).toBe('#4a4a4a')
  expect(mid !== rest && mid !== full).toBe(true) // blended, not snapped
  expect(full).toBe('#525252')

  void ui.key({ key: 'return', in: 'master' })
  await ui.advance(40)
  expect(JSON.stringify(await box())).toContain('Rewriting…')
  await ui.key({ key: 'return', in: 'master' })
  expect(calls).toBe(1)
  release()
  await ui.advance(40)
  expect(JSON.stringify(await box())).toContain('Master prompt')
  await ui.unmount()
})

test('VS Code: the original band above the box (ctx, 5h, 7d, cache, then Master prompt), and the button works', async ($, on) => {
  engine(on)
  let filled = ''
  on('session.usage', () => ({ value: USAGE }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('prompt.read', () => ({ value: { text: 'rough', cursor: 5 } }))
  on('prompt.fill', (_, e) => ((filled = e.text), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('model.complete', () => ({ value: { isAnswered: true, text: 'better', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }))
  const above = await $.ui.mount({ ...BAND, surface: 'vscode' })
  const button = (await above.find({ type: 'Button' } as never)) as { props: { label: string } } | undefined
  expect(button?.props.label).toBe('✦ Master prompt')
  for (const label of [/^ctx$/, /^5h$/, /^7d$/, /^cache$/]) expect(await above.find({ type: 'Text', text: label })).toBeDefined()
  expect(await above.find({ type: 'Client' } as never)).toBeUndefined() // VS Code draws a Client empty
  const tree = JSON.stringify(await above.find({ type: 'Box' } as never))
  expect(/ctx.*5h.*7d.*◷.*cache.*✦ Master prompt$/.test((JSON.parse(tree) as { text: string }).text)).toBe(true) // the button last, on the right
  await above.press({ key: 'master' })
  expect(filled).toBe('better')
  await above.unmount()
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: no bar above the prompt; at its new site the engine's own text is kept`, async ($, on) => {
    engine(on)
    on('session.usage', () => ({ value: USAGE }))
    const above = await $.ui.mount({ ...BAND, surface })
    expect(await above.find({ type: 'Text', text: /^ctx$/ })).toBeUndefined()
    expect(await above.find({ type: 'Client' } as never)).toBeUndefined()
    await above.unmount()

    const under = surface === 'desktop' ? await $.ui.mount({ ...FOOTER, surface }) : await $.ui.mount({ ...HINT, surface })
    expect(await under.find({ type: 'Text', text: /^5h$/ })).toBeDefined()
    // Desktop's footer holds the figures; its button sits beside the message box.
    expect((await under.find({ type: 'Client' } as never)) !== undefined).toBe(surface !== 'desktop')
    expect(JSON.stringify(await under.find({ type: 'Box' } as never))).toContain(surface === 'desktop' ? 'focus' : '? for shortcuts')
    await under.unmount()
  })
}

test('terminal hint line stays one row: no borders on pills or button', async ($, on) => {
    engine(on)
  on('session.usage', () => ({ value: USAGE }))
  const ui = await $.ui.mount({ ...HINT, surface: 'terminal' })
  expect(JSON.stringify(await ui.find({ type: 'Box' } as never))).not.toContain('borderStyle')
  expect(JSON.stringify(await ui.find({ type: 'Box', in: 'master' } as never))).not.toContain('borderStyle')
  await ui.unmount()
})

test("desktop: hint line left alone, figures in the footer", async ($, on) => {
  engine(on)
  on('session.usage', () => ({ value: USAGE }))
  const hint = await $.ui.mount({ ...HINT, surface: 'desktop' })
  expect(await hint.find({ type: 'Client' } as never)).toBeUndefined()
  await hint.unmount()

  const footer = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  expect(await footer.find({ type: 'Client' } as never)).toBeUndefined()
  expect(await footer.find({ type: 'Text', text: /^5h$/ })).toBeDefined()
  await footer.unmount()
})

test('desktop footer: figures and the clock only, short enough for its one line', async ($, on) => {
  engine(on)
  const clock = mock.clock(on, { now: 1_800_000_000_000 })
  on('session.usage', () => ({ value: { ...USAGE, promptCache: { isWarm: true, expiresAt: clock.now() + 58 * 60_000, ttl: '1h' as const } } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  expect(await ui.find({ type: 'Button' } as never)).toBeUndefined()
  expect(await ui.find({ type: 'Client' } as never)).toBeUndefined()
  const texts: string[] = []
  const walk = (n: { type?: string; text?: string; children?: unknown[] } | undefined) => {
    if (!n || typeof n !== 'object') return
    if (n.type === 'Text') texts.push((n.children ?? []).join(''))
    else for (const c of n.children ?? []) walk(c as never)
  }
  const root = (await ui.find({ type: 'Box' } as never)) as never
  walk(root)
  const line = texts.filter(t => t !== 'focus').join(' ')
  expect(line).toBe('42% 5h 92% 7d ◷ 58m')
  expect(line.length <= 22).toBe(true) // the slot shows about 22 characters before "…"
  await ui.unmount()
})

test('figures follow each pushed measurement, colour included, with no refresh', async ($, on) => {
  engine(on)
  const clock = mock.clock(on, { now: 1_800_000_000_000 }) // epoch ms, as the engine's
  on('session.usage', () => ({ value: USAGE }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  const fiveHour = async () => (await ui.find({ type: 'Text', text: /%$|^–$|^↻/ })) as { text: string; props: { color: string; bold?: boolean } } | undefined

  expect((await fiveHour())?.text).toBe('42%')
  expect((await fiveHour())?.props.color).toBe(usageColor(42))
  await $.session.measure({ context: USAGE.context, rateLimits: [{ kind: 'five_hour', percentUsed: 77 }, { kind: 'seven_day', percentUsed: 10 }], changed: ['rateLimits'] })
  expect((await fiveHour())?.text).toBe('77%')
  expect((await fiveHour())?.props.color).toBe(usageColor(77))

  const resets = new Date(clock.now() + (3 * 60 + 14) * 60_000).toISOString()
  await $.session.measure({ context: USAGE.context, rateLimits: [{ kind: 'five_hour', percentUsed: 100, resetsAt: resets }, { kind: 'seven_day', percentUsed: 10 }], changed: ['rateLimits'] })
  expect((await fiveHour())?.text).toBe('↻ 3h 14m') // the reset timer replaces 100%
  expect((await fiveHour())?.props.bold).toBe(true)

  await $.session.measure({ context: USAGE.context, rateLimits: [], changed: ['rateLimits'] })
  expect((await fiveHour())?.text).toBe('–') // the window left: a dash, not a stale or blank figure
  await ui.unmount()
})

test('desktop footer: text only, the clock and its timer after the figures, no word "cache"', async ($, on) => {
  engine(on)
  on('session.usage', () => ({ value: USAGE }))
  const ui = await $.ui.mount({ ...FOOTER, surface: 'desktop' })
  expect(await ui.find({ type: 'Svg' } as never)).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^◷$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^cache$/ })).toBeUndefined()
  await ui.unmount()
})

test('icon-only Master prompt: just the ✦, the same outline, hover and press', async () => {
  const el = (type: string) => type
  const timers: (() => void)[] = []
  let state: unknown
  let pointer: (e: { type: string; button?: string }) => void = () => {}
  const posts: unknown[] = []
  const surface = {
    elements: { Box: el('Box'), Text: el('Text') },
    get state() { return state },
    setState: (v: unknown) => { state = v },
    every: (_ms: number, fn: () => void) => (timers.push(fn), () => {}),
    onPointer: (fn: typeof pointer) => ((pointer = fn), () => {}),
    onKey: () => () => {},
    post: (d: unknown) => posts.push(d),
  }
  const draw = () => JSON.stringify(MasterButton({ busy: false, iconOnly: true }, surface as never))
  const first = draw()
  expect(first).toContain('✦')
  expect(first).not.toContain('Master prompt')
  expect(first).toContain('borderStyle')
  pointer({ type: 'enter' })
  for (let i = 0; i < 6; i++) timers.forEach(t => t())
  expect(draw()).not.toBe(first) // hover eased the fill and outline in
  pointer({ type: 'down', button: 'left' })
  pointer({ type: 'up', button: 'left' })
  expect(posts).toEqual([{ press: true }])
})

// A hand-driven Client surface: frames advance only when the test ticks them.
const fakeSurface = (flags: { isMotionReduced?: boolean } = {}) => {
  const timers: (() => void)[] = []
  let state: unknown
  let pointer: (e: { type: string; button?: string }) => void = () => {}
  const posts: unknown[] = []
  const surface = {
    ...flags,
    elements: { Box: 'Box', Text: 'Text' },
    get state() { return state },
    setState: (v: unknown) => { state = v },
    every: (_ms: number, fn: () => void) => (timers.push(fn), () => {}),
    onPointer: (fn: typeof pointer) => ((pointer = fn), () => {}),
    onKey: () => () => {},
    post: (d: unknown) => posts.push(d),
  }
  type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] }
  const draw = (busy: boolean) => MasterButton({ busy, iconOnly: true }, surface as never) as unknown as Node
  const tick = (n = 1) => { for (let i = 0; i < n; i++) timers.forEach(t => t()) }
  const glyph = (n: Node) => n.children[0] as Node
  return { surface, draw, tick, glyph, posts, pointer: (e: { type: string; button?: string }) => pointer(e) }
}
const shape = (n: unknown): unknown =>
  typeof n === 'object' && n
    ? { type: (n as { type: string }).type, children: ((n as { children?: unknown[] }).children ?? []).map(c => (typeof c === 'string' ? 1 : shape(c))) }
    : n
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const dist = (a: string, b: string) => Math.max(...rgb(a).map((v, i) => Math.abs(v - rgb(b)[i]!)))

test('icon-only: one pastel rainbow shimmer that moves a little each frame', () => {
  const b = fakeSurface()
  b.draw(false)
  b.tick()
  const seen = new Set<string>()
  let prev = b.glyph(b.draw(false)).props.color as string
  for (let i = 0; i < 60; i++) {
    b.tick()
    const c = b.glyph(b.draw(false)).props.color as string
    expect(dist(prev, c) <= 16).toBe(true) // no frame jumps: smooth at 25fps
    seen.add(c)
    prev = c
  }
  expect(seen.size > 30).toBe(true) // it really moves round the wheel
  for (const c of seen) expect(Math.min(...rgb(c)) > 150).toBe(true) // pastel, like the shimmer stops
})

test('press hands off to loading: same element, colours eased, then the loading look exactly', () => {
  const b = fakeSurface()
  b.draw(false)
  b.tick(3)
  const idle = b.draw(false)
  b.pointer({ type: 'down', button: 'left' })
  b.pointer({ type: 'up', button: 'left' })
  expect(b.posts).toEqual([{ press: true }])

  // The engine flips busy: the very first busy frame is still the same element and size.
  const first = b.draw(true)
  expect(shape(first)).toEqual(shape(idle))
  expect(first.props.paddingX).toBe(idle.props.paddingX)
  expect(first.props.borderColor).not.toBe('#474747') // not cut straight to grey

  let edge = first.props.borderColor as string
  for (let i = 0; i < 4; i++) {
    b.tick()
    const next = b.draw(true).props.borderColor as string
    expect(dist(edge, next) <= 48).toBe(true) // eased in, no single-frame snap
    edge = next
  }
  // Settled: the loading animation as it always looked.
  const loading = b.draw(true)
  expect(loading.props.backgroundColor).toBe('#4a4a4a')
  expect(loading.props.borderColor).toBe('#474747')
  expect(b.glyph(loading).props.color).toBe('#929292')
  const frames = new Set<string>()
  for (let i = 0; i < 10; i++) { b.tick(); frames.add(b.glyph(b.draw(true)).children[0] as string) }
  expect(frames.size).toBe(10) // the spinner still turns, frame by frame

  // Presses while loading are ignored.
  b.pointer({ type: 'down', button: 'left' })
  b.pointer({ type: 'up', button: 'left' })
  expect(b.posts.length).toBe(1)
})

test('a rewrite that ends at once (done or failed) eases back with no stuck state', () => {
  const b = fakeSurface()
  b.draw(false)
  b.tick(2)
  b.draw(true)
  b.tick(1) // one frame into the handoff, then the rewrite is already over
  const mid = b.draw(false)
  expect(b.glyph(mid).children[0]).toBe('✦')
  expect(mid.props.borderColor).not.toBe('#474747')
  b.tick(5)
  const back = b.draw(false)
  expect(back.props.backgroundColor).toBe('#4a4a4a') // the idle chip again
  expect(b.glyph(back).props.color).not.toBe('#929292') // the rainbow, not the muted grey
})

test('reduced motion: no shimmer, no spinner, loading still plain to see', () => {
  const b = fakeSurface({ isMotionReduced: true })
  b.draw(false)
  b.tick(5)
  const a = b.glyph(b.draw(false)).props.color
  b.tick(5)
  expect(b.glyph(b.draw(false)).props.color).toBe(a) // still
  b.draw(true)
  const loading = b.draw(true)
  expect(b.glyph(loading).children[0]).toBe('…')
  expect(loading.props.borderColor).toBe('#474747') // snaps: no motion to sit through
})

test('light theme: the footer and hint line draw no fixed colours on the app background', async ($, on) => {
  engine(on)
  on('session.usage', () => ({ value: USAGE }))
  for (const mount of [{ ...FOOTER, surface: 'desktop' as const }, { ...HINT, surface: 'terminal' as const }, { ...BAND, surface: 'vscode' as const }]) {
    const ui = await $.ui.mount(mount)
    const tree = JSON.stringify(await ui.find({ type: 'Box' } as never))
    // Only the Master prompt Client draws its own background, so it may use fixed colours.
    const outside = tree.replace(/\{"type":"Client".*?\}\}/g, '')
    expect(/"(color|backgroundColor|borderColor)":"#/.test(outside)).toBe(false)
    await ui.unmount()
  }
})
