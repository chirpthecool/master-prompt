import type { ClientModule } from 'claude-code'

import { COVER, ease, hsl, mix, theme } from './theme'

const C = theme.color
const R = theme.rainbow
const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
// The sparkle's shimmer: a soft warm loop around the accent, never saturated.
const SHIMMER = [C.accentText, '#e6d3c2', '#d9d4e6', '#cfdde3', C.accentText] as const
const LABEL_WIDTH = 13 // "Master prompt"; "Rewriting…" is padded to it, so nothing shifts

// `compact`: the terminal's one-row hint line, so no border there.
// `iconOnly`: the ✦ alone (Desktop's classic layout, beside the message box), its shimmer a rainbow.
// `pill`: Desktop's bar above the box: ✦ and the label a rainbow wave, one row, no border.
type Props = { busy: boolean; compact?: boolean; iconOnly?: boolean; pill?: boolean }
type Ctl = { rest: boolean; busy: boolean }
type State = { hover: number; press: number; load: number; phase: number; spin: number; ctl: Ctl }

const shimmerAt = (phase: number) => {
  const x = phase * (SHIMMER.length - 1)
  const i = Math.min(SHIMMER.length - 2, Math.floor(x))
  return mix(SHIMMER[i]!, SHIMMER[i + 1]!, x - i)
}

const MasterButton: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    // Timers outlive this call: they keep the live values, each draw reads them.
    const ctl: Ctl = { rest: false, busy: props.busy }
    // `load` eases into the loading look and back out: no state is ever cut in.
    const s = { hover: 0, press: 0, load: props.busy ? 1 : 0, phase: 0, spin: 0, hoverTo: 0, pressTo: 0 }
    const push = () => surface.setState({ hover: s.hover, press: s.press, load: s.load, phase: s.phase, spin: s.spin, ctl })
    const step = (from: number, to: number, ms: number) =>
      from === to ? to : to > from ? Math.min(to, from + theme.motion.frameMs / ms) : Math.max(to, from - theme.motion.frameMs / ms)
    surface.every(theme.motion.frameMs, () => {
      const before = JSON.stringify(s)
      s.hover = ctl.rest ? s.hoverTo : step(s.hover, s.hoverTo, theme.motion.hoverMs)
      s.press = ctl.rest ? s.pressTo : step(s.press, s.pressTo, theme.motion.pressMs)
      s.load = ctl.rest ? (ctl.busy ? 1 : 0) : step(s.load, ctl.busy ? 1 : 0, theme.motion.hoverMs)
      if (!ctl.rest) {
        s.phase = (s.phase + theme.motion.frameMs / theme.motion.shimmerMs) % 1
        if (ctl.busy) s.spin = (s.spin + 1) % SPIN.length
      }
      if (JSON.stringify(s) !== before) push()
    })
    const press = () => {
      if (!ctl.busy) surface.post({ press: true })
    }
    surface.onPointer(ev => {
      if (ev.type === 'enter') s.hoverTo = 1
      if (ev.type === 'leave') { s.hoverTo = 0; s.pressTo = 0 }
      if (ev.type === 'down' && (ev.button ?? 'left') === 'left') s.pressTo = 1
      if (ev.type === 'up' && (ev.button ?? 'left') === 'left') {
        const wasDown = s.pressTo === 1
        s.pressTo = 0
        if (wasDown) press()
      }
      push()
    })
    surface.onKey(ev => {
      if (ev.key === 'return' || ev.key === 'enter' || ev.key === 'space' || ev.key === ' ') press()
    })
    push()
  }

  const st = surface.state ?? { hover: 0, press: 0, load: props.busy ? 1 : 0, phase: 0, spin: 0, ctl: { rest: false, busy: props.busy } }
  // Missing flags (some builds leave them unset) mean focused, motion allowed.
  st.ctl.rest = surface.isWindowFocused === false || surface.isMotionReduced === true
  st.ctl.busy = props.busy

  const hov = ease(st.hover)
  const p = ease(st.press)
  const ld = st.ctl.rest ? (props.busy ? 1 : 0) : ease(st.load) // no motion: the loading look at once
  const busy = props.busy
  // One element throughout: the idle look below blends by `ld` into the loading
  // look (chip, grey border, muted spinner), so pressing flows straight into it.
  const hue = st.phase * 360
  const clay = mix(mix(C.accent, C.accentHover, hov), C.accent, p)
  const idleEdge = props.iconOnly && !st.ctl.rest ? mix(clay, hsl(hue, R.s, R.edgeL), R.edgeMix) : clay
  const idleGlyph = st.ctl.rest ? C.accentText : props.iconOnly ? hsl(hue, R.s, R.l) : shimmerAt(st.phase)
  const bg = mix(mix(mix(C.chip, C.chipHover, hov), C.chipActive, p), C.chip, ld)
  const edge = mix(idleEdge, C.border, ld)
  const fg = mix(mix(C.text, '#ffffff', hov * 0.35), C.textMuted, ld)
  const glyph = busy ? (st.ctl.rest ? '…' : SPIN[st.spin]!) : '✦'
  const glyphColor = mix(idleGlyph, C.textMuted, ld)
  const label = (busy ? 'Rewriting…' : 'Master prompt').padEnd(LABEL_WIDTH, ' ')

  if (props.pill) {
    // One letter a Text, each a hue step on from the last (red, orange, yellow, ... left to
    // right); `hue` turning moves the colours rightward. Still, but coloured, at rest.
    const P = theme.pill
    const chip = mix(mix(mix(P.chip, P.chipHover, hov), P.chipActive, p), P.chip, ld)
    const letters = [...label].map((ch, i) => (
      <Text size="caption" weight="medium" color={mix(hsl(i * P.step - hue, P.s, P.l), C.textMuted, ld)}>{ch}</Text>
    ))
    // No border and no tile: a border costs a row above and below, and the tile drew as a
    // wide padded block at body size; the ✦ is a caption glyph like the letters.
    return (
      <Box position="relative" backgroundColor={chip} paddingX={1} flexDirection="row" alignItems="center" gap={1}>
        <Text size="caption" color={mix(P.glyph, C.textMuted, ld)}>{glyph}</Text>
        <Box flexDirection="row">{letters}</Box>
        <Box {...COVER} />
      </Box>
    )
  }

  return (
    <Box {...(props.compact ? {} : { borderStyle: 'round', borderColor: edge })} position="relative" backgroundColor={bg} paddingX={1} flexDirection="row" gap={1}>
      <Text color={glyphColor}>{glyph}</Text>
      {props.iconOnly ? null : <Text size="caption" weight="medium" color={fg}>{label}</Text>}
      {props.compact ? null : <Box {...COVER} />}
    </Box>
  )
}

export default MasterButton
