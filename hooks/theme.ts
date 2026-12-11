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
    accent: '#865a51', // send button
    accentHover: '#9c6a5f', // estimated: accent lifted ~10%
    accentText: '#e9cfc8', // estimated: readable on accent, 7:1 on chip
  },
  // Colours drawn straight on the app's background are theme keys: a mod cannot
  // tell light from dark, and no fixed colour reads at 4.5:1 on both.
  usage: {
    low: 'text', // under 50%
    mid: 'suggestion', // 50% to 89%: the theme's blue
    high: 'claude', // 90% and up: Claude orange
    missing: 'inactive', // no figure
  },
  // The cache clock and the figures' labels.
  label: 'inactive',
  value: 'text',
  cold: 'claude',
  // Desktop's Master prompt beside the message box, in character cells. Calibrated
  // from two screenshots: 1.65 rows moved it 26px (~15.8px a row) and 1.375 columns
  // 10px (~7.3px a column). Its cell stands 11px right of the box, as it should.
  beside: {
    lift: 2.09, // 33px: the pill's centre level with the box's centre
    gap: 0, // the cell's own 11px gap from the box is right
  },
  motion: {
    hoverMs: 160, // within 120–250ms
    pressMs: 120,
    frameMs: 40, // 25 fps eased steps for the hover and press blends
    shimmerMs: 2400, // one slow pass of the sparkle's soft gradient
  },
  // Desktop's bar above the prompt box, after the reference video's frames (Img1 to
  // Img4, pixel-sampled; they are ~512px video captures, so sizes are provisional).
  // The SVG rings cannot take theme keys, so each arc colour is the sampled one, moved
  // only as far as needed to reach 3:1 on both a white and the dark (#252523) page.
  top: {
    bar: '#252525', // the bar's own background, sampled (dark theme); only fades blend to it
    ring: 12, // px; provisional (a ring is about the text's height in Img3)
    ringStroke: 2,
    track: '#8c8c8c', // drawn at trackOpacity: the grey track under each arc
    trackOpacity: 0.35,
    arc: {
      low: '#8c8c8c', // Img1's light arcs (≈#e8e8e8) are invisible on white: darkened
      mid: '#6b8fc7', // Img3's 7d ring ≈#7898c8, darkened slightly for white
      high: '#d97757', // Claude orange; Img3's cache ring ≈#f08858 reads 2.5:1 on white
    },
    cache: '#d97757', // the cache ring, as high
    // Img4's blue glow round the bar (≈#3078f0), on hover only. The band above the box
    // refuses `blur`, so it is a blue rounded outline instead; a theme key for light themes.
    glow: 'suggestion',
    // Rows the two outlines reach past the bar's one row (~15.8px a row): the cache's
    // close round its figure, the hover outline further out, inside the band's ~11px
    // margin. Provisional: measured from one screenshot, not yet seen drawn.
    cacheOverhang: 0.35,
    glowOverhang: 0.6,
  },
  // The bar's Master prompt pill, drawn inside its Client (its own background, so fixed
  // colours are safe on any theme).
  pill: {
    chip: '#33312c', // Inferred: a step darker than the tile in Img3
    chipHover: '#3d3a35', // estimated: one step lighter than chip
    chipActive: '#2b2925', // estimated: one step darker than chip
    glyph: '#f08850', // the ✦ in Img3, sampled
    s: 0.7, // label rainbow saturation; Img3's first letters ≈#e06060
    l: 0.76, // lightness: every hue reads at 4.5:1 or more on chip (Img3 is darker, ~0.63)
    step: 18, // hue degrees between letters: 13 letters span red to blue, as in Img4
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

// The app draws a mod's Text as selectable text, so the pointer over it turns into the text
// (I-beam) cursor; the API has no cursor or selection prop. An empty layer laid last over a
// Box that holds only text puts a plain box under the pointer instead: the normal cursor, its
// animation uninterrupted. Lay it in a `position="relative"` Box, never over a Button.
// To bring the text cursor back, drop the `<Box {...COVER} />` lines.
export const COVER = { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 } as const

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
