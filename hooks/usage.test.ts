import { expect, test } from 'claude-code/testing'

import { figureHint, untilReset, usageColor, usageStyle } from './usage'

test('colour follows the theme: text, then blue from 50%, orange from 90%', () => {
  expect(usageColor(0)).toBe('text')
  expect(usageColor(49)).toBe('text')
  expect(usageColor(50)).toBe('suggestion')
  expect(usageColor(89)).toBe('suggestion')
  expect(usageColor(90)).toBe('claude')
  expect(usageColor(99)).toBe('claude')
})

test('light theme: nothing drawn on the app background is a fixed colour', () => {
  const at = 1_000_000
  for (const st of [usageStyle('5h', 0), usageStyle('5h', 60), usageStyle('5h', 95), usageStyle('5h', 100, at + 60_000, at), usageStyle('5h', undefined)]) {
    expect(st.color.startsWith('#')).toBe(false) // a hex colour cannot follow light and dark
  }
})

test('0% is shown in the text colour, not hidden', () => {
  expect(usageStyle('5h', 0)).toEqual({ text: '0%', color: 'text', bold: false, alt: '5h 0% used' })
})

test('at 100% and past it, the figure becomes the time until reset', () => {
  const at = 1_000_000
  expect(usageStyle('5h', 100, at + (2 * 60 + 14) * 60_000, at)).toEqual({ text: '↻ 2h 14m', color: 'claude', bold: true, alt: '5h limit reached, resets in 2h 14m' })
  expect(usageStyle('7d', 104.6, at + (3 * 24 + 4) * 3_600_000, at).text).toBe('↻ 3d 4h')
  expect(usageStyle('5h', 100, at + 30_000, at).text).toBe('↻ 1m')
  expect(usageStyle('5h', 100, at - 5_000, at).text).toBe('↻ <1m') // reset passed, no new reading yet
})

test('100% with no reset time keeps the figure, bold', () => {
  expect(usageStyle('5h', 100)).toMatchObject({ text: '100%', color: 'claude', bold: true })
})

test('missing or broken data shows a muted dash, not NaN or a blank', () => {
  for (const v of [undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(usageStyle('5h', v)).toEqual({ text: '–', color: 'inactive', bold: false, alt: '5h usage unavailable' })
  }
  expect(usageStyle('5h', -3).text).toBe('0%')
})

test('reset times read as d/h/m', () => {
  expect(untilReset(45 * 60_000)).toBe('45m')
  expect(untilReset(0)).toBe('<1m')
  expect(untilReset((25 * 60 + 5) * 60_000)).toBe('1d 1h')
})

test('figureHint: what each bar figure measures, and when a limit resets', () => {
  const at = 1_000_000
  expect(figureHint('context', undefined, at)).toBe('Context window in use; Compact frees it')
  expect(figureHint('5h', at + (2 * 60 + 14) * 60_000, at)).toBe('5-hour limit, resets in 2h 14m')
  expect(figureHint('7d', at + (3 * 24 + 4) * 3_600_000, at)).toBe('Weekly limit, resets in 3d 4h')
  expect(figureHint('5h', undefined, at)).toBe('5-hour limit') // no reset time known
  expect(figureHint('5h', at - 1, at)).toBe('5-hour limit') // a reset already past says nothing stale
  expect(figureHint('5h', Number.NaN, at)).toBe('5-hour limit')
})
