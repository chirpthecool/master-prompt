import { theme } from './theme'

const U = theme.usage

// How one usage-limit figure is shown; `alt` is what a screen reader hears.
export type UsageStyle = { text: string; color: string; bold: boolean; alt: string }

// The old gradient's stops as theme colours, which follow light and dark: the
// app's text colour below half, its blue from half, Claude orange near the limit.
export const usageLevel = (pct: number): 'low' | 'mid' | 'high' => (pct < 50 ? 'low' : pct < 90 ? 'mid' : 'high')
export const usageColor = (pct: number) => U[usageLevel(pct)]

// "2h 14m", "3d 4h", "45m", "<1m": time left until a window resets.
export const untilReset = (ms: number) => {
  const m = Math.max(0, Math.ceil(ms / 60_000))
  if (m < 1) return '<1m'
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${mm}m` : `${mm}m`
}

// At 100% or past it, the figure becomes the time until the window resets.
const NAMES: Record<string, string> = { context: 'Context window', '5h': '5-hour limit', '7d': 'Weekly limit' }

// A bar figure's hover card: what it measures and, for a limit, when it resets.
export const figureHint = (name: string, resetsAt: number | undefined, at: number) => {
  const what = NAMES[name] ?? name
  if (name === 'context') return `${what} in use; Compact frees it`
  return resetsAt !== undefined && Number.isFinite(resetsAt) && resetsAt > at ? `${what}, resets in ${untilReset(resetsAt - at)}` : what
}

export const usageStyle = (name: string, pct: number | undefined, resetsAt?: number, at = 0): UsageStyle => {
  if (pct === undefined || !Number.isFinite(pct)) {
    return { text: '–', color: U.missing, bold: false, alt: `${name} usage unavailable` }
  }
  const v = Math.max(0, Math.round(pct))
  if (v >= 100 && resetsAt !== undefined && Number.isFinite(resetsAt)) {
    const left = untilReset(resetsAt - at)
    return { text: `↻ ${left}`, color: U.high, bold: true, alt: `${name} limit reached, resets in ${left}` }
  }
  return { text: `${v}%`, color: usageColor(v), bold: v >= 100, alt: `${name} ${v}% used${v >= 100 ? ', limit reached' : ''}` }
}
