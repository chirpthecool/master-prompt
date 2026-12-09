// Every colour and size the bar draws with, measured from the VS Code
// Claude Code composer (reference screenshot, sampled pixel by pixel).
export const theme = {
  color: {
    border: '#474747', // composer card edge
    chip: '#4a4a4a', // "Opus 5.5 Low" pill
    chipHover: '#525252', // estimated: one step lighter than chip
    chipActive: '#424242', // estimated: one step darker than chip
    text: '#cccccc', // toolbar labels, pill text
    textMuted: '#929292', // "Low" in the pill
    icon: '#969696', // "/" and "Auto" glyphs
    accent: '#865a51', // send button
    accentHover: '#9c6a5f', // estimated: accent lifted ~10%
    accentSoft: '#815850', // expired-cache clock tint
    accentText: '#e9cfc8', // estimated: readable on accent, 7:1 on chip
    ringTrack: '#5a5a5a', // estimated: between chip and divider
  },
  // The usage gradient: the figure's colour as a window fills.
  usage: {
    empty: '#ffffff', // 0%
    half: '#257ddf', // 50%: the Desktop footer's circle icon, sampled
    full: '#d97757', // 90% and up: Claude orange
    missing: '#929292', // no figure: muted, as the pills' unit
  },
  // Desktop's Master prompt beside the message box, in character cells. Calibrated
  // from two screenshots: 1.65 rows moved it 26px (~15.8px a row) and 1.375 columns
  // 10px (~7.3px a column). Its cell stands 11px right of the box, as it should.
  beside: {
    lift: 2.09, // 33px: the pill's centre level with the box's centre
    gap: 0, // the cell's own 11px gap from the box is right
  },
  size: {
    icon: 12, // px: toolbar glyphs are ~12px in the reference
    ring: 12,
    ringStroke: 2,
  },
  motion: {
    hoverMs: 160, // within 120–250ms
    pressMs: 120,
    frameMs: 40, // 25 fps eased steps for the hover and press blends
    shimmerMs: 2400, // one slow pass of the sparkle's soft gradient
  },
  // The icon-only Master prompt's rainbow: the sparkle's shimmer, round the whole
  // hue wheel at the same pastel strength as the SHIMMER stops (one loop a shimmerMs).
  rainbow: {
    s: 0.42, // saturation of the ✦, as the shimmer's stops
    l: 0.82, // lightness of the ✦, as the shimmer's stops
    edgeL: 0.55, // the hue as lent to the outline
    edgeMix: 0.35, // how much of it the clay outline takes: still mostly clay
  },
} as const

export type Theme = typeof theme

// Blends two #rrggbb colours: t=0 gives a, t=1 gives b.
export const mix = (a: string, b: string, t: number) => {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16)
  const k = Math.min(1, Math.max(0, t))
  return '#' + [0, 1, 2].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, '0')).join('')
}

// easeOutCubic: quick start, soft landing.
export const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)

// hsl → #rrggbb; h in degrees, s and l from 0 to 1.
export const hsl = (h: number, s: number, l: number) => {
  const k = (n: number) => (((n + h / 30) % 12) + 12) % 12 // hue may be negative
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return '#' + [0, 8, 4].map(n => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('')
}
