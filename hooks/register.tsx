import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface, Register, RenderSurface, SessionUsage } from 'claude-code'


import type { Gauges } from '../types'

import { theme } from './theme'
import { usageStyle } from './usage'

const C = theme.color

type BarElements = Elements[RenderSurface]

const gauges = atom({ plugin: 'master-prompt', key: 'gauges' } as const, {} as Gauges)
const now = atom({ plugin: 'master-prompt', key: 'now' } as const, 0)
const isRewriting = atom({ plugin: 'master-prompt', key: 'isRewriting' } as const, false)

const MASTER = `Rewrite the rough prompt below into a stronger, more ambitious prompt for a coding agent.
Keep the person's intent and every concrete detail (names, paths, numbers). Make the goal and what "done" looks like explicit, raise the bar where it helps (edge cases, tests, verification), and add useful constraints. Do not invent facts about their project.
Reply with the rewritten prompt only: no preamble, no quotes, no commentary.

Rough prompt:
`

const resetsAt = (iso: string | undefined) => {
  const t = iso === undefined ? Number.NaN : Date.parse(iso)
  return Number.isFinite(t) ? t : undefined
}

export const toGauges = (u: Pick<SessionUsage, 'context' | 'rateLimits' | 'promptCache'>): Gauges => ({
  context: u.context.percent,
  fiveHour: u.rateLimits.find(r => r.kind === 'five_hour')?.percentUsed,
  sevenDay: u.rateLimits.find(r => r.kind === 'seven_day')?.percentUsed,
  fiveHourResetsAt: resetsAt(u.rateLimits.find(r => r.kind === 'five_hour')?.resetsAt),
  sevenDayResetsAt: resetsAt(u.rateLimits.find(r => r.kind === 'seven_day')?.resetsAt),
  cacheExpiresAt: u.promptCache?.isWarm ? u.promptCache.expiresAt : undefined,
})

// Minutes the prompt cache stays warm, rounded up; 0 when cold.
export const cacheMinutes = (expiresAt: number | undefined, at: number) =>
  Math.max(0, Math.ceil(((expiresAt ?? 0) - at) / 60_000))

// A quarter-step circle glyph for the ring: text, so it takes the theme's colours.
const glyph = (pct: number) => ['○', '◔', '◑', '◕', '●'][Math.min(4, Math.max(0, Math.round(pct / 25)))]


// The host's own Button, where no custom-drawn one can be: phones and VS Code.
function nativeMaster($: EngineInterface, Button: BarElements['Button'], busy: boolean) {
  return <Button key="master" variant="secondary" label={busy ? '… Rewriting…' : '✦ Master prompt'} onPress={() => master($)} />
}

// How much a rewrite may spend, cheapest first. `light` is the default: a mid-size model
// at low effort. `maxTokens` is the reply's cap; the result carries no stop reason, so a
// reply that used all of it is taken as cut off. `maxChars` is the longest prompt sent: an
// enhanced prompt runs longer than the original, and at about 4 characters a token in English it
// leaves the reply room under the cap.
// shortcut: characters, not tokens; dense scripts such as Japanese can still hit the cap,
// which the cut-off check then catches.
const LEVELS = [
  { name: 'light', model: 'sonnet', effort: 'low', maxTokens: 2048, maxChars: 4000 },
  { name: 'standard', model: 'sonnet', effort: 'medium', maxTokens: 4096, maxChars: 8000 },
  { name: 'deep', model: 'opus', effort: 'high', maxTokens: 8192, maxChars: 16000 },
] as const
// The `budget` setting's level: where every new prompt starts.
let startLevel = 0
// The text Master prompt last put in the box and the level that wrote it: pressing again
// while the box still holds exactly that goes one level up.
let last: { text: string; level: number } | undefined
// Taken before any await, so a double press can never start a second call.
let inFlight = false

async function master($: EngineInterface) {
  if (inFlight) return
  inFlight = true
  try {
    await rewrite($)
  } finally {
    inFlight = false
  }
}

async function rewrite($: EngineInterface) {
  const { text } = await $.prompt.read()
  if (!text.trim()) {
    $.ui.toast('Type a prompt first, then press Master prompt')
    return
  }
  const again = last !== undefined && last.text === text
  const level = again ? Math.min(last!.level + 1, LEVELS.length - 1) : startLevel
  const L = LEVELS[level]!
  if ([...text].length > L.maxChars) {
    $.ui.toast(`Your prompt is over ${L.maxChars.toLocaleString('en-US')} characters, too long to enhance in one go; shorten it and press Master prompt again`)
    return
  }
  if (again) $.ui.toast(`Enhancing again with more effort (${L.name})`)
  await update($, isRewriting, () => true)
  try {
    const r = await $.model.complete({ model: L.model, prompt: MASTER + text, maxTokens: L.maxTokens, effort: L.effort, thinking: false })
    if (r.isAnswered && r.text.trim() && r.usage.output_tokens >= L.maxTokens) {
      $.ui.toast('The enhanced prompt was too long and got cut off, so your prompt was kept; try a shorter prompt')
    } else if (r.isAnswered && r.text.trim()) {
      // Typed into the box while the model worked: keep that, never overwrite it.
      if ((await $.prompt.read()).text !== text) {
        $.ui.toast('Your prompt changed while it was being enhanced, so your version was kept; press Master prompt again to enhance it')
        return
      }
      await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
      last = { text: r.text.trim(), level }
    } else {
      $.ui.toast(`Master prompt failed (${r.isAnswered ? 'empty reply' : r.reason}); your prompt is unchanged`)
    }
  } catch (err) {
    // A thrown call (not a returned failure) must still tell the person, not vanish.
    $.ui.toast(`Master prompt failed (${err instanceof Error ? err.message : String(err)}); your prompt is unchanged`)
  } finally {
    await update($, isRewriting, () => false)
  }
}

