import { atom, read, update } from 'claude-code'
import type { Elements, EngineInterface, Register, RenderSurface, SessionUsage } from 'claude-code'


import type { Gauges } from '../types'

import { theme } from './theme'
import { usageStyle } from './usage'
import type { UsageStyle } from './usage'

const C = theme.color

type BarElements = Elements[RenderSurface]

const gauges = atom({ plugin: 'prompt-gauges', key: 'gauges' } as const, {} as Gauges)
const now = atom({ plugin: 'prompt-gauges', key: 'now' } as const, 0)
const isRewriting = atom({ plugin: 'prompt-gauges', key: 'isRewriting' } as const, false)

const MASTER = `Rewrite the draft prompt below into a stronger, more ambitious prompt for a coding agent.
Keep the person's intent and every concrete detail (names, paths, numbers). Make the goal and what "done" looks like explicit, raise the bar where it helps (edge cases, tests, verification), and add useful constraints. Do not invent facts about their project.
Reply with the rewritten prompt only: no preamble, no quotes, no commentary.

Draft:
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

// The terminal has no SVG: a quarter-step circle glyph stands in for the ring.
const glyph = (pct: number) => ['○', '◔', '◑', '◕', '●'][Math.min(4, Math.max(0, Math.round(pct / 25)))]


const ringSvg = (pct: number, style: UsageStyle) => {
  const { ring: d, ringStroke: w } = theme.size
  const r = (d - w) / 2
  const c = 2 * Math.PI * r
  const dash = (c * Math.min(Math.max(pct, 0), 100)) / 100
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="${d}" viewBox="0 0 ${d} ${d}"><circle cx="${d / 2}" cy="${d / 2}" r="${r}" fill="none" stroke="${C.ringTrack}" stroke-width="${w}"/><circle cx="${d / 2}" cy="${d / 2}" r="${r}" fill="none" stroke="${style.color}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${dash} ${c}" transform="rotate(-90 ${d / 2} ${d / 2})"/></svg>`
}

// The reference's clock glyph, tinted as the composer tints it.
const clockSvg = (color: string) => {
  const d = theme.size.icon
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="${d}" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.25" fill="none" stroke="${color}" stroke-width="1.5"/><path d="M8 4.5V8l2.5 1.5" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

// The host's own Button, where no custom-drawn one can be: phones and VS Code.
function nativeMaster($: EngineInterface, Button: BarElements['Button'], busy: boolean) {
  return <Button key="master" variant="secondary" label={busy ? '… Rewriting…' : '✦ Master prompt'} onPress={() => master($)} />
}

// Rewriting a prompt is light work: a mid-size model at low effort, not the session's
// (often Opus). One constant to change if you want the session's model back.
const REWRITE_MODEL = 'sonnet'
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
    $.ui.toast('Type a draft first, then press Master prompt')
    return
  }
  await update($, isRewriting, () => true)
  try {
    const r = await $.model.complete({ model: REWRITE_MODEL, prompt: MASTER + text, maxTokens: 2048, effort: 'low', thinking: false })
    if (r.isAnswered && r.text.trim()) {
      // Typed into the box while the model worked: keep that, never overwrite it.
      if ((await $.prompt.read()).text !== text) {
        $.ui.toast('Your draft changed during the rewrite, so it was kept; press Master prompt again to rewrite it')
        return
      }
      await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
    } else {
      $.ui.toast(`Master prompt failed (${r.isAnswered ? 'empty reply' : r.reason}); your draft is unchanged`)
    }
  } catch (err) {
    // A thrown call (not a returned failure) must still tell the person, not vanish.
    $.ui.toast(`Master prompt failed (${err instanceof Error ? err.message : String(err)}); your draft is unchanged`)
  } finally {
    await update($, isRewriting, () => false)
  }
}

// Per site: whether to draw Master prompt (custom-drawn where a Client draws, else the
// host's own Button), and `plain` where the host draws text alone (Desktop's footer).
type BarOptions = { button: 'drawn' | 'none'; plain?: boolean }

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
  const Svg = !opts.plain && 'Svg' in ui ? ui.Svg : undefined

  // Each figure is a pill like the composer's "Opus 5.5 Low": value, then muted unit.
  const pill = (key: string, icon: unknown, value: string, unit?: string) => (
    <Box key={key} flexDirection="row" alignItems="center" gap={1} paddingX={1} backgroundColor={C.chip} {...(compact ? {} : { borderStyle: 'round', borderColor: C.chip })}>
      {icon as never}
      <Text size="caption" color={C.text}>{value}</Text>
      {unit === undefined ? null : <Text size="caption" color={C.textMuted}>{unit}</Text>}
    </Box>
  )
  // Value coloured by how near the limit it is; unit muted, as the composer's pills.
  const ring = (name: string, pct: number | undefined, resets: number | undefined) => {
    const st = usageStyle(name, pct, resets, at)
    const icon = pct === undefined || opts.plain ? null : Svg ? (
      <Svg source={ringSvg(pct, st)} alt={st.alt} width={theme.size.ring} height={theme.size.ring} />
    ) : (
      <Text color={st.color}>{glyph(pct)}</Text>
    )
    return (
      <Box key={name} flexDirection="row" alignItems="center" gap={1} paddingX={1} backgroundColor={C.chip} {...(compact ? {} : { borderStyle: 'round', borderColor: C.chip })}>
        {icon as never}
        <Text size="caption" color={st.color} bold={st.bold}>{st.text}</Text>
        <Text size="caption" color="subtle">{name}</Text>
      </Box>
    )
  }

  const minutes = cacheMinutes(g.cacheExpiresAt, at)
  const clock = minutes > 0 ? C.icon : C.accentSoft
  const cacheLabel = minutes > 0 ? `${minutes}m` : 'cold'

  return (
    // Narrow panels wrap the row; the terminal's one-row line is cut at its edge instead.
    <Box flexDirection="row" alignItems="center" gap={1} flexWrap={compact ? 'nowrap' : 'wrap'}>
      {opts.button === 'none' ? null : Client ? (
        <Client key="master" module="./master-button.tsx" props={{ busy, compact }} />
      ) : (
        nativeMaster($, Button, busy)
      )}
      {ring('5h', g.fiveHour, g.fiveHourResetsAt)}
      {ring('7d', g.sevenDay, g.sevenDayResetsAt)}
      {pill(
        'cache',
        Svg ? <Svg source={clockSvg(clock)} alt={minutes > 0 ? `Prompt cache warm, ${minutes} minutes left` : 'Prompt cache cold'} width={theme.size.icon} height={theme.size.icon} /> : <Text color={clock}>◷</Text>,
        cacheLabel,
      )}
      {tail === undefined ? null : <Box key="hint">{tail as never}</Box>}
    </Box>
  )
}

export const register: Register = on => {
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

  // VS Code: Master prompt alone, a small button directly above the message box.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'vscode' || e.props.hasSurvey) return next(e)
    const { Box, Button } = $.ui.resolve(e)
    return <Box flexDirection="row">{nativeMaster($, Button, await read($, isRewriting))}</Box>
  })
}
