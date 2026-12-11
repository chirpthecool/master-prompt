import type { ClientModule } from 'claude-code'

import { ease, mix, theme } from './theme'

const C = theme.color
const P = theme.pill

// Desktop's bar: the prompt cache figure and Compact in one control. At rest it reads as the
// cache (`warm 53m cache`, beside the ring the hooks draw: a Client has no Svg); while the pointer is over it, or while Compact is
// asking, the label cross-fades to Compact. A press always means Compact: the cache figure
// has no action of its own. It posts; the hooks run the same pressCompact as before, its
// ask-first step included. `working`: Claude is mid-turn, Compact can't run, presses are ignored.
// Drawn here, not with the host's Button, because only a Client can fade: it paints its own
// chip (as the Master prompt pill does), so its colours are fixed and blend to that chip.
type Props = { value: string; armed: boolean; working: boolean }
type Ctl = { rest: boolean; working: boolean }
type State = { show: number; ctl: Ctl }

// Wide enough (padding included) for `Compact now?` and `warm 59m cache`, so the label swap never moves the bar.
const WIDTH = 16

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
  // Out, then in: the cache text fades out over the first half, Compact in over the second.
  // The two never show at once, and Compact is not drawn at all until its half, because a
  // label in the chip's colour is not invisible: laid over the cache text it cuts holes in it.
  // Each half eased on its own, so both show a few frames of fade.
  const out = ease(t * 2)
  const into = ease(t * 2 - 1)
  const cacheFg = (c: string) => mix(c, P.chip, out)
  const compactColor = props.working ? P.muted : props.armed ? P.glyph : C.text
  const label = props.armed ? 'Compact now?' : 'Compact'
  return (
    <Box position="relative" backgroundColor={P.chip} paddingX={1} minWidth={WIDTH} flexDirection="row" alignItems="center" gap={1}>
      <Text size="caption" bold color={cacheFg(C.text)}>{props.value}</Text>
      <Text size="caption" color={cacheFg(P.muted)}>cache</Text>
      {into > 0 ? (
        <Box position="absolute" top={0} bottom={0} left={0} right={0} flexDirection="row" alignItems="center" justifyContent="center">
          <Text size="caption" weight="medium" color={mix(P.chip, compactColor, into)}>{label}</Text>
        </Box>
      ) : null}
    </Box>
  )
}

export default CacheButton
