import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import MasterButton from './master-button'
import { ARM_MS, ringSvg } from './register'
import { theme } from './theme'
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

test('VS Code: one small Master prompt button above the message box, and it works', async ($, on) => {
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
  expect(await above.find({ type: 'Text', text: /^(5h|7d)$/ })).toBeUndefined() // the button alone
  await above.press({ key: 'master' })
  expect(filled).toBe('better')
  await above.unmount()
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: the bar above the prompt only on desktop; under the prompt the engine's own text is kept`, async ($, on) => {
    engine(on)
    on('session.usage', () => ({ value: USAGE }))
    const above = await $.ui.mount({ ...BAND, surface })
    expect(await above.find({ type: 'Text', text: /^ctx$/ })).toBeUndefined()
    // Desktop draws the reference bar there (its pill is a Client); the terminal nothing.
    expect((await above.find({ type: 'Client' } as never)) !== undefined).toBe(surface === 'desktop')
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
  for (const mount of [{ ...FOOTER, surface: 'desktop' as const }, { ...HINT, surface: 'terminal' as const }]) {
    const ui = await $.ui.mount(mount)
    const tree = JSON.stringify(await ui.find({ type: 'Box' } as never))
    // Only the Master prompt Client draws its own background, so it may use fixed colours.
    const outside = tree.replace(/\{"type":"Client".*?\}\}/g, '')
    expect(/"(color|backgroundColor|borderColor)":"#/.test(outside)).toBe(false)
    await ui.unmount()
  }
})


// Desktop's bar above the prompt box, after the reference video.
const SURVEY = { ...BAND, props: { ...BAND.props, hasSurvey: true } }
type Found = { type: string; props: Record<string, unknown>; hover?: Record<string, unknown>; text?: string; children?: Found[] }
const all = (n: Found | undefined, type: string): Found[] =>
  n === undefined ? [] : [...(n.type === type ? [n] : []), ...(n.children ?? []).flatMap(c => (typeof c === 'object' ? all(c, type) : []))]

