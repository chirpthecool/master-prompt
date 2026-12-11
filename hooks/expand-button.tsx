import type { ClientModule } from 'claude-code'

import { COVER, theme } from './theme'

// Desktop's classic layout: the small ⌃ on the footer row that brings the bar back. A
// Client, since the footer's own Buttons cannot be pressed; it posts, the hooks switch.
type State = { hover: boolean }

const ExpandButton: ClientModule<Record<string, never>, State> = (_props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    const press = () => surface.post({ press: true })
    surface.onPointer(ev => {
      if (ev.type === 'enter') surface.setState({ hover: true })
      if (ev.type === 'leave') surface.setState({ hover: false })
      if (ev.type === 'up' && (ev.button ?? 'left') === 'left') press()
    })
    surface.onKey(ev => {
      if (ev.key === 'return' || ev.key === 'enter' || ev.key === 'space' || ev.key === ' ') press()
    })
    surface.setState({ hover: false })
  }
  const hover = surface.state?.hover === true
  // One row of dim text like the footer's figures, no chip: a framed chip stood as tall as
  // the ✦ above it and ran into it. Theme keys, as it sits on the app's own background.
  return (
    <Box position="relative" paddingX={1}>
      <Text color={hover ? theme.value : theme.label}>⌃</Text>
      <Box {...COVER} />
    </Box>
  )
}

export default ExpandButton
