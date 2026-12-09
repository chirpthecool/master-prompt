import { expect, test } from 'claude-code/testing'

import { untilReset, usageColor, usageStyle } from './usage'

test('colour runs white → circle-icon blue → Claude orange', () => {
  expect(usageColor(0)).toBe('#ffffff')
  expect(usageColor(50)).toBe('#257ddf')
  expect(usageColor(90)).toBe('#d97757')
  expect(usageColor(99)).toBe('#d97757')
  const quarter = usageColor(25)
  expect(quarter !== '#ffffff' && quarter !== '#257ddf').toBe(true) // a blend, not a step
  const seventy = usageColor(70)
  expect(seventy !== '#257ddf' && seventy !== '#d97757').toBe(true)
})

test('0% is white, not hidden', () => {
  expect(usageStyle('5h', 0)).toEqual({ text: '0%', color: '#ffffff', bold: false, alt: '5h 0% used' })
})

test('at 100% and past it, the figure becomes the time until reset', () => {
  const at = 1_000_000
  expect(usageStyle('5h', 100, at + (2 * 60 + 14) * 60_000, at)).toEqual({ text: '↻ 2h 14m', color: '#d97757', bold: true, alt: '5h limit reached, resets in 2h 14m' })
  expect(usageStyle('7d', 104.6, at + (3 * 24 + 4) * 3_600_000, at).text).toBe('↻ 3d 4h')
  expect(usageStyle('5h', 100, at + 30_000, at).text).toBe('↻ 1m')
  expect(usageStyle('5h', 100, at - 5_000, at).text).toBe('↻ <1m') // reset passed, no new reading yet
})

test('100% with no reset time keeps the figure, bold', () => {
  expect(usageStyle('5h', 100)).toMatchObject({ text: '100%', color: '#d97757', bold: true })
})

test('missing or broken data shows a muted dash, not NaN or a blank', () => {
  for (const v of [undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(usageStyle('5h', v)).toEqual({ text: '–', color: '#929292', bold: false, alt: '5h usage unavailable' })
  }
  expect(usageStyle('5h', -3).text).toBe('0%')
})

test('reset times read as d/h/m', () => {
  expect(untilReset(45 * 60_000)).toBe('45m')
  expect(untilReset(0)).toBe('<1m')
  expect(untilReset((25 * 60 + 5) * 60_000)).toBe('1d 1h')
})