test('desktop bar: context, 5h, 7d, the cache, then the Master prompt pill, live', async ($, on) => {
  engine(on)
  const clock = mock.clock(on, { now: 1_000_000 })
  const t0 = clock.now()
  let rough = 'add a pricing section'
  on('session.usage', () => ({ value: { ...USAGE, promptCache: { ...USAGE.promptCache, expiresAt: t0 + 53 * 60_000 } } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.read', () => ({ value: { text: rough, cursor: rough.length } }))
  on('prompt.fill', (_, e) => ((rough = e.text), { isFilled: true, text: e.text, cursor: e.text.length }))
  on('model.complete', () => ({ value: { isAnswered: true, text: 'Add a pricing section with three plans.', usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const root = async () => (await ui.find({ type: 'Box' } as never)) as unknown as Found

  // In the reference's order: figure then label, the cache warm with its minutes.
  expect(/^25%context42%5h92%7dwarm 53mcache/.test((await root()).text ?? '')).toBe(true)
  const pill = (await ui.find({ type: 'Client' } as never)) as unknown as Found
  expect(/master-button\.tsx$/.test(pill.props.module as string)).toBe(true)
  expect((pill.props.props as { pill?: boolean }).pill).toBe(true)

  // The ring carries the level; the value keeps the text colour.
  const svgs = all(await root(), 'Svg')
  expect(svgs.map(v => v.props.alt)).toEqual(['context 25% used', '5h 42% used', '7d 92% used', 'Prompt cache warm, 53 minutes left'])
  // Each arc's own stroke (the track has no round cap): 25% and 42% grey, 92% orange.
  const arc = (v: Found) => /stroke="(#[0-9a-f]{6})" stroke-width="[\d.]+" stroke-linecap/.exec(v.props.source as string)?.[1]
  expect(svgs.map(arc)).toEqual([theme.top.arc.low, theme.top.arc.low, theme.top.arc.high, theme.top.cache])
  expect((svgs[1]!.props.source as string).match(/<circle/g)?.length).toBe(2) // track and arc
  expect((await ui.find({ type: 'Text', text: /^92%$/ }))?.props.color).toBe('text')

  // The cache item is outlined in orange; the bar outline shows only on hover.
  const boxes = all(await root(), 'Box')
  expect(boxes.find(b => b.props.key === 'cache')?.props.borderColor).toBe('claude')
  const outline = boxes.find(b => b.props.display === 'none')!
  expect(outline.props).toMatchObject({ position: 'absolute', borderStyle: 'round', borderColor: 'suggestion' })
  expect(outline.hover).toEqual({ display: 'flex' }) // revealed while the pointer is over the keyed bar
  expect(boxes[0]!.props.key).toBe('bar')

  // Counts down, then cold with an empty ring.
  await clock.advance(50 * 60_000)
  expect((await ui.find({ type: 'Text', text: /^warm 3m$/ })) !== undefined).toBe(true)
  await clock.advance(4 * 60_000)
  expect((await ui.find({ type: 'Text', text: /^cold$/ })) !== undefined).toBe(true)
  expect((all(await root(), 'Svg')[3]!.props.source as string).match(/<circle/g)?.length).toBe(1)

  // The pill enhances the prompt, as the button beside the box does.
  await ui.post({ press: true }, { in: 'master' })
  expect(rough).toBe('Add a pricing section with three plans.')
  await ui.unmount()
})

test('desktop bar: a full limit shows its reset countdown in orange; missing data a dash', async ($, on) => {
  engine(on)
  const clock = mock.clock(on, { now: 1_000_000 })
  const resets = new Date(clock.now() + (2 * 60 + 14) * 60_000).toISOString()
  on('session.usage', () => ({ value: { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 100, resetsAt: resets }] } as never }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const full = await ui.find({ type: 'Text', text: /^↻ 2h 14m$/ })
  expect(full?.props).toMatchObject({ color: 'claude', bold: true })
  expect((await ui.find({ type: 'Text', text: /^–$/ }))?.props.color).toBe('inactive') // 7d not reported
  await ui.unmount()
})

test('desktop bar: yields to a survey, and the terminal and VS Code bands are unchanged', async ($, on) => {
  engine(on)
  on('session.usage', () => ({ value: USAGE }))
  const survey = await $.ui.mount({ ...SURVEY, surface: 'desktop' })
  expect(await survey.find({ type: 'Client' } as never)).toBeUndefined()
  await survey.unmount()
  const vscode = await $.ui.mount({ ...BAND, surface: 'vscode' })
  expect(await vscode.find({ type: 'Svg' } as never)).toBeUndefined() // still the button alone
  expect((await vscode.find({ type: 'Button' } as never)) !== undefined).toBe(true)
  await vscode.unmount()
})

test('desktop bar: ring arcs read at 3:1 or more on both a white and the dark page', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05) }
  for (const c of [...Object.values(theme.top.arc), theme.top.cache]) {
    expect(ratio(c, '#ffffff') >= 3).toBe(true)
    expect(ratio(c, '#252523') >= 3).toBe(true)
  }
})

test('ring svg: the arc covers its share of the circle, clamped, with no dot when empty', () => {
  const c = 2 * Math.PI * ((theme.top.ring - theme.top.ringStroke) / 2)
  const dash = (f: number) => Number(/stroke-dasharray="([\d.]+) /.exec(ringSvg(f, '#d97757'))?.[1])
  expect(Math.abs(dash(0.5) - c / 2) < 1e-9).toBe(true)
  expect(Math.abs(dash(53 / 60) - (53 / 60) * c) < 1e-9).toBe(true)
  expect(Math.abs(dash(4 / 5) - 0.8 * c) < 1e-9).toBe(true) // a 5-minute cache with 4 left
  expect(Math.abs(dash(7) - c) < 1e-9).toBe(true) // clamped full
  expect(ringSvg(0, '#d97757').match(/<circle/g)?.length).toBe(1)
  expect(ringSvg(-1, '#d97757').match(/<circle/g)?.length).toBe(1)
})

test('light theme: the desktop bar draws no fixed colours on the app background', async ($, on) => {
  engine(on)
  on('session.usage', () => ({ value: USAGE }))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const tree = JSON.stringify(await ui.find({ type: 'Box' } as never)).replace(/\{"type":"Client".*?\}\}/g, '')
  expect(/"(color|backgroundColor|borderColor)":"#/.test(tree)).toBe(false)
  await ui.unmount()
})

// The bar's pill: the same Client module, the `pill` look.
const pillSurface = (flags: { isMotionReduced?: boolean } = {}) => {
  const b = fakeSurface(flags)
  type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] }
  const draw = (busy: boolean) => MasterButton({ busy, pill: true }, b.surface as never) as unknown as Node
  const letters = (n: Node) => ((n.children[1] as Node).children as Node[])
  const tileGlyph = (n: Node) => ((n.children[0] as Node).children[0] as Node)
  return { ...b, draw, letters, tileGlyph }
}

test('pill: ✦ on its tile, then "Master prompt" one letter a colour, every one readable', () => {
  const b = pillSurface()
  const n = b.draw(false)
  expect(b.tileGlyph(n).children[0]).toBe('✦')
  expect(b.tileGlyph(n).props.color).toBe(theme.pill.glyph)
  expect((n.children[0] as unknown as { props: { backgroundColor: string } }).props.backgroundColor).toBe(theme.pill.tile)
  expect(b.letters(n).map(l => l.children[0]).join('')).toBe('Master prompt')
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  // Round a whole loop, each letter holds 4.5:1 on the chip.
  for (let f = 0; f < 60; f++) {
    for (const l of b.letters(b.draw(false))) {
      expect((lum(l.props.color as string) + 0.05) / (lum(theme.pill.chip) + 0.05) >= 4.5).toBe(true)
    }
    b.tick()
  }
})

test('pill: the rainbow travels left to right, smoothly', () => {
  const b = pillSurface()
  b.draw(false)
  const at = () => b.letters(b.draw(false)).map(l => l.props.color as string)
  const before = at()
  expect(new Set(before).size > 8).toBe(true) // the letters differ: a rainbow, not one colour
  const frames: string[][] = [before]
  for (let i = 0; i < 6; i++) { b.tick(); frames.push(at()) }
  for (let i = 1; i < frames.length; i++) for (let k = 0; k < 13; k++) {
    if (k === 6) continue // the space
    expect(dist(frames[i - 1]![k]!, frames[i]![k]!) <= 24).toBe(true) // no jumps at 25 fps
  }
  expect(frames[6]!.join()).not.toBe(before.join()) // it moves
})

test('pill: the label runs round the wheel the rainbow way (red, orange, yellow...) and moves right', () => {
  const b = pillSurface()
  b.draw(false)
  const hueOf = (hex: string) => {
    const [r, g, bl] = rgb(hex).map(v => v / 255) as [number, number, number]
    const mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn
    const h = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4
    return (h * 60 + 360) % 360
  }
  const at = () => b.letters(b.draw(false)).map(l => l.props.color as string)
  const before = at()
  for (let k = 0; k < 12; k++) {
    if (k === 5 || k === 6) continue // either side of the space
    const step = (hueOf(before[k + 1]!) - hueOf(before[k]!) + 360) % 360
    expect(Math.abs(step - theme.pill.step) < 3).toBe(true) // forward round the wheel
  }
  // A letter step is 3 frames of hue: after 3 frames each letter wears its left neighbour's colour.
  const perFrame = (360 * theme.motion.frameMs) / theme.motion.shimmerMs
  b.tick(theme.pill.step / perFrame)
  const after = at()
  for (let k = 1; k < 13; k++) expect(dist(after[k]!, before[k - 1]!) <= 2).toBe(true)
})

test('pill: press posts once, loading keeps the size and greys the letters, reduced motion is still', () => {
  const b = pillSurface()
  const idle = b.draw(false)
  b.pointer({ type: 'down', button: 'left' })
  b.pointer({ type: 'up', button: 'left' })
  expect(b.posts).toEqual([{ press: true }])
  const first = b.draw(true)
  expect(shape(first)).toEqual(shape(idle)) // same element, same letter count: nothing shifts
  b.tick(8)
  const loading = b.draw(true)
  expect(b.letters(loading).every(l => l.props.color === '#929292')).toBe(true)
  expect(b.tileGlyph(loading).children[0]).not.toBe('✦') // the spinner
  b.pointer({ type: 'down', button: 'left' })
  b.pointer({ type: 'up', button: 'left' })
  expect(b.posts.length).toBe(1) // ignored while loading

  const still = pillSurface({ isMotionReduced: true })
  still.draw(false)
  const a = still.letters(still.draw(false)).map(l => l.props.color).join()
  still.tick(10)
  expect(still.letters(still.draw(false)).map(l => l.props.color).join()).toBe(a)
})

// Compact, in the desktop bar: asks first, then compacts once.
const COMPACTED = { messages: [{ role: 'user', text: 'Summary of the conversation so far.', toolUses: [] }] }
const compactRig = (on: On, answer: () => unknown) => {
  engine(on)
  const clock = mock.clock(on, { now: 1_000_000 })
  const calls: unknown[] = []
  const toasts: string[] = []
  on('session.usage', () => ({ value: USAGE }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.compact', (_, e) => (calls.push(e), answer() as never))
  on('ui.toast', (_, e) => (toasts.push(JSON.stringify(e)), { value: undefined }))
  return { clock, calls, toasts }
}
const label = async (ui: { find: (q: never) => Promise<unknown> }) =>
  ((await ui.find({ type: 'Button', key: 'compact' } as never)) as { props?: { label?: string } } | undefined)?.props?.label

test('Compact: the first press asks, the second compacts once', async ($, on) => {
  const r = compactRig(on, () => COMPACTED)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await label(ui)).toBe('Compact')
  await ui.press({ key: 'compact' })
  expect(await label(ui)).toBe('Compact now?')
  expect(r.calls.length).toBe(0) // asked, not done
  await r.clock.advance(ARM_MS - 1000)
  await ui.press({ key: 'compact' })
  expect(r.calls.length).toBe(1)
  expect(await label(ui)).toBe('Compact')
  await r.clock.advance(ARM_MS * 2) // the old disarm timer is gone: nothing re-fires
  expect(r.calls.length).toBe(1)
  expect(r.toasts).toEqual([])
  await ui.unmount()
})

test('Compact: left armed, it disarms after the wait; the next press only asks again', async ($, on) => {
  const r = compactRig(on, () => COMPACTED)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'compact' })
  await r.clock.advance(ARM_MS)
  expect(await label(ui)).toBe('Compact')
  await ui.press({ key: 'compact' })
  expect(r.calls.length).toBe(0)
  expect(await label(ui)).toBe('Compact now?')
  await ui.unmount()
})

test('Compact: while Claude works it is dim text, nothing to press', async ($, on) => {
  compactRig(on, () => COMPACTED)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, isWorking: true } })
  expect(await ui.find({ type: 'Button', key: 'compact' } as never)).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^Compact$/ }))?.props.color).toBe('inactive')
  await ui.unmount()
})

test('Compact: a vetoed or failed compaction says why', async ($, on) => {
  let answer: () => unknown = () => ({ skip: 'a hook kept the conversation' })
  const r = compactRig(on, () => answer())
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'compact' })
  await ui.press({ key: 'compact' })
  expect(r.toasts.some(t => t.includes('Compact skipped: a hook kept the conversation'))).toBe(true)
  answer = () => { throw new Error('a turn is running') }
  await ui.press({ key: 'compact' })
  await ui.press({ key: 'compact' })
  expect(r.toasts.some(t => t.includes('Compact failed (') && t.includes('the conversation is unchanged'))).toBe(true)
  expect(await label(ui)).toBe('Compact') // disarmed after either outcome
  await ui.unmount()
})

test('Compact: a reload clears an armed state its timer no longer guards', async ($, on) => {
  const r = compactRig(on, () => COMPACTED)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'compact' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true }) // as a reload runs it
  expect(await label(ui)).toBe('Compact')
  expect(r.calls.length).toBe(0)
  await ui.unmount()
})
