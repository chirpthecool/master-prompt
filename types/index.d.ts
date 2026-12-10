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

declare module 'claude-code' {
  interface PluginState {
    'master-prompt': { gauges: Gauges; now: number; isRewriting: boolean; compactArmed: boolean }
  }
}
