export type Gauges = {
  context?: number
  fiveHour?: number
  sevenDay?: number
  // When each window resets, in ms since the epoch; absent when not reported.
  fiveHourResetsAt?: number
  sevenDayResetsAt?: number
  cacheExpiresAt?: number
  // How long the cache lives after a request; absent when nothing is cached.
  cacheTtl?: '5m' | '1h'
}

// The last enhancement: what the box held before it, and what it put there.
export interface Undo {
  original: string
  enhanced: string
}

// Desktop's layout: the bar above the box, or the earlier one (figures in the footer,
// Master prompt beside the box).
export type Layout = 'bar' | 'classic'

// How much an enhancement spends: the `budget` setting's levels.
// `deep + images` is deep that also reads pasted images, enhancing and sending on Enter.
export type Budget = 'light' | 'standard' | 'deep' | 'deep + images'

declare module 'claude-code' {
  interface PluginState {
    'master-prompt': { gauges: Gauges; now: number; isRewriting: boolean; compactArmed: boolean; undo: Undo | null; layout: Layout; budget: Budget | null }
  }
}
