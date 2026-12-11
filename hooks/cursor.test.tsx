import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import CacheButton from './cache-button'
import ExpandButton from './expand-button'
import MasterButton from './master-button'
import { COVER } from './theme'

// The app shows the text (I-beam) cursor over a mod's Text, and the API has no cursor prop.
// Every Box of ours that holds text directly must end in the empty COVER layer, and be
// `position="relative"` so the layer spans it: the pointer then rests on a plain box.
type Node = { type: string; key?: string; props: Record<string, unknown>; children?: (Node | string | null)[] }
const kids = (n: Node) => (n.children ?? []).filter((c): c is Node => typeof c === 'object' && c !== null)
const isCover = (n: Node | undefined) => n?.type === 'Box' && Object.entries(COVER).every(([k, v]) => n.props?.[k] === v) && kids(n).length === 0
// Boxes holding a Text (or a row of letter Texts) directly; `hint` holds the app's own labels.
const textBoxes = (n: Node): Node[] => {
  const holds = n.type === 'Box' && (n.key ?? n.props?.key) !== 'hint' && kids(n).some(c => c.type === 'Text' || (c.type === 'Box' && (c.key ?? c.props?.key) === undefined && kids(c).length > 0 && kids(c).every(g => g.type === 'Text')))
  return [...(holds ? [n] : []), ...kids(n).flatMap(c => (c.type === 'Box' && holds && kids(c).every(g => g.type === 'Text') ? [] : textBoxes(c)))]
}
const expectCovered = (tree: Node, where: string) => {
  const boxes = textBoxes(tree)
  expect(boxes.length > 0).toBe(true)
  for (const b of boxes) {
    const last = kids(b).at(-1)
    if (!isCover(last) || !['relative', 'absolute'].includes(b.props?.position as string)) throw new Error(`${where}: text not covered in ${JSON.stringify(kids(b).map(c => c.type))}`)
  }
}

const surface = (flags: Record<string, unknown> = {}) => {
  let state: unknown
  return {
    ...flags,
    elements: { Box: 'Box', Text: 'Text' },
    get state() { return state },
    setState: (v: unknown) => { state = v },
    every: () => () => {},
    onPointer: () => () => {},
    onKey: () => () => {},
    post: () => {},
  }
}

test('every drawn control lays the cover last over its text: the cache/Compact, the pill, the ✦, the ⌃', () => {
  for (const armed of [false, true]) expectCovered(CacheButton({ value: 'warm 53m', armed, working: false }, surface() as never) as unknown as Node, `cache armed=${armed}`)
  for (const busy of [false, true]) {
    expectCovered(MasterButton({ busy, pill: true }, surface() as never) as unknown as Node, 'pill')
    expectCovered(MasterButton({ busy }, surface() as never) as unknown as Node, 'button')
    expectCovered(MasterButton({ busy, iconOnly: true }, surface() as never) as unknown as Node, 'icon')
  }
  expectCovered(ExpandButton({}, surface() as never) as unknown as Node, 'expand')
})

test('the terminal hint line keeps no cover (no mouse there, and its one row has no room)', () => {
  const n = MasterButton({ busy: false, compact: true }, surface() as never) as unknown as Node
  expect(kids(n).some(isCover)).toBe(false)
})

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
type Mounted = { find: (q: never) => Promise<unknown>; press: (q: { key: string }) => Promise<void>; unmount: () => Promise<void> }

test('desktop: the bar figures and, in the classic layout, the footer figures are covered too', async ($, on: On) => {
  on('ui.render', ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const { modes } = e.props as { modes?: readonly string[] }
    return modes === undefined ? <Box /> : <Text>{modes.join(' & ')}</Text>
  })
  mock.clock(on, { now: 1_000_000 })
  on('session.usage', () => ({ value: USAGE }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const band = (await $.ui.mount(BAND as never)) as unknown as Mounted
  const footer = (await $.ui.mount(FOOTER as never)) as unknown as Mounted
  expectCovered((await band.find({ type: 'Box' } as never)) as Node, 'bar')
  await band.press({ key: 'minimize' })
  expectCovered((await footer.find({ type: 'Box' } as never)) as Node, 'footer')
  await band.unmount()
  await footer.unmount()
})