// Per site: whether to draw Master prompt (custom-drawn where a Client draws, else the
// host's own Button), and `plain` where the host draws text alone (Desktop's footer).
// `full` is VS Code's original band above the box: the context ring too, the cache's
// "cache" label, and the button last, on the right.
type BarOptions = { button: 'drawn' | 'native' | 'none'; plain?: boolean; full?: boolean }

// One drawing for both sites under the prompt: Desktop's footer and the terminal's
// (and phones') hint line. `tail` is what the engine drew there, kept.
async function drawBar($: EngineInterface, ui: BarElements, surface: string, tail: unknown, opts: BarOptions) {
  // The terminal's hint line is one row: no borders there.
  const compact = surface === 'terminal'
  const g = await read($, gauges)
  const at = await read($, now)
  const busy = await read($, isRewriting)
  const { Box, Text, Button } = ui
  const Client = opts.button === 'drawn' && 'Client' in ui ? ui.Client : undefined

  // Each figure sits on the app's own background, so every colour is a theme key.
  const pill = (key: string, icon: unknown, value: string, unit?: string) => (
    <Box key={key} flexDirection="row" alignItems="center" gap={1} paddingX={1}>
      {icon as never}
      <Text size="caption" color={theme.value}>{value}</Text>
      {unit === undefined ? null : <Text size="caption" color={theme.label}>{unit}</Text>}
    </Box>
  )
  // Value coloured by how near the limit it is; unit muted, as the composer's pills.
  const ring = (name: string, pct: number | undefined, resets: number | undefined) => {
    const st = usageStyle(name, pct, resets, at)
    const icon = pct === undefined || opts.plain ? null : <Text color={st.color}>{glyph(pct)}</Text>
    return (
      <Box key={name} flexDirection="row" alignItems="center" gap={1} paddingX={1}>
        {icon}
        <Text size="caption" color={st.color} bold={st.bold}>{st.text}</Text>
        <Text size="caption" color={theme.label}>{name}</Text>
      </Box>
    )
  }

  const minutes = cacheMinutes(g.cacheExpiresAt, at)
  const clock = minutes > 0 ? theme.label : theme.cold
  const cacheLabel = minutes > 0 ? `${minutes}m` : 'cold'

  const button = opts.button === 'none' ? null : Client ? (
    <Client key="master" module="./master-button.tsx" props={{ busy, compact }} />
  ) : (
    nativeMaster($, Button, busy)
  )
  return (
    // Narrow panels wrap the row; the terminal's one-row line is cut at its edge instead.
    <Box flexDirection="row" alignItems="center" gap={1} flexWrap={compact ? 'nowrap' : 'wrap'}>
      {opts.full ? null : button}
      {opts.full ? ring('ctx', g.context, undefined) : null}
      {ring('5h', g.fiveHour, g.fiveHourResetsAt)}
      {ring('7d', g.sevenDay, g.sevenDayResetsAt)}
      {pill(
        'cache',
        <Text color={clock}>◷</Text>,
        cacheLabel,
        opts.full ? 'cache' : undefined,
      )}
      {tail === undefined ? null : <Box key="hint">{tail as never}</Box>}
      {opts.full ? <Box key="gap" flexGrow={1} /> : null}
      {opts.full ? button : null}
    </Box>
  )
}

export const register: Register = (on, options) => {
  startLevel = Math.max(0, LEVELS.findIndex(l => l.name === options.budget))
  last = undefined
  let tick: { cancel: () => void } | undefined

  on('session.start', async ($, e, next) => {
    const u = await $.session.usage()
    await update($, gauges, () => toGauges(u))
    const t = await $.clock.now()
    await update($, now, () => t)
    // Counts the cache minutes down between requests; reads no model.
    tick?.cancel()
    tick = $.clock.every(30_000, () => {
      void $.clock.now().then(at => update($, now, () => at))
    })
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await update($, gauges, () => toGauges(e))
    const t = await $.clock.now()
    await update($, now, () => t)
    return next(e)
  })

  on('ui.message', async ($, e, next) => {
    if (e.element !== 'master') return next(e)
    void master($)
    return {}
  })

  // Desktop: the figures in the footer, left of the model name; its mode labels kept.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)
    const modes = await next(e)
    // The footer is one ~22-character text line, cut with "…" past that: figures alone.
    return drawBar($, $.ui.resolve(e) as BarElements, e.surface, modes, { button: 'none', plain: true })
  })

  // Desktop: Master prompt as the animated ✦ pill beside the message box.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)
    const ui = $.ui.resolve(e)
    if (!('Client' in ui)) return next(e)
    const { Box, Client } = ui
    const busy = await read($, isRewriting)
    // The cell stands on the footer row; floating lifts the pill level with the box.
    return (
      <Box position="absolute" bottom={theme.beside.lift} left={theme.beside.gap}>
        <Client key="master" module="./master-button.tsx" props={{ busy, compact: false, iconOnly: true }} />
      </Box>
    )
  })

  // Terminal and phones: the hint line under the prompt; the engine's hint kept.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    if (e.surface === 'desktop') return next(e)
    const hint = await next(e)
    return drawBar($, $.ui.resolve(e) as BarElements, e.surface, hint, { button: 'drawn' })
  })

  // VS Code: its original band above the message box: figures, cache, Master prompt.
  // VS Code draws a Client empty, so the button is VS Code's own.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'vscode' || e.props.hasSurvey) return next(e)
    return drawBar($, $.ui.resolve(e) as BarElements, e.surface, undefined, { button: 'native', full: true })
  })
}
