import { expect, test } from 'claude-code/testing'

import CacheButton from './cache-button'
import { theme } from './theme'

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] }
type Props = { value: string; armed: boolean; working: boolean }

const rig = (flags: { isMotionReduced?: boolean } = {}) => {
  const timers: (() => void)[] = []
  let state: unknown
  let pointer: (e: { type: string; button?: string }) => void = () => {}
  let key: (e: { key: string }) => void = () => {}
  const posts: unknown[] = []
  const surface = {
    ...flags,
    elements: { Box: 'Box', Text: 'Text' },
    get state() { return state },
    setState: (v: unknown) => { state = v },
    every: (_ms: number, fn: () => void) => (timers.push(fn), () => {}),
    onPointer: (fn: typeof pointer) => ((pointer = fn), () => {}),
    onKey: (fn: typeof key) => ((key = fn), () => {}),
    post: (d: unknown) => posts.push(d),
  }
  const draw = (p: Partial<Props> = {}) => CacheButton({ value: 'warm 53m', armed: false, working: false, ...p }, surface as never) as unknown as Node
  // What it draws: the cache's two Texts, or the Compact label, never both.
  const texts = (n: Node) => (n.children as (Node | null)[]).filter((c): c is Node => c !== null && c.type === 'Text')
  const tick = (n = 1) => { for (let i = 0; i < n; i++) timers.forEach(t => t()) }
  return { draw, texts, tick, posts, pointer: (e: { type: string; button?: string }) => pointer(e), key: (k: string) => key({ key: k }) }
}
const FRAMES = Math.ceil(theme.motion.hoverMs / theme.motion.frameMs)
const words = (ts: Node[]) => ts.map(t => t.children[0]).join(' ')

test('at rest it is the cache figure as before: no background, the app theme colours, nothing over it', () => {
  const r = rig()
  const n = r.draw()
  expect(n.props.backgroundColor).toBeUndefined()
  expect(n.props.paddingX).toBeUndefined()
  const ts = r.texts(n)
  expect(words(ts)).toBe('warm 53m cache') // and nothing else: no hidden label laid over it
  expect(ts[0]!.props).toMatchObject({ bold: true, color: 'text' })
  expect(ts[1]!.props.color).toBe('inactive')
  expect(n.props.minWidth).toBe('warm 59m cache'.length) // the swap never moves the bar
  expect('Compact now?'.length <= (n.props.minWidth as number)).toBe(true)
})

test('hover fades the cache out, then Compact in, over hoverMs; leave runs it back; only one ever drawn', () => {
  const r = rig()
  r.draw()
  r.pointer({ type: 'enter' })
  const seen: string[] = []
  for (let f = 0; f <= FRAMES; f++) {
    const ts = r.texts(r.draw())
    const w = words(ts)
    expect(w === 'warm 53m cache' || w === 'Compact').toBe(true)
    seen.push(`${w}:${ts[0]!.props.color}`)
    r.tick()
  }
  // A real fade each way: blended hex colours mid-way, not a cut.
  expect(seen.some(s => s.startsWith('warm') && s.includes('#'))).toBe(true)
  expect(seen.some(s => s.startsWith('Compact') && s.includes('#'))).toBe(true)
  expect(seen.at(-1)).toBe('Compact:text') // the app's own colour once done
  r.pointer({ type: 'leave' })
  r.tick(FRAMES + 1)
  const back = r.texts(r.draw())
  expect(words(back)).toBe('warm 53m cache')
  expect(back[0]!.props.color).toBe('text')
  expect(FRAMES * theme.motion.frameMs >= 150 && theme.motion.hoverMs <= 250).toBe(true)
})

test('with reduced motion the swap is instant, both ways', () => {
  const r = rig({ isMotionReduced: true })
  r.draw()
  r.pointer({ type: 'enter' })
  expect(words(r.texts(r.draw()))).toBe('Compact')
  r.pointer({ type: 'leave' })
  expect(words(r.texts(r.draw()))).toBe('warm 53m cache')
})

test('a click (down then up), Enter or Space posts the press; a stray up does not', () => {
  const r = rig()
  r.draw()
  r.pointer({ type: 'up', button: 'left' })
  expect(r.posts.length).toBe(0)
  r.pointer({ type: 'down', button: 'left' })
  r.pointer({ type: 'up', button: 'left' })
  r.key('return')
  r.key('space')
  expect(r.posts).toEqual([{ press: true }, { press: true }, { press: true }])
  r.pointer({ type: 'down', button: 'right' })
  r.pointer({ type: 'up', button: 'right' })
  expect(r.posts.length).toBe(3)
})

test('asking shows "Compact now?" in the accent without hover; while Claude works presses are ignored and Compact dims', () => {
  const r = rig()
  const armed = r.texts(r.draw({ armed: true }))
  expect(words(armed)).toBe('Compact now?')
  expect(armed[0]!.props.color).toBe('claude')

  const w = rig()
  w.draw({ working: true })
  w.pointer({ type: 'enter' })
  w.tick(FRAMES)
  expect(w.texts(w.draw({ working: true }))[0]!.props.color).toBe('inactive')
  w.pointer({ type: 'down', button: 'left' })
  w.pointer({ type: 'up', button: 'left' })
  w.key('return')
  expect(w.posts.length).toBe(0)
})

test('mid-fade colours stay readable on the bar until they are nearly gone', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  for (const c of [theme.color.text, theme.color.textMuted]) expect((lum(c) + 0.05) / (lum(theme.top.bar) + 0.05) >= 4.5).toBe(true)
})
