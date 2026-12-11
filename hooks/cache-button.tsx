import type { ClientModule } from 'claude-code'

import { COVER, ease, mix, theme } from './theme'

const C = theme.color
const BAR = theme.top.bar

// Desktop's bar: the prompt cache figure and Compact in one control. At rest it is the cache
// figure exactly as before (`warm 53m` and `cache`, no background, the app's own theme colours,
// beside the ring the hooks draw: a Client has no Svg). While the pointer is over it, or while
// Compact is asking, it fades to Compact. A press always means Compact: the cache figure has no
// action of its own. It posts; the hooks run the same pressCompact, its ask-first step included.
// `working`: Claude is mid-turn, Compact can't run, presses are ignored.
type Props = { value: string; armed: boolean; working: boolean }
type Ctl = { rest: boolean; working: boolean }
type State = { show: number; ctl: Ctl }

// `warm 59m cache` (and `Compact now?`) in cells, so the swap never moves the bar.
const WIDTH = 14

const CacheButton: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    const ctl: Ctl = { rest: false, working: props.working }
    // `show`: 0 the cache, 1 Compact; it eases over theme.motion.hoverMs, or jumps with reduced motion.
    const s = { show: 0, to: 0, down: false }
    const push = () => surface.setState({ show: s.show, ctl })
    surface.every(theme.motion.frameMs, () => {
      const d = theme.motion.frameMs / theme.motion.hoverMs
      const next = ctl.rest ? s.to : s.to > s.show ? Math.min(s.to, s.show + d) : Math.max(s.to, s.show - d)
      if (next !== s.show) (s.show = next), push()
    })
    const press = () => {
      if (!ctl.working) surface.post({ press: true })
    }
    surface.onPointer(ev => {
      if (ev.type === 'enter') s.to = 1
      if (ev.type === 'leave') (s.to = 0), (s.down = false)
      if (ev.type === 'down' && (ev.button ?? 'left') === 'left') s.down = true
      if (ev.type === 'up' && (ev.button ?? 'left') === 'left' && s.down) (s.down = false), press()
      if (ctl.rest) s.show = s.to
      push()
    })
    surface.onKey(ev => {
      if (ev.key === 'return' || ev.key === 'enter' || ev.key === 'space' || ev.key === ' ') press()
    })
    push()
  }
  const st = surface.state ?? { show: 0, ctl: { rest: false, working: props.working } }
  // Missing flags (some builds leave them unset) mean motion allowed.
  st.ctl.rest = surface.isMotionReduced === true
  st.ctl.working = props.working
  // Asking ("Compact now?") keeps Compact in view without the pointer.
  const t = props.armed ? 1 : st.show
  // Out, then in: the cache text fades out over the first half, Compact in over the second,
  // each half eased. Only one is ever drawn: a label in the background's colour is not
  // invisible over other text, it cuts holes in it. At either end each is in the app's own
  // theme colours; only mid-fade, which needs numbers to blend, are they the sampled hex.
  const out = ease(t * 2)
  const into = ease(t * 2 - 1)
  const fade = (key: string, hex: string, k: number) => (k === 0 ? key : mix(hex, BAR, k))
  const label = props.armed ? 'Compact now?' : 'Compact'
  const [compactKey, compactHex] = props.working ? [theme.label, C.textMuted] : props.armed ? [theme.cold, theme.pill.glyph] : [theme.value, C.text]
  return (
    <Box position="relative" minWidth={WIDTH} flexDirection="row" alignItems="center" gap={1}>
      {into > 0 ? <Text size="caption" color={fade(compactKey, compactHex, 1 - into)}>{label}</Text> : null}
      {into > 0 ? null : <Text size="caption" bold color={fade(theme.value, C.text, out)}>{props.value}</Text>}
      {into > 0 ? null : <Text size="caption" color={fade(theme.label, C.textMuted, out)}>cache</Text>}
      <Box {...COVER} />
    </Box>
  )
}

export default CacheButton
