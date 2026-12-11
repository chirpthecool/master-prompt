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
  // The cache's two Texts, then the overlaid Compact label.
  const parts = (n: Node) => {
    const [value, cache, layer] = (n.children as (Node | null)[]).filter(c => c !== null) as Node[]
    const compact = layer === undefined ? undefined : (layer.children as Node[])[0]!
    return { value: value!, cache: cache!, compact, layer }
  }
  const tick = (n = 1) => { for (let i = 0; i < n; i++) timers.forEach(t => t()) }
  return { draw, parts, tick, posts, pointer: (e: { type: string; button?: string }) => pointer(e), key: (k: string) => key({ key: k }) }
}
const FRAMES = Math.ceil(theme.motion.hoverMs / theme.motion.frameMs)
const chip = theme.pill.chip

test('at rest it reads as the cache and nothing is drawn over it; the width never changes', () => {
  const r = rig()
  const n = r.draw()
  const { value, cache, layer } = r.parts(n)
  expect(value.children[0]).toBe('warm 53m')
  expect(cache.children[0]).toBe('cache')
  expect(value.props.color).toBe(theme.color.text)
  // No hidden label on top: one in the chip's colour cut holes in the cache text (0.5.1).
  expect(layer).toBeUndefined()
  expect(n.props.minWidth).toBe(16)
  // 'warm 59m cache' and 'Compact now?' (plus padding) both fit the reserved width.
  expect('warm 59m cache'.length + 2 <= 16 && 'Compact now?'.length + 2 <= 16).toBe(true)
})

test('hover cross-fades to Compact over hoverMs and back on leave; nothing jumps', () => {
  const r = rig()
  r.draw()
  r.pointer({ type: 'enter' })
  // Every frame: while the cache text still shows, Compact is not drawn; once Compact is
  // drawn, the cache text is gone (the chip's colour) and Compact sits in a full-size layer.
  let sawFadeOut = false
  let sawFadeIn = false
  for (let f = 0; f <= FRAMES; f++) {
    const p = r.parts(r.draw())
    if (p.compact === undefined) sawFadeOut ||= p.value.props.color !== theme.color.text && p.value.props.color !== chip
    else {
      expect(p.value.props.color).toBe(chip)
      expect(p.layer!.props).toMatchObject({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 })
      sawFadeIn ||= p.compact.props.color !== theme.color.text
    }
    r.tick()
  }
  expect(sawFadeOut && sawFadeIn).toBe(true) // a real fade each way, not a cut
  const on = r.parts(r.draw())
  expect(on.compact?.props.color).toBe(theme.color.text)
  expect(on.value.props.color).toBe(chip) // the cache text faded out
  r.pointer({ type: 'leave' })
  r.tick(FRAMES + 1)
  const off = r.parts(r.draw())
  expect(off.value.props.color).toBe(theme.color.text)
  expect(off.compact).toBeUndefined()
  expect(FRAMES * theme.motion.frameMs >= 150 && theme.motion.hoverMs <= 250).toBe(true)
})

test('with reduced motion the swap is instant, both ways', () => {
  const r = rig({ isMotionReduced: true })
  r.draw()
  r.pointer({ type: 'enter' })
  expect(r.parts(r.draw()).compact?.props.color).toBe(theme.color.text)
  r.pointer({ type: 'leave' })
  expect(r.parts(r.draw()).value.props.color).toBe(theme.color.text)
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
  const armed = r.parts(r.draw({ armed: true }))
  expect(armed.compact?.children[0]).toBe('Compact now?')
  expect(armed.compact?.props.color).toBe(theme.pill.glyph)
  expect(armed.value.props.color).toBe(chip)

  const w = rig()
  w.draw({ working: true })
  w.pointer({ type: 'enter' })
  w.tick(FRAMES)
  expect(w.parts(w.draw({ working: true })).compact?.props.color).toBe(theme.pill.muted)
  w.pointer({ type: 'down', button: 'left' })
  w.pointer({ type: 'up', button: 'left' })
  w.key('return')
  expect(w.posts.length).toBe(0)
})

test('every label is readable on the chip (4.5:1)', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const ratio = (a: string) => (lum(a) + 0.05) / (lum(chip) + 0.05)
  for (const c of [theme.color.text, theme.pill.muted, theme.pill.glyph]) expect(ratio(c) >= 4.5).toBe(true)
})
